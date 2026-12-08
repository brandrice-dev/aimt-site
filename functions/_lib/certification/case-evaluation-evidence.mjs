// Written-case evidence is private staff material. Never put this payload in
// certification_attempts (students can SELECT their own complete attempt row).
// The service-only finalization RPC stores it atomically with the case score.

export const WRITTEN_CASE_EVALUATOR_VERSION = 'headspa-written-case-criteria-v1-2026-12-08';
export const CASE_EVIDENCE_VERSION = 'headspa-case-evidence-v1-2026-12-08';

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function fail(message) {
  throw new Error('Invalid case evaluation: ' + message + '. Retry evaluation; no grading decision was made.');
}

function exactKeys(value, expected, label) {
  if (!isRecord(value)) fail(label + ' must be an object');
  const keys = Object.keys(value);
  if (keys.length !== expected.length || expected.some((key) => !Object.hasOwn(value, key))) {
    fail(label + ' has missing or unexpected fields');
  }
}

export function getCaseRubricCriteria(part) {
  const rubric = part && part.rubric;
  if (!isRecord(rubric) || !Array.isArray(rubric.criteria) || !rubric.criteria.length) {
    fail('an explicit human-authored criterion rubric is required');
  }
  const criteria = rubric.criteria.map((criterion, index) => {
    if (!isRecord(criterion) || !Number.isFinite(criterion.points) || criterion.points <= 0 ||
        typeof criterion.description !== 'string' || !criterion.description.trim()) {
      fail('invalid rubric criterion');
    }
    return { criterionId: 'c' + (index + 1), description: criterion.description, maxPoints: criterion.points };
  });
  const total = criteria.reduce((sum, criterion) => sum + criterion.maxPoints, 0);
  if (!Number.isFinite(rubric.totalPoints) || rubric.totalPoints !== total) fail('rubric total does not match its criteria');
  return criteria;
}

// Use only the structured-output subset already used by the shared grader.
// Bounds and quotation fidelity are enforced locally, not trusted to schema.
export function buildCaseEvaluationJsonSchema(criteria) {
  const properties = {};
  for (const criterion of criteria) {
    properties[criterion.criterionId] = {
      type: 'object',
      properties: {
        points: { type: 'number' },
        reason: { type: 'string' },
        evidenceQuote: { anyOf: [{ type: 'string' }, { type: 'null' }] },
      },
      required: ['points', 'reason', 'evidenceQuote'],
      additionalProperties: false,
    };
  }
  return {
    type: 'object',
    properties: {
      criterionResults: {
        type: 'object', properties, required: criteria.map((criterion) => criterion.criterionId), additionalProperties: false,
      },
      explicitUnsafe: { type: 'boolean' },
      unsafeEvidenceQuote: { anyOf: [{ type: 'string' }, { type: 'null' }] },
      patternTag: { anyOf: [{ type: 'string' }, { type: 'null' }] },
    },
    required: ['criterionResults', 'explicitUnsafe', 'unsafeEvidenceQuote', 'patternTag'],
    additionalProperties: false,
  };
}

function validateQuote(quote, response, label, required) {
  if (quote === null && !required) return;
  if (typeof quote !== 'string' || !quote.trim() || quote.length > 2000 || !response.includes(quote)) {
    fail(label + ' must quote a contiguous passage from the submitted response');
  }
}

