// Private educator operations. This module is used only by the protected
// owner/admin endpoint; no assessment material is shipped in its client JS.
// Historical records are never interpreted against an unknown bank version.
import { fingerprintCaseEvidence } from '../certification/case-evaluation-evidence.mjs';

export const EDUCATOR_COURSE_SLUG = 'headspa-mastery';
export const EDUCATOR_REVIEW_SCHEMA = 'aimt-educator-review-v1';
export const MAX_REFERENCE_IMPORT = 20;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DECISIONS = new Set(['review_in_progress', 'further_review', 'ready_for_attempt4', 'ready_for_result_correction']);
const NOTE_FIELDS = ['independentDemonstration', 'gaps', 'teaching', 'reviewPlan'];

export class EducatorReviewError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

export function validateReviewScope(input) {
  const scope = {
    userId: String(input.userId || ''),
    requestId: String(input.requestId || ''),
    courseSlug: String(input.courseSlug || ''),
  };
  if (!UUID.test(scope.userId) || !UUID.test(scope.requestId) || scope.courseSlug !== EDUCATOR_COURSE_SLUG) {
    throw new EducatorReviewError('A valid student, educator request, and course are required.');
  }
  return scope;
}

export function validateRevision(value, { authorization = false } = {}) {
  if (!Number.isSafeInteger(value) || value < (authorization ? 1 : 0)) {
    throw new EducatorReviewError('Reload the educator review before saving.');
  }
  return value;
}

export function normalizeReview(input, now = Date.now()) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new EducatorReviewError('Review notes are required.');
  const allowed = new Set(['schemaVersion', 'sessionCompleted', 'sessionAt', 'decision', ...NOTE_FIELDS]);
  if (Object.keys(input).some((key) => !allowed.has(key))) throw new EducatorReviewError('Unexpected review field.');
  if (typeof input.sessionCompleted !== 'boolean' || !DECISIONS.has(input.decision)) {
    throw new EducatorReviewError('Choose the session status and educator decision.');
  }
  const review = { schemaVersion: EDUCATOR_REVIEW_SCHEMA, sessionCompleted: input.sessionCompleted, sessionAt: null };
  if (input.sessionAt !== null && input.sessionAt !== undefined && input.sessionAt !== '') {
    const date = new Date(input.sessionAt);
    if (!Number.isFinite(date.getTime()) || date.getTime() > now + 60000) throw new EducatorReviewError('Enter the date and time of the completed session.');
    review.sessionAt = date.toISOString();
  }
  if (review.sessionCompleted && !review.sessionAt) throw new EducatorReviewError('A completed session needs its date and time.');
  for (const field of NOTE_FIELDS) {
    if (typeof input[field] !== 'string' || input[field].length > 8000) throw new EducatorReviewError('Each notes field must be text of no more than 8,000 characters.');
    review[field] = input[field].trim();
  }
  review.decision = input.decision;
  if (review.decision === 'ready_for_attempt4') {
    const reason = readinessIssue(review);
    if (reason) throw new EducatorReviewError(reason);
  }
  if (review.decision === 'ready_for_result_correction' && (!review.sessionCompleted || !review.sessionAt ||
      !review.independentDemonstration || !review.teaching || !review.reviewPlan)) {
    throw new EducatorReviewError('Complete the check-in and save its independent evidence, teaching and review decision before marking a result ready for correction.');
  }
  return review;
}

export function readinessIssue(review) {
  if (!review?.sessionCompleted || !review.sessionAt) return 'Record a completed educator session before authorization.';
  if (review.decision !== 'ready_for_attempt4') return 'The saved educator decision must be ready for attempt four.';
  if (!review.independentDemonstration?.trim()) return 'Record what the student demonstrated independently.';
  if (!review.teaching?.trim()) return 'Record the teaching provided, or state that none was needed.';
  if (!review.reviewPlan?.trim()) return 'Record the review completed and readiness decision.';
  return null;
}

export function matchesReviewBank(attempt, bank, config) {
  return !!attempt && !!config && !!bank &&
    attempt.course_slug === config.courseSlug &&
    attempt.assessment_version === config.assessmentVersion &&
    attempt.standard_version === config.standardVersion &&
    attempt.bank_version === config.bankVersion &&
    attempt.bank_version === bank.bankVersion;
}

function referenceKey(row) { return `${row.item_id}\u0000${row.part_id || ''}`; }

