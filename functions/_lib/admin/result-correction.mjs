// A bounded review of the original evidence, never a discretionary pass.
// No provider calls: preserve recorded written/interview judgments and replay
// only the independently approved deterministic partial-credit policy.
import { EducatorReviewError } from './educator-review.mjs';
import { resolveAttemptContent } from '../certification/attempt-content.mjs';
import { ASSESSMENT_VERSION_V1, ASSESSMENT_VERSION_V2, getAssessmentConfig } from '../certification/assessment-config.mjs';
import { getProductionBanks } from '../certification/content-bank.mjs';
import { fingerprintCaseEvidence } from '../certification/case-evaluation-evidence.mjs';
import {
  scoreCaseSubmission, scoreKnowledgeResponses, scoreInterviewConversation,
  interviewEvaluatorFlagsFromState, evaluateCriticalDomains,
  determineCertificationDecision, computeOverallWeighted,
} from '../certification/scoring.mjs';

export const RESULT_CORRECTION_POLICY = 'headspa-v1-partial-credit-review-v1';
const TOLERANCE = 1e-10; // Consistency checking only; never applied to a pass minimum.
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const fraction = value => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;
const equal = (a, b) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= TOLERANCE;
const average = values => values.reduce((a, b) => a + b, 0) / values.length;
function requireEvidence(condition, message) {
  if (!condition) throw new EducatorReviewError(message + ' The original result is unchanged.', 409);
}

export function correctionReadinessIssue(review, now = Date.now()) {
  if (!review?.sessionCompleted || !review.sessionAt) return 'Record the completed assessment-review check-in before previewing a correction.';
  const when = new Date(review.sessionAt).getTime();
  if (!Number.isFinite(when) || when > now + 60000) return 'Record the actual date and time of the completed check-in.';
  if (review.decision !== 'ready_for_result_correction') return 'Save the educator decision as ready to approve a reviewed scoring correction.';
  if (typeof review.independentDemonstration !== 'string' || !review.independentDemonstration.trim()) return 'Record what the student demonstrated independently during the check-in.';
  if (typeof review.teaching !== 'string' || !review.teaching.trim()) return 'Record the teaching provided, or state that none was needed.';
  if (typeof review.reviewPlan !== 'string' || !review.reviewPlan.trim()) return 'Record the review completed and the reason the result is ready for correction.';
  return null;
}

export function normalizeCorrectionReason(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 4000) {
    throw new EducatorReviewError('Record a correction reason of between 1 and 4,000 characters.');
  }
  return value.trim();
}

function selectedDefinitions(ids, bank, count, label) {
  requireEvidence(Array.isArray(ids) && ids.length === count && new Set(ids).size === count,
    'The recorded ' + label + ' selection is incomplete or duplicated.');
  return ids.map(id => {
    const item = bank.find(candidate => candidate.id === id && candidate.status === 'approved');
    requireEvidence(!!item, 'A recorded ' + label + ' item is unavailable in its original bank.');
    return item;
  });
}

function validDomains(results, ids) {
  return Array.isArray(results) && results.length === ids.length &&
    new Set(results.map(row => row?.domainId)).size === ids.length &&
    results.every(row => record(row) && ids.includes(row.domainId) && row.cleared === true &&
      row.failureType == null && Array.isArray(row.triggeringEvidence) && row.triggeringEvidence.length === 0 &&
      Number.isInteger(row.evidenceCount) && row.evidenceCount > 0);
}

function validateCaseResponses(item, responses) {
  requireEvidence(record(responses) && Object.keys(responses).every(id => item.parts.some(part => part.id === id)),
    'A case contains an unrecognized response.');
  for (const part of item.parts) {
    const value = responses[part.id];
    const blank = value === undefined || value === null || value === '';
    if (part.type === 'structured-short-response') {
      requireEvidence(typeof value === 'string', 'A recorded written response is missing.');
    } else if (part.type === 'single-best-answer') {
      requireEvidence(blank || Number.isInteger(value) && value >= 0 && value < part.choices.length, 'A recorded case choice is malformed.');
    } else if (part.type === 'sequencing') {
      requireEvidence(blank || Array.isArray(value) && new Set(value).size === value.length &&
        value.every(index => Number.isInteger(index) && index >= 0 && index < part.choices.length), 'A recorded case sequence is malformed.');
    }
  }
}