export function validateCaseCriterionEvaluation(parsed, criteria, studentResponse) {
  if (typeof studentResponse !== 'string') fail('student response must be text');
  exactKeys(parsed, ['criterionResults', 'explicitUnsafe', 'unsafeEvidenceQuote', 'patternTag'], 'evaluation');
  exactKeys(parsed.criterionResults, criteria.map((criterion) => criterion.criterionId), 'criterion results');
  if (typeof parsed.explicitUnsafe !== 'boolean') fail('unsafe flag must be boolean');
  if (parsed.patternTag !== null && (typeof parsed.patternTag !== 'string' || !/^[a-z][a-z0-9_]{0,79}$/.test(parsed.patternTag))) {
    fail('pattern tag is invalid');
  }
  validateQuote(parsed.unsafeEvidenceQuote, studentResponse, 'unsafe evidence', parsed.explicitUnsafe);
  if (!parsed.explicitUnsafe && parsed.unsafeEvidenceQuote !== null) fail('unsafe evidence without an unsafe flag');
  const criterionResults = criteria.map((criterion) => {
    const result = parsed.criterionResults[criterion.criterionId];
    exactKeys(result, ['points', 'reason', 'evidenceQuote'], criterion.criterionId);
    if (!Number.isFinite(result.points) || result.points < 0 || result.points > criterion.maxPoints) {
      fail(criterion.criterionId + ' points are outside the rubric range');
    }
    if (typeof result.reason !== 'string' || !result.reason.trim() || result.reason.length > 2000) {
      fail(criterion.criterionId + ' needs a concise rubric-grounded explanation');
    }
    validateQuote(result.evidenceQuote, studentResponse, criterion.criterionId + ' evidence', result.points > 0);
    return { ...criterion, points: result.points, reason: result.reason.trim(), evidenceQuote: result.evidenceQuote };
  });
  const totalPoints = criteria.reduce((sum, criterion) => sum + criterion.maxPoints, 0);
  const earnedPoints = criterionResults.reduce((sum, criterion) => sum + criterion.points, 0);
  return {
    correctnessScore: earnedPoints / totalPoints,
    criterionResults,
    earnedPoints,
    totalPoints,
    explicitUnsafe: parsed.explicitUnsafe,
    unsafeEvidenceQuote: parsed.unsafeEvidenceQuote,
    patternTag: parsed.patternTag,
    evaluatorVersion: WRITTEN_CASE_EVALUATOR_VERSION,
  };
}

function canonicalJson(value) {
  if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
  if (isRecord(value)) {
    return '{' + Object.keys(value).sort().map((key) => JSON.stringify(key) + ':' + canonicalJson(value[key])).join(',') + '}';
  }
  if (value !== null && !['string', 'number', 'boolean'].includes(typeof value)) fail('fingerprint input is not JSON');
  if (typeof value === 'number' && !Number.isFinite(value)) fail('fingerprint input contains a non-finite number');
  return JSON.stringify(value);
}

export async function fingerprintCaseEvidence(value) {
  const bytes = new TextEncoder().encode(canonicalJson(value));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return 'sha256:' + Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function buildPrivateCaseEvidence({ caseDef, responses, scored, cadenceEvaluatedParts }) {
  const [rubricFingerprint, responseFingerprint] = await Promise.all([
    fingerprintCaseEvidence(caseDef), fingerprintCaseEvidence(responses),
  ]);
  const partResults = scored.partResults.map((result) => {
    const part = caseDef.parts.find((candidate) => candidate.id === result.partId);
    const evaluation = cadenceEvaluatedParts[result.partId];
    if (!part || (part.type === 'structured-short-response' && (!evaluation ||
        evaluation.evaluatorVersion !== WRITTEN_CASE_EVALUATOR_VERSION || !evaluation.criterionResults?.length))) {
      fail('written case evidence is incomplete');
    }
    return {
      ...result,
      type: part.type,
      criterionResults: evaluation ? evaluation.criterionResults : [],
      evaluatorVersion: evaluation ? evaluation.evaluatorVersion : null,
      unsafeEvidenceQuote: evaluation ? evaluation.unsafeEvidenceQuote : null,
      modelInfo: evaluation ? evaluation.modelInfo : null,
    };
  });
  return {
    case_version: String(caseDef.version),
    evaluator_version: CASE_EVIDENCE_VERSION,
    rubric_fingerprint: rubricFingerprint,
    response_fingerprint: responseFingerprint,
    part_results: partResults,
  };
}
