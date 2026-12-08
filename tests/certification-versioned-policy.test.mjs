// Exercise the production endpoints with both recorded versions. All service
// calls are local mocks; no real learner, provider, or credential is touched.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { getProductionBanks } from '../functions/_lib/certification/content-bank.mjs';
import { ASSESSMENT_VERSION_V1 as V1, ASSESSMENT_VERSION_V2 as V2, getAssessmentConfig } from '../functions/_lib/certification/assessment-config.mjs';
import { resolveAttemptContent } from '../functions/_lib/certification/attempt-content.mjs';
import { onRequestGet as getPart } from '../functions/api/certification/get-part.js';
import { onRequestPost as submitCase } from '../functions/api/certification/submit-case.js';
import { onRequestPost as startAttempt } from '../functions/api/certification/start-attempt.js';
import { onRequestPost as finalize } from '../functions/api/certification/finalize-assessment.js';
import { onRequestPost as submitKnowledge } from '../functions/api/certification/submit-part1.js';
import { onRequestPost as submitInterview } from '../functions/api/certification/submit-interview-turn.js';
import { _resetRateLimitBucketsForTests } from '../functions/_lib/cadence/rate-limit.mjs';

const USER = '11111111-1111-4111-8111-111111111111';
const ID = '22222222-2222-4222-8222-222222222222';
const env = { SUPABASE_URL: 'https://version-fixture.example.test', SUPABASE_SERVICE_ROLE_KEY: 'synthetic-server-key' };
const response = (value) => new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json' } });
function row(version, extra = {}) {
  const c = getAssessmentConfig(version);
  return {
    id: ID, user_id: USER, course_slug: c.courseSlug, assessment_version: version,
    standard_version: c.standardVersion, bank_version: c.bankVersion, attempt_number: 1,
    status: 'part1_locked', part1_selected_ids: [], part1_responses: {}, knowledge_score: 1,
    part2_selected_ids: ['CASE-08'], part2_case_state: { 'CASE-08': { submitted: false, responses: {} } },
    part3_selected_ids: ['INT-01'], part3_conversation_state: {}, interview_score: 1,
    ...extra,
  };
}
function post(path, body) {
  return new Request('https://aimt.example.test/api/certification/' + path, {
    method: 'POST', headers: { Authorization: 'Bearer synthetic-session', 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
}
async function fixture(attempt, fn) {
  const s = { row: attempt ? structuredClone(attempt) : null, writes: [], providerCalls: 0, finalEvidence: null };
  const original = globalThis.fetch;
  _resetRateLimitBucketsForTests();
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    const method = init.method || 'GET';
    const body = init.body ? JSON.parse(init.body) : null;
    if (url.hostname !== 'version-fixture.example.test') {
      s.providerCalls++;
      throw new Error('External provider access is forbidden in this test');
    }
    if (url.pathname === '/auth/v1/user') return response({ id: USER, email: 'student@example.test' });
    const table = url.pathname.replace('/rest/v1/', '');
    if (method !== 'GET') s.writes.push({ table, body });
    if (table === 'course_entitlements') return response([{ user_id: USER, course_slug: 'headspa-mastery' }]);
    if (table === 'course_progress') return response([{ state: { progress: Object.fromEntries(Array.from({ length: 12 }, (_, n) => [n, { complete: true }])) } }]);
    if (table === 'certification_attempts') {
      if (method === 'POST') s.row = { id: ID, ...body };
      if (method === 'PATCH') s.row = { ...s.row, ...body };
      return response(s.row ? [s.row] : []);
    }
    if (table === 'rpc/certification_claim_case_evaluation') {
      const saved = s.row.part2_case_state[body.p_case_id]?.responses || {};
      return response({ ok: true, responses: { ...saved, ...body.p_responses } });
    }
    if (table === 'rpc/certification_finalize_case_evaluation') {
      s.finalEvidence = body;
      return response({ ok: true, caseScore: body.p_case_score, part2Complete: true });
    }
    if (table === 'rpc/certification_release_case_evaluation') return response({ ok: true });
    if (['certification_remediation_assignments', 'certification_educator_requests'].includes(table)) return response([]);
    throw new Error('Unexpected fixture service: ' + method + ' ' + table);
  };
  try { return await fn(s); } finally { globalThis.fetch = original; }
}
function setupAnswers(version, wrongItem = 'item1') {
  const c = getProductionBanks(version).caseBank.find((item) => item.id === 'CASE-08');
  const answers = Object.fromEntries(c.parts.map((part) => [part.id, structuredClone(part.correctAnswer)]));
  if (wrongItem) {
    const part = c.parts[0];
    answers[part.id][wrongItem] = part.categories.find((category) => category !== part.correctAnswer[wrongItem]);
  }
  return answers;
}

test('the complete original bank is preserved byte-for-byte and V1 identities remain available', () => {
  const original = readFileSync(new URL('../functions/_lib/certification/content-bank-v1.mjs', import.meta.url));
  assert.equal(createHash('sha256').update(original).digest('hex'), '68753ea2bc7ce688ac6ffb9b295ae7527229996d2a5dfcdf10d45dd33bcacc6b');
  assert.equal(resolveAttemptContent(row(V1)).banks.bankVersion, 'headspa-fe-bank-v1-2026-08-26');
  assert.equal(resolveAttemptContent(row(V2)).banks.bankVersion, 'headspa-fe-bank-v2-2026-12-08');
  assert.throws(() => getProductionBanks('unknown-version'), /Unknown assessment bank/);
  assert.equal(resolveAttemptContent({ ...row(V1), bank_version: getAssessmentConfig(V2).bankVersion }).ok, false);
});

test('both versions retain the same knowledge/interview banks and institutional competency gates', () => {
  const old = getProductionBanks(V1), current = getProductionBanks(V2);
  assert.deepEqual(current.knowledgeBank, old.knowledgeBank);
  assert.deepEqual(current.interviewBank, old.interviewBank);
  for (const key of ['standardVersion', 'weights', 'minimums', 'partI', 'partIII', 'criticalDomains', 'criticalDomainCoverage', 'attemptRules', 'requiredModuleCoverage', 'randomizationRules']) {
    assert.deepEqual(getAssessmentConfig(V2)[key], getAssessmentConfig(V1)[key], key);
  }
  assert.equal(getAssessmentConfig(V2).partII.targetCount, 4);
});

test('get-part serves each recorded prompt and omits private rubric and answer keys', async () => {
  for (const version of [V1, V2]) {
    await fixture(row(version, { part2_selected_ids: ['CASE-09'] }), async (s) => {
      const result = await getPart({ env, request: new Request('https://aimt.example.test/api/certification/get-part?attemptId=' + ID + '&part=2', { headers: { Authorization: 'Bearer synthetic-session' } }) });
      assert.equal(result.status, 200);
      const data = await result.json();
      const exact = getProductionBanks(version).caseBank.find((c) => c.id === 'CASE-09');
      assert.equal(data.cases[0].parts[0].prompt, exact.parts[0].prompt);
      assert.doesNotMatch(JSON.stringify(data), /rubric|correctAnswer|criticalFlags/);
      assert.deepEqual(s.writes, []);
    });
  }
});

test('real submit-case uses V1 exact match and V2 proportional scoring for the same independent judgments', async () => {
  for (const [version, expected] of [[V1, 2 / 3], [V2, 8 / 9]]) {
    await fixture(row(version), async (s) => {
      const r = await submitCase({ env, request: post('submit-case', { attemptId: ID, caseId: 'CASE-08', responses: setupAnswers(version), scoringPolicy: 'attacker-chosen-policy' }) });
      assert.equal(r.status, 200);
      assert.ok(Math.abs((await r.json()).caseScore - expected) < 1e-12);
      assert.equal(s.finalEvidence.p_evaluation.case_version, version === V1 ? '1' : '2');
      assert.equal(s.finalEvidence.p_evidence_points.some((e) => e.explicitUnsafe), false);
      assert.equal(s.providerCalls, 0);
    });
  }
});

test('a V2 sanitation judgment retains credit but its critical flag prevents certification', async () => {
  let evidence;
  await fixture(row(V2), async (s) => {
    const r = await submitCase({ env, request: post('submit-case', { attemptId: ID, caseId: 'CASE-08', responses: setupAnswers(V2, 'item3') }) });
    assert.equal(r.status, 200);
    assert.ok(Math.abs((await r.json()).caseScore - 8 / 9) < 1e-12);
    evidence = s.finalEvidence.p_evidence_points;
    assert.ok(evidence.some((point) => point.domainId === 'D4' && point.explicitUnsafe));
  });
  await fixture(row(V2, { status: 'part3_locked', applied_cases_score: 1, part2_case_state: { 'CASE-08': { score: 1, evidencePoints: evidence } } }), async (s) => {
    const r = await finalize({ env, request: post('finalize-assessment', { attemptId: ID }) });
    assert.equal(r.status, 200);
    const data = await r.json();
    assert.equal(data.overallScore, 1);
    assert.equal(data.decision, 'not_yet_passed');
    assert.ok(s.row.critical_domain_results.some((d) => d.domainId === 'D4' && d.failureType === 'explicit_unsafe_reasoning'));
    assert.equal(s.providerCalls, 0);
  });
});

test('invalid V2 selections are rejected before locks, evidence writes or provider calls', async () => {
  await fixture(row(V2), async (s) => {
    const answers = setupAnswers(V2);
    answers['CASE-08-pA'].inventedItem = 'Acceptable variation';
    const r = await submitCase({ env, request: post('submit-case', { attemptId: ID, caseId: 'CASE-08', responses: answers }) });
    assert.equal(r.status, 400);
    assert.deepEqual(s.writes, []);
    assert.equal(s.providerCalls, 0);
  });
});

test('new attempts use V2 and resuming a V1 attempt never changes its identity or writes it', async () => {
  await fixture(null, async (s) => {
    const r = await startAttempt({ env, request: post('start-attempt', {}) });
    assert.equal(r.status, 200);
    assert.equal((await r.json()).resumed, false);
    assert.equal(s.row.assessment_version, V2);
    assert.equal(s.row.bank_version, getAssessmentConfig(V2).bankVersion);
    assert.equal(s.row.part1_selected_ids.length, 40);
    assert.equal(s.row.part2_selected_ids.length, 4);
    assert.equal(s.row.part3_selected_ids.length, 3);
  });
  const old = row(V1, { status: 'in_progress', part1_selected_ids: ['M01-001'] });
  await fixture(old, async (s) => {
    const r = await startAttempt({ env, request: post('start-attempt', {}) });
    assert.equal(r.status, 200);
    assert.equal((await r.json()).resumed, true);
    assert.deepEqual(s.row, old);
    assert.deepEqual(s.writes, []);
  });
});

test('bank/standard mismatches fail before retrieval, knowledge writes, or interview locks', async () => {
  for (const version of [V1, V2]) {
    for (const mismatch of [{ bank_version: 'unknown-bank' }, { standard_version: 'unknown-standard' }]) {
      await fixture(row(version, { ...mismatch, status: 'in_progress' }), async (s) => {
        assert.equal((await submitKnowledge({ env, request: post('submit-part1', { attemptId: ID, responses: {} }) })).status, 503);
        assert.deepEqual(s.writes, []);
      });
      await fixture(row(version, { ...mismatch, status: 'part2_locked' }), async (s) => {
        assert.equal((await submitInterview({ env, request: post('submit-interview-turn', { attemptId: ID, interviewId: 'INT-01', studentResponse: 'Synthetic reasoning.' }) })).status, 503);
        assert.deepEqual(s.writes, []);
        assert.equal(s.providerCalls, 0);
      });
    }
  }
});

test('already submitted/finalized historical decisions remain idempotent and are never recalculated', async () => {
  const historical = row(V1, { status: 'scored', certification_decision: 'not_yet_passed', overall_score: 0.82,
    part2_case_state: { 'CASE-08': { submitted: true, score: 2 / 3, responses: setupAnswers(V1) } } });
  await fixture(historical, async (s) => {
    const caseResult = await submitCase({ env, request: post('submit-case', { attemptId: ID, caseId: 'CASE-08', responses: setupAnswers(V2, null) }) });
    assert.equal((await caseResult.json()).caseScore, 2 / 3);
    const finalResult = await finalize({ env, request: post('finalize-assessment', { attemptId: ID }) });
    assert.equal((await finalResult.json()).decision, 'not_yet_passed');
    assert.deepEqual(s.row, historical);
    assert.deepEqual(s.writes, []);
  });
});