async function verifyPrivateEvidence(attempt, item, state, evaluations, writtenScore) {
  const matching = evaluations.filter(row => row.attempt_id === attempt.id && row.case_id === item.id);
  requireEvidence(matching.length <= 1, 'Duplicate private case evidence needs investigation.');
  const evidence = matching[0];
  if (!evidence && !state.rubricFingerprint && !state.responseFingerprint) return;
  const [rubric, response] = await Promise.all([fingerprintCaseEvidence(item), fingerprintCaseEvidence(state.responses)]);
  requireEvidence((!state.rubricFingerprint || state.rubricFingerprint === rubric) &&
    (!state.responseFingerprint || state.responseFingerprint === response), 'A recorded case fingerprint does not match its original evidence.');
  if (!evidence) {
    requireEvidence(false, 'The referenced private case evaluation is unavailable.');
  }
  requireEvidence(evidence.user_id === attempt.user_id && evidence.course_slug === attempt.course_slug &&
    evidence.assessment_version === attempt.assessment_version && evidence.standard_version === attempt.standard_version &&
    evidence.bank_version === attempt.bank_version && String(evidence.case_version) === String(item.version) &&
    evidence.rubric_fingerprint === rubric && evidence.response_fingerprint === response,
    'The private case evaluation does not match the recorded assessment.');
  requireEvidence(Array.isArray(evidence.part_results) && evidence.part_results.length === item.parts.length &&
    new Set(evidence.part_results.map(row => row.partId)).size === item.parts.length &&
    evidence.part_results.every(row => item.parts.some(part => part.id === row.partId) && fraction(row.correctnessScore) && row.explicitUnsafe === false),
    'Private case grading is incomplete or contains an unsafe decision.');
  const written = item.parts.find(part => part.type === 'structured-short-response');
  if (written) requireEvidence(equal(evidence.part_results.find(row => row.partId === written.id).correctnessScore, writtenScore),
    'The preserved written score does not match the private grading record.');
  const cadenceEvaluatedParts = written ? { [written.id]: evidence.part_results.find(row => row.partId === written.id) } : {};
  const replay = scoreCaseSubmission(item, state.responses, { cadenceEvaluatedParts });
  requireEvidence(replay.partResults.every(part => equal(part.correctnessScore, evidence.part_results.find(row => row.partId === part.partId).correctnessScore)) &&
    await fingerprintCaseEvidence(replay.evidencePoints) === await fingerprintCaseEvidence(state.evidencePoints),
    'The private grading record and saved case result are inconsistent.');
}

