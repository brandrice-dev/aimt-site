import assert from 'node:assert/strict';
import test from 'node:test';
import { computeReviewedResultCorrection, buildCorrectionPreview, correctionReadinessIssue, normalizeCorrectionReason } from '../functions/_lib/admin/result-correction.mjs';
import { normalizeReview } from '../functions/_lib/admin/educator-review.mjs';
import { correctionFixture, correctionReview, CORRECTION_REQUEST } from './fixtures/result-correction-fixture.mjs';
import { getProductionBanks } from '../functions/_lib/certification/content-bank.mjs';
import { fingerprintCaseEvidence } from '../functions/_lib/certification/case-evaluation-evidence.mjs';
import { scoreCaseSubmission } from '../functions/_lib/certification/scoring.mjs';

test('fixed-policy correction reproduces original arithmetic and preserves every original byte', async () => {
  const attempt = correctionFixture(), before = JSON.stringify(attempt);
  const c = await computeReviewedResultCorrection(attempt);
  assert.equal(JSON.stringify(attempt), before);
  assert.equal(c.policy, 'headspa-v1-partial-credit-review-v1');
  assert.equal(c.originalScores.applied, attempt.applied_cases_score);
  assert.equal(c.correctedScores.knowledge, c.originalScores.knowledge);
  assert.equal(c.correctedScores.interview, c.originalScores.interview);
  assert.ok(c.originalScores.applied < .75 && c.correctedScores.applied > .75);
  assert.deepEqual(c.gates, { overall: true, knowledge: true, appliedCases: true, interview: true, criticalDomains: true });
  assert.deepEqual(c.criticalDomains, attempt.critical_domain_results);
  assert.ok(c.cases.every(row => row.writtenScorePreserved));
  for (const id of ['CASE-02', 'CASE-09']) {
    const row = c.cases.find(row => row.id === id);
    assert.equal(row.correctedScore, row.originalScore);
  }
});

test('partial credit never compensates for failed written or interview component minimums', async () => {
  const written = await computeReviewedResultCorrection(correctionFixture({ writtenScore: .2 }));
  assert.equal(written.gates.appliedCases, false);
  const interview = await computeReviewedResultCorrection(correctionFixture({ interviewPoint: 1 }));
  assert.equal(interview.gates.interview, false);
});

test('new unsafe classification blocks an otherwise useful correction', async () => {
  const c = await computeReviewedResultCorrection(correctionFixture({ unsafeClassification: true }));
  assert.equal(c.gates.criticalDomains, false);
  assert.equal(c.criticalDomains.find(row => row.domainId === 'D4').cleared, false);
});

test('incomplete, duplicated, failed or contradictory safety records fail closed', async () => {
  const mutations = [
    a => { a.critical_domain_results = []; },
    a => { a.critical_domain_results[1] = a.critical_domain_results[0]; },
    a => { a.critical_domain_results[0].cleared = false; },
    a => { a.critical_domain_results[0].evidenceCount = 0; },
    a => { a.critical_domain_results[0].evidenceCount += 1; },
    a => { a.part2_case_state['CASE-08'].evidencePoints = []; },
    a => { a.part2_case_state['CASE-08'].evidencePoints[0].explicitUnsafe = true; },
    a => { a.part3_conversation_state[a.part3_selected_ids[0]].explicitUnsafeDomains = ['D1']; },
    a => { delete a.part3_conversation_state[a.part3_selected_ids[0]].patternTags; },
  ];
  for (const change of mutations) { const a = correctionFixture(); change(a); await assert.rejects(computeReviewedResultCorrection(a), /original result is unchanged/); }
});

test('unsupported identity, missing items, malformed selections and inconsistent scores reject', async () => {
  const mutations = [
    a => { a.bank_version = 'unknown'; }, a => { a.attempt_number = 2; },
    a => { a.result_correction_id = 'already-reviewed'; }, a => { a.certification_decision = 'pass'; },
    a => { a.part1_selected_ids[0] = a.part1_selected_ids[1]; },
    a => { a.knowledge_score = null; }, a => { a.overall_score += .01; },
    a => { a.part2_selected_ids.pop(); }, a => { a.part2_selected_ids[0] = 'UNKNOWN'; },
    a => { a.part2_case_state['CASE-01'].submitted = false; },
    a => { a.part2_case_state['CASE-01'].responses['CASE-01-A'] = [999]; },
    a => { a.part2_case_state['CASE-01'].score = 1; },
    a => { a.part2_case_state['CASE-08'].score = .1; },
    a => { a.part3_conversation_state[a.part3_selected_ids[0]].criterionScores = {}; },
    a => { a.part2_case_state['CASE-01'].responseFingerprint = 'sha256:wrong'; },
    a => { for (const state of Object.values(a.part3_conversation_state)) delete state.transcript; },
    a => { for (const state of Object.values(a.part3_conversation_state)) state.transcript = []; },
    a => { for (const state of Object.values(a.part3_conversation_state)) state.transcript = [{ role: 'assistant', content: 'Only a question.' }]; },
    a => { const state = a.part2_case_state['CASE-09']; for (const key of Object.keys(state.responses)) state.responses[key] = ''; },
  ];
  for (const change of mutations) { const a = correctionFixture(); change(a); await assert.rejects(computeReviewedResultCorrection(a), /original result is unchanged/); }
});