function matchingReferences(attempt, references) {
  const selected = new Map();
  for (const row of references || []) {
    if (row.course_slug !== attempt.course_slug || row.assessment_version !== attempt.assessment_version ||
      row.standard_version !== attempt.standard_version || row.bank_version !== attempt.bank_version) continue;
    const key = referenceKey(row);
    const previous = selected.get(key);
    if (!previous || String(row.reviewed_at || '') > String(previous.reviewed_at || '')) selected.set(key, row);
  }
  return selected;
}

function referenceProjection(row) {
  return row ? {
    exampleAnswer: row.example_answer,
    referenceVersion: row.reference_version,
    sourceRef: row.source_ref,
    reviewedBy: row.reviewed_by,
    reviewedAt: row.reviewed_at,
  } : null;
}

function answerText(part, response) {
  if (part.type === 'single-best-answer') return part.choices?.[response] ?? 'No recorded choice';
  if (part.type === 'multi-select' || part.type === 'sequencing') {
    return Array.isArray(response) ? response.map((n) => part.choices?.[n] ?? String(n)) : [];
  }
  if (part.type === 'classification') {
    return (part.items || []).map((item) => ({ item: item.label, answer: response?.[item.id] ?? 'No recorded classification' }));
  }
  return typeof response === 'string' ? response : '';
}

// Presentation only: returns authoritative stored scores; never regrades an
// attempt or invents missing evaluator reasons for historical records.
export async function projectEducatorAttempt(attempt, { bank, config, references = [], evaluations = [] }) {
  const supported = matchesReviewBank(attempt, bank, config);
  const output = {
    id: attempt.id, attemptNumber: attempt.attempt_number, status: attempt.status,
    assessmentVersion: attempt.assessment_version, standardVersion: attempt.standard_version, bankVersion: attempt.bank_version,
    decision: attempt.certification_decision, decisionAt: attempt.decision_at,
    scores: { knowledge: attempt.knowledge_score, applied: attempt.applied_cases_score, interview: attempt.interview_score, overall: attempt.overall_score },
    criticalDomains: attempt.critical_domain_results || [],
    bankSupported: supported,
    bankWarning: supported ? null : 'The recorded assessment version is not installed for educator review. Original answers are shown without a substituted question or rubric.',
    knowledge: [], cases: [], interviews: [],
  };
  const refs = supported ? matchingReferences(attempt, references) : new Map();
  for (const id of attempt.part1_selected_ids || []) {
    const item = supported ? bank.knowledgeBank.find((row) => row.id === id && row.status === 'approved') : null;
    const response = attempt.part1_responses?.[id];
    output.knowledge.push({
      id, response: response ?? null, prompt: item?.prompt ?? null,
      choices: item?.choices ?? null, selectedAnswer: item ? item.choices?.[response] ?? null : null,
      expectedAnswer: item ? item.choices?.[item.correctChoice] ?? null : null,
      correct: item ? response === item.correctChoice : null,
      rationale: item?.rationale ?? null, competency: item?.competency ?? null, sourceSection: item?.sourceSection ?? null,
    });
  }
  for (const id of attempt.part2_selected_ids || []) {
    let item = supported ? bank.caseBank.find((row) => row.id === id && row.status === 'approved') : null;
    const state = attempt.part2_case_state?.[id] || {};
    const candidate = evaluations.find((row) => row.attempt_id === attempt.id && row.case_id === id &&
      row.user_id === attempt.user_id && row.course_slug === attempt.course_slug);
    let evidence = null;
    let evidenceWarning = null;
    // Version labels alone cannot prove that the displayed answer and rubric
    // are the bytes that were graded. Verify their canonical hashes against
    // the immutable private record, including records predating state hashes.
    if (item && (candidate || state.rubricFingerprint || state.responseFingerprint)) {
      const [rubricHash, responseHash] = await Promise.all([
        fingerprintCaseEvidence(item), fingerprintCaseEvidence(state.responses || {}),
      ]);
      const versionsMatch = !candidate || (candidate.assessment_version === attempt.assessment_version &&
        candidate.standard_version === attempt.standard_version && candidate.bank_version === attempt.bank_version &&
        String(candidate.case_version) === String(item.version));
      if (!versionsMatch || (candidate && candidate.rubric_fingerprint !== rubricHash) ||
          (state.rubricFingerprint && state.rubricFingerprint !== rubricHash)) {
        evidenceWarning = 'Grading record integrity warning: the installed case does not match the version or rubric fingerprint recorded for this assessment. Original answers are shown; the current question, rubric, examples, and grading reasons are withheld.';
        item = null;
      } else if ((candidate && candidate.response_fingerprint !== responseHash) ||
                 (state.responseFingerprint && state.responseFingerprint !== responseHash)) {
        evidenceWarning = 'Grading record integrity warning: the stored response does not match the response fingerprint recorded at grading. Grading reasons are withheld pending investigation.';
      } else {
        evidence = candidate || null;
      }
    }
    output.cases.push({
      id, score: state.score ?? null, scenario: item?.scenario ?? null,
      competencies: item?.competencies ?? [], sourceSection: item?.sourceSection ?? null,
      rawResponses: state.responses || {},
      evidenceAvailable: !!evidence,
      evidenceIntegrity: evidenceWarning ? 'mismatch' : evidence ? 'verified' : 'unavailable',
      evidenceWarning,
      gradingEvidence: evidence ? { evaluatorVersion: evidence.evaluator_version, partResults: evidence.part_results, createdAt: evidence.created_at } : null,
      parts: item ? item.parts.map((part) => ({
        id: part.id, type: part.type, prompt: part.prompt,
        response: state.responses?.[part.id] ?? null,
        responseText: answerText(part, state.responses?.[part.id]),
        expectedAnswer: part.type === 'structured-short-response' ? null : answerText(part, part.correctAnswer),
        rubric: part.rubric || null,
        reference: referenceProjection(refs.get(`${id}\u0000${part.id}`)),
      })) : [],
    });
  }
  for (const id of attempt.part3_selected_ids || []) {
    const item = supported ? bank.interviewBank.find((row) => row.id === id && row.status === 'approved') : null;
    const state = attempt.part3_conversation_state?.[id] || {};
    output.interviews.push({
      id, primaryPrompt: item?.primaryPrompt ?? null,
      transcript: (state.transcript || []).map((turn) => ({ role: turn.role, content: turn.content })),
      criterionScores: state.criterionScores || null, rubricCriteria: item?.rubricCriteria || null,
      followUpUsed: state.followUpUsed === true,
      reference: referenceProjection(refs.get(`${id}\u0000`)),
    });
  }
  return output;
}