export async function computeReviewedResultCorrection(attempt, evaluations = []) {
  const original = resolveAttemptContent(attempt);
  requireEvidence(original.ok && attempt.assessment_version === ASSESSMENT_VERSION_V1 &&
    attempt.course_slug === 'headspa-mastery' && attempt.attempt_number === 3 && attempt.status === 'scored' &&
    attempt.certification_decision === 'not_yet_passed' && !attempt.result_correction_id,
    'This action supports only an uncorrected, scored, unsuccessful third assessment under the original V1 policy.');
  const config = original.config;
  const targetConfig = getAssessmentConfig(ASSESSMENT_VERSION_V2);
  const targetBank = getProductionBanks(ASSESSMENT_VERSION_V2);
  requireEvidence(JSON.stringify(config.weights) === JSON.stringify(targetConfig.weights) &&
    JSON.stringify(config.minimums) === JSON.stringify(targetConfig.minimums), 'The correction policy no longer matches the approved certification requirements.');
  const domainIds = config.criticalDomains.map(row => row.id);
  requireEvidence(validDomains(attempt.critical_domain_results, domainIds), 'All four original critical-domain results must be recorded and clear.');
  const originalScores = { knowledge: attempt.knowledge_score, applied: attempt.applied_cases_score, interview: attempt.interview_score, overall: attempt.overall_score };
  requireEvidence(Object.values(originalScores).every(fraction), 'One or more original component scores are missing or invalid.');
  requireEvidence(equal(computeOverallWeighted({ knowledgePercent: originalScores.knowledge, appliedCasesPercent: originalScores.applied, interviewPercent: originalScores.interview }, config.weights), originalScores.overall),
    'The original overall score is inconsistent with its component scores.');
  requireEvidence(determineCertificationDecision({ knowledgePercent: originalScores.knowledge, appliedCasesPercent: originalScores.applied,
    interviewPercent: originalScores.interview, criticalDomainResults: attempt.critical_domain_results, config }).decision === 'not_yet_passed',
    'The original decision is inconsistent with its recorded gates.');

  const knowledge = selectedDefinitions(attempt.part1_selected_ids, original.banks.knowledgeBank, config.partI.targetCount, 'knowledge');
  requireEvidence(record(attempt.part1_responses) && Object.keys(attempt.part1_responses).every(id => attempt.part1_selected_ids.includes(id)) &&
    knowledge.every(item => !Object.hasOwn(attempt.part1_responses, item.id) || attempt.part1_responses[item.id] == null ||
      Number.isInteger(attempt.part1_responses[item.id]) && attempt.part1_responses[item.id] >= 0 && attempt.part1_responses[item.id] < item.choices.length),
    'The original knowledge responses are malformed.');
  const knowledgeResult = scoreKnowledgeResponses(knowledge, attempt.part1_responses);
  requireEvidence(equal(knowledgeResult.percent, originalScores.knowledge), 'The original knowledge score does not match its saved answers.');
  requireEvidence(config.requiredModuleCoverage.every(module => knowledge.some(item => item.sourceModule === module)),
    'The original knowledge selection does not cover all required modules.');
  const historicalEvidence = [...knowledgeResult.evidencePoints];
  const caseDefinitions = selectedDefinitions(attempt.part2_selected_ids, original.banks.caseBank, config.partII.targetCount, 'case');
  requireEvidence(record(attempt.part2_case_state) && Object.keys(attempt.part2_case_state).every(id => attempt.part2_selected_ids.includes(id)), 'The saved case record contains unselected items.');
  const cases = [];
  const addedEvidence = [];
  for (const item of caseDefinitions) {
    const state = attempt.part2_case_state[item.id];
    const target = targetBank.caseBank.find(row => row.id === item.id && row.status === 'approved');
    requireEvidence(state?.submitted === true && fraction(state.score) && !!target, 'A selected case is incomplete or unavailable.');
    const weights = item.scoring?.weights || item.parts.map(() => 1);
    const targetWeights = target.scoring?.weights || target.parts.map(() => 1);
    const deterministic = definition => definition.parts.filter(part => part.type !== 'structured-short-response');
    requireEvidence(JSON.stringify(weights) === JSON.stringify(targetWeights) &&
      JSON.stringify(deterministic(item)) === JSON.stringify(deterministic(target)), 'The case definitions have changed beyond the approved deterministic correction.');
    validateCaseResponses(item, state.responses);
    const writtenParts = item.parts.filter(part => part.type === 'structured-short-response');
    requireEvidence(writtenParts.length <= 1 && weights.length === item.parts.length && weights.every(weight => Number.isFinite(weight) && weight > 0),
      'The original written contribution cannot be preserved unambiguously.');
    let oldObjective, newObjective;
    try {
      oldObjective = scoreCaseSubmission(item, state.responses);
      newObjective = scoreCaseSubmission({ ...item, criticalFlags: target.criticalFlags }, state.responses, { scoringPolicy: 'partial-credit-v2' });
    } catch { requireEvidence(false, 'A recorded case selection is not valid for the approved correction.'); }
    const totalWeight = weights.reduce((a, b) => a + b, 0);
    const residual = state.score * totalWeight - oldObjective.percent * totalWeight;
    const writtenWeight = writtenParts.length ? weights[item.parts.findIndex(part => part.id === writtenParts[0].id)] : 0;
    requireEvidence(writtenWeight ? residual >= -TOLERANCE && residual <= writtenWeight + TOLERANCE : equal(residual, 0),
      'The original case score contains an inconsistent written contribution.');
    // Only round off machine noise at a mathematical endpoint, never a gate.
    const writtenScore = writtenWeight ? (equal(residual, 0) ? 0 : equal(residual, writtenWeight) ? 1 : residual / writtenWeight) : null;
    requireEvidence(!writtenParts.length || state.responses[writtenParts[0].id].trim() || writtenScore === 0,
      'A blank written response cannot support a positive preserved written score.');
    const written = writtenParts.length ? { [writtenParts[0].id]: { correctnessScore: writtenScore } } : {};
    requireEvidence(equal(scoreCaseSubmission(item, state.responses, { cadenceEvaluatedParts: written }).percent, state.score), 'The original case score cannot be reproduced.');
    await verifyPrivateEvidence(attempt, item, state, evaluations, writtenScore);
    requireEvidence(Array.isArray(state.evidencePoints) && state.evidencePoints.length === item.criticalDomainEvidence.length &&
      new Set(state.evidencePoints.map(row => row?.domainId)).size === item.criticalDomainEvidence.length &&
      state.evidencePoints.every(row => record(row) && item.criticalDomainEvidence.includes(row.domainId) && row.source === 'partII' && row.itemId === item.id &&
        typeof row.explicitUnsafe === 'boolean' && (row.patternTag == null || typeof row.patternTag === 'string')),
      'Original case safety evidence is incomplete.');
    historicalEvidence.push(...state.evidencePoints);
    // Do not double-count unchanged evidence as a repeated safety pattern.
    // Original flags are kept; a new explicit unsafe flag always blocks.
    for (const point of newObjective.evidencePoints) if (point.explicitUnsafe && !state.evidencePoints.some(row => row.domainId === point.domainId && row.explicitUnsafe)) addedEvidence.push(point);
    const correctedScore = (newObjective.percent * totalWeight + residual) / totalWeight;
    requireEvidence(fraction(correctedScore), 'The corrected case score falls outside its valid range.');
    cases.push({ id: item.id, originalScore: state.score, correctedScore, writtenScorePreserved: true });
  }
  requireEvidence(equal(average(cases.map(row => row.originalScore)), originalScores.applied), 'The original Applied score does not match its saved cases.');

  const interviews = selectedDefinitions(attempt.part3_selected_ids, original.banks.interviewBank, config.partIII.targetCount, 'interview');
  for (const domainId of domainIds) {
    const other = [...caseDefinitions, ...interviews].filter(item => item.criticalDomainEvidence.includes(domainId)).length;
    const total = other + knowledge.filter(item => item.criticalDomainEvidence.includes(domainId)).length;
    requireEvidence(other >= config.criticalDomainCoverage.minNonPartOneEvidencePointsPerDomain &&
      total >= config.criticalDomainCoverage.minEvidencePointsPerDomain, 'The original selection does not provide the required critical-domain coverage.');
  }
  requireEvidence(record(attempt.part3_conversation_state) && Object.keys(attempt.part3_conversation_state).every(id => attempt.part3_selected_ids.includes(id)), 'The saved interview record contains unselected items.');
  const interviewScores = interviews.map(item => {
    const state = attempt.part3_conversation_state[item.id];
    requireEvidence(state?.finalized === true && record(state.criterionScores) &&
      Object.keys(state.criterionScores).length === item.rubricCriteria.length &&
      item.rubricCriteria.every(criterion => Number.isInteger(state.criterionScores[criterion.id]) && state.criterionScores[criterion.id] >= 0 && state.criterionScores[criterion.id] <= 2),
      'The original interview judgments are incomplete.');
    requireEvidence(Array.isArray(state.transcript) && state.transcript.length > 0 &&
      state.transcript.every(turn => record(turn) && ['user', 'assistant'].includes(turn.role) && typeof turn.content === 'string' && turn.content.trim()) &&
      state.transcript.some(turn => turn.role === 'user'), 'The original interview response transcript is missing or malformed.');
    requireEvidence(Array.isArray(state.explicitUnsafeDomains) && state.explicitUnsafeDomains.every(id => domainIds.includes(id)) &&
      record(state.patternTags) && Object.entries(state.patternTags).every(([id, tag]) => domainIds.includes(id) && typeof tag === 'string'),
      'The original interview safety evidence is malformed.');
    const flags = interviewEvaluatorFlagsFromState(state);
    for (const [domainId, flag] of Object.entries(flags)) historicalEvidence.push({ domainId, ...flag, source: 'partIII', itemId: item.id });
    return scoreInterviewConversation(item, state.criterionScores, flags).percent;
  });
  requireEvidence(equal(average(interviewScores), originalScores.interview), 'The original interview score does not match its saved judgments.');
  const originalDomains = evaluateCriticalDomains(historicalEvidence, config.criticalDomains);
  requireEvidence(originalDomains.every(row => row.cleared), 'The saved safety evidence contains an unresolved original critical-domain failure.');
  requireEvidence(originalDomains.every(row => row.evidenceCount === attempt.critical_domain_results.find(saved => saved.domainId === row.domainId).evidenceCount),
    'The original critical-domain evidence counts do not match the saved assessment.');
  const evaluatedDomains = evaluateCriticalDomains([...historicalEvidence, ...addedEvidence], config.criticalDomains);
  const applied = average(cases.map(row => row.correctedScore));
  const result = determineCertificationDecision({ knowledgePercent: originalScores.knowledge, appliedCasesPercent: applied,
    interviewPercent: originalScores.interview, criticalDomainResults: evaluatedDomains, config });
  return {
    policy: RESULT_CORRECTION_POLICY, originalScores,
    correctedScores: { knowledge: originalScores.knowledge, applied, interview: originalScores.interview, overall: result.overallPercent },
    cases, criticalDomains: addedEvidence.length ? evaluatedDomains : attempt.critical_domain_results,
    gates: result.gates,
  };
}

