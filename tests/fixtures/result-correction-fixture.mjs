// Synthetic examiner data only. No production records or learner quotations.
import { getProductionBanks } from '../../functions/_lib/certification/content-bank.mjs';
import { getAssessmentConfig, ASSESSMENT_VERSION_V1 } from '../../functions/_lib/certification/assessment-config.mjs';
import { scoreKnowledgeResponses, scoreCaseSubmission, scoreInterviewConversation, evaluateCriticalDomains, computeOverallWeighted } from '../../functions/_lib/certification/scoring.mjs';

export const CORRECTION_OWNER = '11111111-1111-4111-8111-111111111111';
export const CORRECTION_STUDENT = '22222222-2222-4222-8222-222222222222';
export const CORRECTION_ATTEMPT = '44444444-4444-4444-8444-444444444443';
export const CORRECTION_REQUEST = '55555555-5555-4555-8555-555555555553';
export const correctionReview = () => ({ schemaVersion: 'aimt-educator-review-v1', sessionCompleted: true, sessionAt: '2026-01-01T12:00:00.000Z',
  independentDemonstration: 'Synthetic independent review evidence.', gaps: '', teaching: 'Synthetic teaching record.',
  reviewPlan: 'Original written judgments remain unchanged; review of scoring correction completed.', decision: 'ready_for_result_correction' });

export function correctionFixture({ writtenScore = 0.6, interviewPoint = 2, unsafeClassification = false } = {}) {
  const config = getAssessmentConfig(ASSESSMENT_VERSION_V1), banks = getProductionBanks(ASSESSMENT_VERSION_V1);
  const knowledge = config.requiredModuleCoverage.map(module => banks.knowledgeBank.find(item => item.sourceModule === module));
  for (const item of banks.knowledgeBank) if (knowledge.length < 40 && !knowledge.includes(item)) knowledge.push(item);
  const knowledgeResponses = Object.fromEntries(knowledge.map(item => [item.id, item.correctChoice]));
  const knowledgeResult = scoreKnowledgeResponses(knowledge, knowledgeResponses);
  const cases = ['CASE-01', 'CASE-02', 'CASE-08', 'CASE-09'].map(id => banks.caseBank.find(item => item.id === id));
  const states = {};
  for (const item of cases) {
    const responses = Object.fromEntries(item.parts.map(part => [part.id, part.type === 'structured-short-response' ? 'Synthetic submitted response.' : structuredClone(part.correctAnswer)]));
    if (item.id === 'CASE-01') {
      const part = item.parts.find(part => part.type === 'multi-select');
      responses[part.id] = part.correctAnswer.slice(0, -1);
    }
    if (item.id === 'CASE-08') {
      const part = item.parts.find(part => part.type === 'classification');
      const id = unsafeClassification ? 'item3' : 'item1';
      responses[part.id][id] = part.categories.find(category => category !== part.correctAnswer[id]);
    }
    const evaluated = Object.fromEntries(item.parts.filter(part => part.type === 'structured-short-response').map(part => [part.id, { correctnessScore: writtenScore }]));
    const scored = scoreCaseSubmission(item, responses, { cadenceEvaluatedParts: evaluated });
    states[item.id] = { score: scored.percent, responses, submitted: true, submittedAt: '2026-01-01T11:00:00.000Z', evidencePoints: scored.evidencePoints };
  }
  const interviews = banks.interviewBank.slice(0, 3);
  const conversationState = Object.fromEntries(interviews.map(item => [item.id, { finalized: true,
    criterionScores: Object.fromEntries(item.rubricCriteria.map(criterion => [criterion.id, interviewPoint])),
    explicitUnsafeDomains: [], patternTags: {}, transcript: [{ role: 'user', content: 'Synthetic practitioner explanation.' }] }]));
  const applied = Object.values(states).reduce((sum, state) => sum + state.score, 0) / 4;
  const interview = interviews.reduce((sum, item) => sum + scoreInterviewConversation(item, conversationState[item.id].criterionScores).percent, 0) / 3;
  const evidence = [...knowledgeResult.evidencePoints, ...Object.values(states).flatMap(state => state.evidencePoints)];
  return {
    id: CORRECTION_ATTEMPT, user_id: CORRECTION_STUDENT, course_slug: config.courseSlug,
    assessment_version: config.assessmentVersion, standard_version: config.standardVersion, bank_version: config.bankVersion,
    attempt_number: 3, status: 'scored', certification_decision: 'not_yet_passed', decision_at: '2026-01-01T11:30:00.000Z',
    started_at: '2026-01-01T10:00:00.000Z', updated_at: '2026-01-01T11:30:00.000Z',
    part1_selected_ids: knowledge.map(item => item.id), part1_responses: knowledgeResponses, knowledge_score: knowledgeResult.percent,
    part2_selected_ids: cases.map(item => item.id), part2_case_state: states, applied_cases_score: applied,
    part3_selected_ids: interviews.map(item => item.id), part3_conversation_state: conversationState, interview_score: interview,
    overall_score: computeOverallWeighted({ knowledgePercent: knowledgeResult.percent, appliedCasesPercent: applied, interviewPercent: interview }, config.weights),
    critical_domain_results: evaluateCriticalDomains(evidence, config.criticalDomains),
    result_correction_id: null, result_correction_policy: null, result_corrected_at: null,
  };
}