export function normalizeReferenceImport(entries, bank, config) {
  if (!Array.isArray(entries) || entries.length < 1 || entries.length > MAX_REFERENCE_IMPORT) throw new EducatorReviewError('Import between 1 and 20 educator examples at a time.');
  const seen = new Set();
  return entries.map((input) => {
    if (!input || typeof input !== 'object' || !matchesReviewBank(input, bank, config)) throw new EducatorReviewError('Every example must match the supported course, assessment, standard, and bank versions.');
    const itemId = String(input.item_id || '');
    const partId = String(input.part_id || '');
    const item = bank.caseBank.find((row) => row.id === itemId && row.status === 'approved');
    const interview = bank.interviewBank.find((row) => row.id === itemId && row.status === 'approved');
    const validPart = item?.parts?.some((part) => part.id === partId && part.type === 'structured-short-response');
    if (!validPart && !(interview && partId === '')) throw new EducatorReviewError('Examples can be installed only for an approved written case part or interview.');
    if (typeof input.example_answer !== 'string' || !input.example_answer.trim() || input.example_answer.length > 20000) throw new EducatorReviewError('Each example must contain between 1 and 20,000 characters.');
    if (typeof input.source_ref !== 'string' || !input.source_ref.trim() || input.source_ref.length > 2000) throw new EducatorReviewError('Each example needs its approved source reference.');
    if (typeof input.reference_version !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/.test(input.reference_version)) throw new EducatorReviewError('Each example needs a valid immutable reference version.');
    const key = `${itemId}\u0000${partId}`;
    if (seen.has(key)) throw new EducatorReviewError('The import contains a duplicate example.');
    seen.add(key);
    return {
      course_slug: config.courseSlug, assessment_version: config.assessmentVersion, standard_version: config.standardVersion,
      bank_version: bank.bankVersion, item_id: itemId, part_id: partId,
      example_answer: input.example_answer.trim(), source_ref: input.source_ref.trim(), reference_version: input.reference_version,
    };
  });
}
