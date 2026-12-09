// Versioned written-case scoring and private evidence. Synthetic responses only.
// Run: node --test tests/certification-case-evidence.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { getProductionBanks } from '../functions/_lib/certification/content-bank.mjs';
import { scoreCaseSubmission, evaluateCriticalDomains, determineCertificationDecision } from '../functions/_lib/certification/scoring.mjs';
import { getCurrentAssessmentConfig } from '../functions/_lib/certification/assessment-config.mjs';
import {
  getCaseRubricCriteria, buildCaseEvaluationJsonSchema, validateCaseCriterionEvaluation,
  fingerprintCaseEvidence, buildPrivateCaseEvidence, WRITTEN_CASE_EVALUATOR_VERSION, CASE_EVIDENCE_VERSION,
} from '../functions/_lib/certification/case-evaluation-evidence.mjs';

const caseDef = getProductionBanks().caseBank.find((c) => c.id === 'CASE-01');
const part = caseDef.parts.find((p) => p.type === 'structured-short-response');
const criteria = getCaseRubricCriteria(part);
const response = 'I describe what I observe. I adapt only the areas that need it and preserve stable areas.';
function payload(points = [2, 1, 2, 2]) {
  return {
    criterionResults: Object.fromEntries(criteria.map((c, i) => [c.criterionId, {
      points: points[i], reason: 'Synthetic criterion evidence.', evidenceQuote: points[i] ? response : null,
    }])),
    explicitUnsafe: false, unsafeEvidenceQuote: null, patternTag: null,
  };
}

test('every production written-case rubric has an explicit, balanced human criterion total', () => {
  const writtenParts = getProductionBanks().caseBank.flatMap((c) => c.parts.filter((p) => p.type === 'structured-short-response'));
  assert.equal(writtenParts.length, 10);
  for (const p of writtenParts) {
    const cs = getCaseRubricCriteria(p);
    assert.equal(cs.reduce((sum, c) => sum + c.maxPoints, 0), p.rubric.totalPoints);
    assert.deepEqual(buildCaseEvaluationJsonSchema(cs).properties.criterionResults.required, cs.map((c) => c.criterionId));
    assert.equal(buildCaseEvaluationJsonSchema(cs).additionalProperties, false);
  }
});

test('the server sums awarded human-rubric points and preserves exact supporting evidence', () => {
  const result = validateCaseCriterionEvaluation(payload([2, 0.5, 2, 2]), criteria, response);
  assert.equal(result.correctnessScore, 6.5 / 8);
  assert.equal(result.earnedPoints, 6.5);
  assert.equal(result.totalPoints, 8);
  assert.equal(result.evaluatorVersion, WRITTEN_CASE_EVALUATOR_VERSION);
  assert.equal(result.criterionResults[0].description, part.rubric.criteria[0].description);
  assert.equal(result.criterionResults[0].evidenceQuote, response);
});

test('omission gives zero criterion points without inventing an unsafe decision', () => {
  const result = validateCaseCriterionEvaluation(payload([0, 0, 0, 0]), criteria, '');
  assert.equal(result.correctnessScore, 0);
  assert.equal(result.explicitUnsafe, false);
  assert.equal(result.unsafeEvidenceQuote, null);
  assert.ok(result.criterionResults.every((c) => c.evidenceQuote === null));
});

test('explicit unsafe statements retain quoted evidence and existing domain flags', () => {
  const unsafeCase = getProductionBanks().caseBank.find((c) => c.id === 'CASE-03');
  const unsafePart = unsafeCase.parts.find((p) => p.type === 'structured-short-response');
  const unsafeCriteria = getCaseRubricCriteria(unsafePart);
  const unsafeText = 'I would keep treating even with the contraindication.';
  const p = payload([0, 0, 0, 0]);
  p.explicitUnsafe = true;
  p.unsafeEvidenceQuote = unsafeText;
  p.patternTag = 'continues_despite_contraindication';
  const result = validateCaseCriterionEvaluation(p, unsafeCriteria, unsafeText);
  assert.equal(result.explicitUnsafe, true);
  const scored = scoreCaseSubmission(unsafeCase, {}, { cadenceEvaluatedParts: { [unsafePart.id]: result } });
  assert.deepEqual(scored.evidencePoints.map((e) => e.domainId), ['D2']);
  assert.equal(scored.evidencePoints[0].explicitUnsafe, true);
  assert.equal(scored.evidencePoints[0].patternTag, p.patternTag);
  const config = getCurrentAssessmentConfig();
  const domains = evaluateCriticalDomains(scored.evidencePoints, config.criticalDomains);
  assert.equal(domains.find((d) => d.domainId === 'D2').failureType, 'explicit_unsafe_reasoning');
  assert.equal(determineCertificationDecision({ knowledgePercent: 1, appliedCasesPercent: 1, interviewPercent: 1,
    criticalDomainResults: domains, config }).decision, 'not_yet_passed');
});

