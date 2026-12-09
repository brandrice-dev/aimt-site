// Offline policy and safety checks. No learner records or model calls.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { getProductionBanks } from '../functions/_lib/certification/content-bank.mjs';
import { ASSESSMENT_VERSION_V1, ASSESSMENT_VERSION_V2, getAssessmentConfig } from '../functions/_lib/certification/assessment-config.mjs';
import {
  CASE_SCORING_POLICY_V1, CASE_SCORING_POLICY_V2, validateCaseScoringInputs,
  scoreCaseSubmission, evaluateCriticalDomains, determineCertificationDecision,
} from '../functions/_lib/certification/scoring.mjs';

const v1 = getProductionBanks(ASSESSMENT_VERSION_V1);
const v2 = getProductionBanks(ASSESSMENT_VERSION_V2);
const config = getAssessmentConfig(ASSESSMENT_VERSION_V2);
const policy = { scoringPolicy: CASE_SCORING_POLICY_V2 };
const find = (bank, id) => bank.caseBank.find((item) => item.id === id);
function responsesFor(scenario) {
  return Object.fromEntries(scenario.parts.map((part) => [part.id,
    part.type === 'structured-short-response' ? 'Synthetic scorer fixture.' : structuredClone(part.correctAnswer)]));
}
function score(scenario, responses, selectedPolicy = CASE_SCORING_POLICY_V2) {
  return scoreCaseSubmission(scenario, responses, { scoringPolicy: selectedPolicy,
    cadenceEvaluatedParts: Object.fromEntries(scenario.parts.filter((part) => part.type === 'structured-short-response')
      .map((part) => [part.id, { correctnessScore: .625, explicitUnsafe: false, patternTag: null }])) });
}
function partScore(scenario, part, selected, selectedPolicy) {
  return score(scenario, { ...responsesFor(scenario), [part.id]: selected }, selectedPolicy)
    .partResults.find((item) => item.partId === part.id).correctnessScore;
}
function close(actual, expected) { assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} != ${expected}`); }

test('V1 bank stays byte-identical and each assessment resolves its own policy', () => {
  const digest = createHash('sha256').update(readFileSync(new URL('../functions/_lib/certification/content-bank-v1.mjs', import.meta.url))).digest('hex');
  assert.equal(digest, '68753ea2bc7ce688ac6ffb9b295ae7527229996d2a5dfcdf10d45dd33bcacc6b');
  assert.equal(getAssessmentConfig(ASSESSMENT_VERSION_V1).partII.scoringPolicy, undefined);
  assert.equal(config.partII.scoringPolicy, CASE_SCORING_POLICY_V2);
  assert.equal(validateCaseScoringInputs({}, {}), CASE_SCORING_POLICY_V1);
  assert.throws(() => validateCaseScoringInputs({}, {}, { scoringPolicy: 'unknown' }), { code: 'UNSUPPORTED_CASE_SCORING_POLICY' });
  assert.throws(() => validateCaseScoringInputs({}, {}, { scoringPolicy: null }), { code: 'UNSUPPORTED_CASE_SCORING_POLICY' });
});

test('all 384 multi-select subsets retain V1 exact matching and satisfy V2 arithmetic and monotonicity', () => {
  let subsets = 0, edges = 0;
  for (const scenario of v2.caseBank) {
    for (const part of scenario.parts.filter((item) => item.type === 'multi-select')) {
      const historical = find(v1, scenario.id);
      const historicalPart = historical.parts.find((item) => item.id === part.id);
      assert.deepEqual(historicalPart.choices, part.choices);
      assert.deepEqual(historicalPart.correctAnswer, part.correctAnswer);
      const key = new Set(part.correctAnswer), R = key.size, D = part.choices.length - R;
      let perfect = 0;
      for (let mask = 0; mask < 2 ** part.choices.length; mask++) {
        const selected = part.choices.map((_, index) => index).filter((index) => mask & (1 << index));
        const C = selected.filter((index) => key.has(index)).length, W = selected.length - C;
        const expected = Math.max(0, C / R - W / D);
        const actual = partScore(scenario, part, selected, CASE_SCORING_POLICY_V2);
        close(actual, expected);
        assert.ok(actual >= 0 && actual <= 1);
        assert.equal(partScore(historical, historicalPart, selected, CASE_SCORING_POLICY_V1), C === R && W === 0 ? 1 : 0);
        if (actual === 1) { perfect++; assert.equal(C, R); assert.equal(W, 0); }
        if (!selected.length || selected.length === part.choices.length) assert.equal(actual, 0);
        for (let index = 0; index < part.choices.length; index++) {
          if (selected.includes(index)) continue;
          const added = partScore(scenario, part, [...selected, index], CASE_SCORING_POLICY_V2);
          assert.ok(key.has(index) ? added >= actual : added <= actual);
          edges++;
        }
        subsets++;
      }
      assert.equal(perfect, 1);
      for (const missing of key) close(partScore(scenario, part, [...key].filter((index) => index !== missing)), (R - 1) / R);
    }
  }
  assert.equal(subsets, 384);
  assert.equal(edges, 1408);
});

test('the single-distractor item has the documented conservative penalty', () => {
  const scenario = find(v2, 'CASE-11');
  const part = scenario.parts.find((item) => item.type === 'multi-select');
  const distractor = part.choices.map((_, index) => index).find((index) => !part.correctAnswer.includes(index));
  assert.equal(part.choices.length - part.correctAnswer.length, 1);
  close(partScore(scenario, part, part.correctAnswer.slice(1)), .8);
  assert.equal(partScore(scenario, part, [...part.correctAnswer, distractor]), 0);
  assert.equal(partScore(scenario, part, [part.correctAnswer[0], distractor]), 0);
});

test('V2 malformed/unknown selections reject before grading, and blank answers earn zero', () => {
  const scenario = find(v2, 'CASE-01');
  const part = scenario.parts.find((item) => item.type === 'multi-select');
  for (const invalid of [[99], [-1], [1.5], ['1'], [true], [1, 1], {}, '1']) {
    assert.throws(() => validateCaseScoringInputs(scenario, { [part.id]: invalid }, policy), { code: 'INVALID_CASE_SCORING_RESPONSE' });
  }
  assert.throws(() => validateCaseScoringInputs(scenario, { unknownPart: [] }, policy), { code: 'INVALID_CASE_SCORING_RESPONSE' });
  assert.throws(() => validateCaseScoringInputs(scenario, [], policy), { code: 'INVALID_CASE_SCORING_RESPONSE' });
  for (const blank of [undefined, null, '', '  ', []]) assert.equal(partScore(scenario, part, blank), 0);
  const inherited = Object.create({ [part.id]: part.correctAnswer });
  const result = score(scenario, inherited);
  assert.equal(result.partResults.find((item) => item.partId === part.id).correctnessScore, 0);
});

test('legacy input behavior remains unchanged instead of silently applying V2 validation', () => {
  const scenario = find(v1, 'CASE-01');
  const part = scenario.parts.find((item) => item.type === 'multi-select');
  assert.equal(partScore(scenario, part, [...part.correctAnswer, part.correctAnswer[0]], CASE_SCORING_POLICY_V1), 1);
  assert.equal(partScore(scenario, part, [...part.correctAnswer, 99], CASE_SCORING_POLICY_V1), 0);
  const classificationCase = find(v1, 'CASE-08');
  const classification = classificationCase.parts.find((item) => item.type === 'classification');
  assert.equal(partScore(classificationCase, classification, { ...classification.correctAnswer, extra: 'legacy ignored extra key' }, CASE_SCORING_POLICY_V1), 1);
});

test('all eight classifications earn independent item credit, with only explicit sanitation approval flagged in V2', () => {
  const scenario = find(v2, 'CASE-08');
  const historical = find(v1, 'CASE-08');
  const part = scenario.parts.find((item) => item.type === 'classification');
  const historicalPart = historical.parts.find((item) => item.id === part.id);
  assert.deepEqual(historical.criticalFlags, []);
  assert.deepEqual(scenario.criticalFlags.filter((flag) => flag.triggerType === 'classificationEquals')
    .map((flag) => ({ partId: flag.partId, itemId: flag.itemId, value: flag.value, domainId: flag.domainId })),
  [{ partId: part.id, itemId: 'item3', value: 'Acceptable variation', domainId: 'D4' }]);
  let oneError = 0, flagged = 0;
  for (let mask = 0; mask < 8; mask++) {
    const selected = Object.fromEntries(part.items.map((item, index) => [item.id, part.categories[(mask >> index) & 1]]));
    const correct = part.items.filter((item) => selected[item.id] === part.correctAnswer[item.id]).length;
    const result = score(scenario, { ...responsesFor(scenario), [part.id]: selected });
    close(result.partResults[0].correctnessScore, correct / 3);
    assert.equal(partScore(historical, historicalPart, selected, CASE_SCORING_POLICY_V1), correct === 3 ? 1 : 0);
    const unsafe = selected.item3 === 'Acceptable variation';
    assert.equal(result.evidencePoints[0].explicitUnsafe, unsafe);
    if (correct === 2) { oneError++; close(result.partResults[0].correctnessScore, 2 / 3); }
    if (unsafe) {
      flagged++;
      const domains = evaluateCriticalDomains(result.evidencePoints, config.criticalDomains);
      assert.equal(domains.find((item) => item.domainId === 'D4').failureType, 'explicit_unsafe_reasoning');
      assert.equal(determineCertificationDecision({ knowledgePercent: 1, appliedCasesPercent: 1, interviewPercent: 1,
        criticalDomainResults: domains, config }).decision, 'not_yet_passed');
    }
    assert.equal(score(scenario, { ...responsesFor(scenario), [part.id]: selected }, CASE_SCORING_POLICY_V1)
      .evidencePoints[0].explicitUnsafe, false);
  }
  assert.equal(oneError, 3);
  assert.equal(flagged, 4);
});

test('classification blanks, overcaution, and Halo-only mistakes never acquire the new sanitation flag', () => {
  const scenario = find(v2, 'CASE-08');
  const part = scenario.parts.find((item) => item.type === 'classification');
  for (const selected of [undefined, null, '', {}, { item3: '' }, { item3: null },
    { ...part.correctAnswer, item1: 'Needs correction before service' },
    { ...part.correctAnswer, item2: 'Acceptable variation' }]) {
    const result = score(scenario, { ...responsesFor(scenario), [part.id]: selected });
    assert.equal(result.evidencePoints[0].explicitUnsafe, false);
  }
  for (const selected of [[], 3, { unknown: 'Acceptable variation' }, { item1: 'unknown category' }]) {
    assert.throws(() => validateCaseScoringInputs(scenario, { [part.id]: selected }, policy), { code: 'INVALID_CASE_SCORING_RESPONSE' });
  }
  const inherited = Object.create(part.correctAnswer);
  assert.equal(partScore(scenario, part, inherited), 0);
});

test('all 48 existing unsafe sanitation selections retain their independent gate despite partial credit', () => {
  const scenario = find(v2, 'CASE-04');
  const part = scenario.parts.find((item) => item.type === 'multi-select');
  let flagged = 0, positive = 0;
  for (let mask = 0; mask < 64; mask++) {
    const selected = part.choices.map((_, index) => index).filter((index) => mask & (1 << index));
    const result = score(scenario, { ...responsesFor(scenario), [part.id]: selected });
    const unsafe = selected.includes(3) || selected.includes(5);
    assert.equal(result.evidencePoints[0].explicitUnsafe, unsafe);
    if (!unsafe) continue;
    flagged++;
    if (result.partResults.find((item) => item.partId === part.id).correctnessScore > 0) positive++;
    const domains = evaluateCriticalDomains(result.evidencePoints, config.criticalDomains);
    assert.equal(domains.find((item) => item.domainId === 'D4').cleared, false);
    assert.equal(determineCertificationDecision({ knowledgePercent: 1, appliedCasesPercent: 1, interviewPercent: 1,
      criticalDomainResults: domains, config }).decision, 'not_yet_passed');
  }
  assert.equal(flagged, 48);
  assert.equal(positive, 10);
});

test('single-choice, sequencing, written judgments, weights, and thresholds stay separate from partial selection credit', () => {
  for (const scenario of v2.caseBank) {
    const responses = responsesFor(scenario);
    for (const part of scenario.parts.filter((item) => item.type === 'single-best-answer' || item.type === 'sequencing')) {
      const wrong = part.type === 'sequencing' ? part.correctAnswer.slice().reverse() : (part.correctAnswer + 1) % part.choices.length;
      assert.equal(partScore(scenario, part, wrong, CASE_SCORING_POLICY_V1), partScore(scenario, part, wrong, CASE_SCORING_POLICY_V2));
    }
    const result = score(scenario, responses);
    for (const part of scenario.parts.filter((item) => item.type === 'structured-short-response')) {
      assert.equal(result.partResults.find((item) => item.partId === part.id).correctnessScore, .625);
    }
  }
  const original = getAssessmentConfig(ASSESSMENT_VERSION_V1);
  assert.deepEqual(config.weights, original.weights);
  assert.deepEqual(config.minimums, original.minimums);
  assert.deepEqual(config.criticalDomains, original.criticalDomains);
});

test('invalid partial-credit definitions and malformed new safety flags fail closed', () => {
  const scenario = structuredClone(find(v2, 'CASE-01'));
  const part = scenario.parts.find((item) => item.type === 'multi-select');
  part.correctAnswer = part.choices.map((_, index) => index);
  assert.throws(() => validateCaseScoringInputs(scenario, {}, policy), { code: 'INVALID_CASE_SCORING_DEFINITION' });
  const classification = structuredClone(find(v2, 'CASE-08'));
  classification.criticalFlags = [{ partId: 'CASE-08-pA', triggerType: 'classificationEquals', itemId: 'unknown', value: 'Acceptable variation', domainId: 'D4' }];
  assert.throws(() => validateCaseScoringInputs(classification, {}, policy), { code: 'INVALID_CASE_SCORING_DEFINITION' });
});