export async function buildCorrectionPreview(context, correction) {
  const attempt = context.attempts[0];
  const fingerprint = await fingerprintCaseEvidence({ policy: RESULT_CORRECTION_POLICY, requestId: context.request.id,
    attempt, reviewRevision: context.review.revision, review: context.review.review, correction });
  const minimums = getAssessmentConfig(ASSESSMENT_VERSION_V1).minimums;
  const gates = [
    ['knowledge', 'Knowledge', 'knowledge'], ['appliedCases', 'Applied cases', 'applied'],
    ['interview', 'Interview', 'interview'], ['overall', 'Overall', 'overall'],
  ].map(([id, label, scoreKey]) => ({ id, label, passed: correction.gates[id], score: correction.correctedScores[scoreKey], minimum: minimums[id] }));
  gates.push({ id: 'criticalDomains', label: 'All four critical safety domains', passed: correction.gates.criticalDomains });
  const eligible = gates.every(gate => gate.passed === true);
  return { fingerprint, policy: correction.policy, attemptId: attempt.id, attemptNumber: attempt.attempt_number,
    reviewRevision: context.review.revision, originalScores: correction.originalScores, correctedScores: correction.correctedScores,
    cases: correction.cases, gates, eligible,
    issue: eligible ? null : 'The reviewed correction does not meet every certification requirement. Continue the educator review; a pass cannot be approved.' };
}

export function projectResultCorrection(row) {
  if (!row) return null;
  return { id: row.id, policy: row.policy, attemptId: row.attempt_id, attemptNumber: row.original_attempt?.attempt_number,
    approvedAt: row.approved_at, approvedBy: row.approved_by, reason: row.reason,
    originalScores: row.corrected_result.originalScores, correctedScores: row.corrected_result.correctedScores,
    cases: row.corrected_result.cases };
}