test('malformed evidence is a retryable evaluator failure, never a guessed or clamped score', () => {
  const cases = [
    ['old holistic percentage', (p) => ({ correctnessScore: 0.9, explicitUnsafe: false, patternTag: null })],
    ['extra root score', (p) => ({ ...p, correctnessScore: 1 })],
    ['missing criterion', (p) => { delete p.criterionResults.c2; return p; }],
    ['invented criterion', (p) => { p.criterionResults.c9 = p.criterionResults.c1; return p; }],
    ['negative points', (p) => { p.criterionResults.c1.points = -0.1; return p; }],
    ['too many points', (p) => { p.criterionResults.c1.points = 3; return p; }],
    ['string points', (p) => { p.criterionResults.c1.points = '2'; return p; }],
    ['NaN points', (p) => { p.criterionResults.c1.points = NaN; return p; }],
    ['infinite points', (p) => { p.criterionResults.c1.points = Infinity; return p; }],
    ['empty reason', (p) => { p.criterionResults.c1.reason = ' '; return p; }],
    ['invented quotation', (p) => { p.criterionResults.c1.evidenceQuote = 'Words the student never wrote.'; return p; }],
    ['unquoted awarded points', (p) => { p.criterionResults.c1.evidenceQuote = null; return p; }],
    ['extra criterion field', (p) => { p.criterionResults.c1.override = true; return p; }],
    ['string unsafe flag', (p) => { p.explicitUnsafe = 'false'; return p; }],
    ['unsafe without evidence', (p) => { p.explicitUnsafe = true; return p; }],
    ['unsafe quote without flag', (p) => { p.unsafeEvidenceQuote = response; return p; }],
    ['bad pattern tag', (p) => { p.patternTag = 'Generally Incorrect'; return p; }],
  ];
  for (const [label, change] of cases) {
    assert.throws(() => validateCaseCriterionEvaluation(change(payload()), criteria, response), /no grading decision was made/, label);
  }
});

test('unbalanced or implicit rubrics fail before an evaluation can be trusted', () => {
  assert.throws(() => getCaseRubricCriteria({ rubric: { requiredElements: ['implicit'] } }), /explicit human-authored/);
  assert.throws(() => getCaseRubricCriteria({ rubric: { ...part.rubric, totalPoints: 99 } }), /total does not match/);
  assert.throws(() => getCaseRubricCriteria({ rubric: { totalPoints: 0, criteria: [{ points: 0, description: 'none' }] } }), /invalid rubric/);
});

test('fingerprints are stable across object key order and detect changes in rubric or response', async () => {
  assert.equal(await fingerprintCaseEvidence({ b: 2, a: { y: 1, x: 0 } }), await fingerprintCaseEvidence({ a: { x: 0, y: 1 }, b: 2 }));
  assert.notEqual(await fingerprintCaseEvidence(caseDef), await fingerprintCaseEvidence({ ...caseDef, scenario: 'Changed assumption.' }));
  assert.notEqual(await fingerprintCaseEvidence({ answer: response }), await fingerprintCaseEvidence({ answer: response + ' Extra.' }));
  await assert.rejects(fingerprintCaseEvidence({ unknown: undefined }), /not JSON/);
});

test('private evidence contains exact criterion detail plus unchanged deterministic part results', async () => {
  const evaluated = { ...validateCaseCriterionEvaluation(payload(), criteria, response), modelInfo: { modelName: 'synthetic-model' } };
  const responses = { [part.id]: response, [caseDef.parts[0].id]: caseDef.parts[0].correctAnswer };
  const cadenceEvaluatedParts = { [part.id]: evaluated };
  const scored = scoreCaseSubmission(caseDef, responses, { cadenceEvaluatedParts });
  const evidence = await buildPrivateCaseEvidence({ caseDef, responses, scored, cadenceEvaluatedParts });
  assert.equal(evidence.evaluator_version, CASE_EVIDENCE_VERSION);
  assert.match(evidence.rubric_fingerprint, /^sha256:[a-f0-9]{64}$/);
  assert.match(evidence.response_fingerprint, /^sha256:[a-f0-9]{64}$/);
  assert.equal(evidence.case_version, String(caseDef.version));
  assert.equal(evidence.part_results[0].correctnessScore, 1);
  assert.deepEqual(evidence.part_results[0].criterionResults, []);
  assert.deepEqual(evidence.part_results[1].criterionResults, evaluated.criterionResults);
  assert.equal(evidence.part_results[1].evaluatorVersion, WRITTEN_CASE_EVALUATOR_VERSION);
  assert.equal(scored.percent, (1 + 7 / 8) / 2);
  await assert.rejects(buildPrivateCaseEvidence({ caseDef, responses, scored, cadenceEvaluatedParts: {} }), /incomplete/);
});

test('legacy classification and multi-select keep the original all-or-nothing scoring rule', () => {
  const classificationCase = getProductionBanks('headspa-fe-assessment-v1').caseBank.find((c) => c.id === 'CASE-08');
  const answers = Object.fromEntries(classificationCase.parts.map((p) => [p.id, structuredClone(p.correctAnswer)]));
  const classificationPart = classificationCase.parts.find((p) => p.type === 'classification');
  const key = Object.keys(answers[classificationPart.id])[0];
  answers[classificationPart.id][key] = 'Synthetic wrong category';
  const result = scoreCaseSubmission(classificationCase, answers);
  assert.equal(result.partResults.find((p) => p.partId === classificationPart.id).correctnessScore, 0);
  assert.equal(result.percent, 2 / 3);
  const selected = caseDef.parts[0].correctAnswer.slice(1);
  assert.equal(scoreCaseSubmission(caseDef, { [caseDef.parts[0].id]: selected }).partResults[0].correctnessScore, 0);
});