test('preview fingerprint binds complete original record, saved review and exact proposed scores', async () => {
  const a = correctionFixture(), correction = await computeReviewedResultCorrection(a);
  const context = { attempts: [a], request: { id: CORRECTION_REQUEST }, review: { revision: 1, review: correctionReview() } };
  const first = await buildCorrectionPreview(context, correction);
  assert.equal(first.eligible, true); assert.equal(first.gates.length, 5);
  assert.match(first.fingerprint, /^sha256:[0-9a-f]{64}$/);
  assert.equal((await buildCorrectionPreview(context, correction)).fingerprint, first.fingerprint);
  context.review.review.teaching += ' Revised.';
  assert.notEqual((await buildCorrectionPreview(context, correction)).fingerprint, first.fingerprint);
  context.review.review = correctionReview(); a.updated_at = '2026-01-02T00:00:00Z';
  assert.notEqual((await buildCorrectionPreview(context, correction)).fingerprint, first.fingerprint);
  const fail = await computeReviewedResultCorrection(correctionFixture({ writtenScore: .2 }));
  assert.equal((await buildCorrectionPreview(context, fail)).eligible, false);
});

test('private grading hashes and saved part scores must agree with the exact original work', async () => {
  const a = correctionFixture();
  const item = getProductionBanks(a.assessment_version).caseBank.find(row => row.id === 'CASE-09');
  const state = a.part2_case_state[item.id];
  const scored = scoreCaseSubmission(item, state.responses, { cadenceEvaluatedParts: { [item.parts[0].id]: { correctnessScore: .6 } } });
  const evidence = { attempt_id: a.id, case_id: item.id, user_id: a.user_id, course_slug: a.course_slug,
    assessment_version: a.assessment_version, standard_version: a.standard_version, bank_version: a.bank_version,
    case_version: String(item.version), rubric_fingerprint: await fingerprintCaseEvidence(item),
    response_fingerprint: await fingerprintCaseEvidence(state.responses), part_results: scored.partResults };
  state.rubricFingerprint = evidence.rubric_fingerprint; state.responseFingerprint = evidence.response_fingerprint;
  assert.equal((await computeReviewedResultCorrection(a, [evidence])).gates.appliedCases, true);
  await assert.rejects(computeReviewedResultCorrection(a, []), /unavailable/);
  for (const change of [e => { e.user_id = 'wrong'; }, e => { e.response_fingerprint = 'wrong'; },
    e => { e.part_results[0].correctnessScore = .7; }, e => { e.part_results[0].patternTag = 'omitted_safety'; }]) {
    const changed = structuredClone(evidence); change(changed);
    await assert.rejects(computeReviewedResultCorrection(a, [changed]), /original result is unchanged/);
  }
});

test('a genuinely blank zero-scored written response remains valid evidence of no earned credit', async () => {
  const a = correctionFixture({ writtenScore: 0 });
  const banks = getProductionBanks(a.assessment_version);
  for (const id of a.part2_selected_ids) for (const part of banks.caseBank.find(row => row.id === id).parts) {
    if (part.type === 'structured-short-response') a.part2_case_state[id].responses[part.id] = '';
  }
  const c = await computeReviewedResultCorrection(a);
  assert.equal(c.gates.appliedCases, false);
});

test('correction needs a saved completed check-in and its own decision, never attempt-four readiness', () => {
  const review = correctionReview();
  assert.equal(correctionReadinessIssue(review), null);
  assert.equal(normalizeReview(review).decision, 'ready_for_result_correction');
  for (const changes of [{ sessionCompleted: false }, { sessionAt: '2999-01-01' }, { independentDemonstration: '' }, { teaching: '' }, { reviewPlan: '' }, { decision: 'ready_for_attempt4' }]) {
    assert.ok(correctionReadinessIssue({ ...review, ...changes }));
  }
  assert.equal(normalizeCorrectionReason('  Documented scoring correction.  '), 'Documented scoring correction.');
  for (const reason of [null, 5, '', ' ', 'x'.repeat(4001)]) assert.throws(() => normalizeCorrectionReason(reason));
});
