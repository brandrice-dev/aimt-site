// Synthetic HTTP integration: no live learner, credentials or provider calls.
import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestGet, onRequestPost } from '../functions/api/admin/educator-review.js';
import { onRequestGet as studentStatus } from '../functions/api/certification/get-status.js';
import { ensureCertificateIssued } from '../functions/_lib/certification/certificate-issuance.mjs';
import { correctionFixture, correctionReview, CORRECTION_OWNER as OWNER, CORRECTION_STUDENT as STUDENT, CORRECTION_REQUEST as REQUEST } from './fixtures/result-correction-fixture.mjs';

const env = { SUPABASE_URL: 'https://correction.example.test', SUPABASE_SERVICE_ROLE_KEY: 'synthetic-server-only-key' };
const scope = { userId: STUDENT, requestId: REQUEST, courseSlug: 'headspa-mastery' };
const respond = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const reason = 'Reviewed correction of the original deterministic scoring; written judgments preserved.';
const request = (action, extra = {}, token = 'owner') => new Request('https://aimt.example.test/api/admin/educator-review', {
  method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
  body: JSON.stringify({ action, ...scope, expectedRevision: 1, ...extra }),
});
const get = (token = 'owner') => new Request('https://aimt.example.test/api/admin/educator-review?' + new URLSearchParams(scope), { headers: { Authorization: 'Bearer ' + token } });

async function fixture(run, options = {}) {
  const a = correctionFixture(options);
  const s = { attempt: a, extraAttempts: [], role: 'owner', active: true, calls: [], mutations: [], corrections: [],
    review: { request_id: REQUEST, user_id: STUDENT, course_slug: 'headspa-mastery', attempt_id: a.id, revision: 1, review: correctionReview() },
    educator: { id: REQUEST, user_id: STUDENT, course_slug: 'headspa-mastery', attempt_id: a.id, status: 'completed', attempt4_authorized: false },
    evaluations: [], completions: [], entitled: true, complete: true, rpcFailure: null, ...options };
  const old = globalThis.fetch;
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    assert.equal(url.hostname, 'correction.example.test', 'No external service or provider call');
    const method = init.method || 'GET', body = init.body ? JSON.parse(init.body) : null;
    s.calls.push({ path: url.pathname, query: url.searchParams, method, body });
    if (method !== 'GET') s.mutations.push({ path: url.pathname, body });
    if (url.pathname === '/auth/v1/user') return respond({ id: init.headers.Authorization === 'Bearer student' ? STUDENT : OWNER, email: 'synthetic@example.test' });
    const table = url.pathname.slice('/rest/v1/'.length);
    if (table === 'admin_users') return respond(s.role ? [{ user_id: OWNER, role: s.role, active: s.active }] : []);
    if (table === 'certification_attempts') {
      const rows = [...s.extraAttempts, s.attempt];
      return respond(url.searchParams.get('certification_decision') === 'eq.pass' ? rows.filter(row => row.certification_decision === 'pass') : rows);
    }
    if (table === 'certification_educator_requests') return respond(url.searchParams.get('attempt4_authorized') === 'eq.true'
      ? [s.educator, ...(s.otherRequests || [])].filter(row => row.attempt4_authorized === true) : [s.educator]);
    if (table === 'certification_educator_reviews') return respond(s.review ? [s.review] : []);
    if (table === 'certification_result_corrections') return s.storageDown ? respond({ code: '42P01' }, 404) : respond(s.corrections);
    if (table === 'certification_case_evaluations') return respond(s.evaluations);
    if (table === 'certification_educator_references' || table === 'certification_remediation_assignments') return respond([]);
    if (table === 'course_entitlements') return respond(s.entitled ? [{ user_id: STUDENT, course_slug: 'headspa-mastery', revoked: false }] : []);
    if (table === 'course_progress') return respond([{ state: { student: { name: 'Synthetic Student' }, progress: Object.fromEntries(Array.from({ length: 12 }, (_, n) => [n, { complete: s.complete || n !== 11 }])) } }]);
    if (table === 'completions') {
      if (method === 'POST') s.completions.push({ ...body, revoked: false, completed_at: '2026-01-02T00:00:00Z' });
      return respond(s.completions);
    }
    if (table === 'rpc/admin_approve_reviewed_result') {
      if (s.rpcFailure) return respond(s.rpcFailure, 409);
      if (s.corrections.length) return respond({ correctionId: s.corrections[0].id, approved: true, alreadyApproved: true, revision: 2 });
      const saved = { id: '66666666-6666-4666-8666-666666666666', request_id: REQUEST, attempt_id: a.id,
        user_id: STUDENT, course_slug: 'headspa-mastery', policy: body.p_correction.policy,
        original_attempt: structuredClone(body.p_expected_attempt), corrected_result: structuredClone(body.p_correction),
        review_revision: body.p_expected_revision, preview_fingerprint: body.p_preview_fingerprint, reason: body.p_reason,
        approved_by: body.p_actor_user_id, approved_at: '2026-01-02T00:00:00.000Z' };
      s.corrections.push(saved);
      Object.assign(s.attempt, { applied_cases_score: saved.corrected_result.correctedScores.applied,
        overall_score: saved.corrected_result.correctedScores.overall, certification_decision: 'pass', decision_at: saved.approved_at,
        result_correction_id: saved.id, result_correction_policy: saved.policy, result_corrected_at: saved.approved_at });
      s.review.revision++;
      return respond({ correctionId: saved.id, approved: true, alreadyApproved: false, revision: 2 });
    }
    throw new Error('Unexpected local fixture request: ' + method + ' ' + table);
  };
  try { await run(s); } finally { globalThis.fetch = old; }
}
async function preview() {
  const r = await onRequestPost({ env, request: request('preview_result_correction') });
  assert.equal(r.status, 200, await r.clone().text());
  return (await r.json()).preview;
}
const approve = (fingerprint, extra = {}) => onRequestPost({ env, request: request('approve_reviewed_result', { previewFingerprint: fingerprint, reason, confirm: true, ...extra }) });

test('owner previews complete fixed-policy results without writes, then explicitly approves once', async () => fixture(async s => {
  const source = structuredClone(s.attempt), p = await preview();
  assert.equal(p.eligible, true); assert.equal(p.gates.length, 5);
  assert.deepEqual(s.mutations, []);
  const r = await approve(p.fingerprint);
  assert.equal(r.status, 200); assert.equal(r.headers.get('cache-control'), 'private, no-store');
  const result = await r.json(); assert.equal(result.approved, true);
  assert.equal(result.certificateIssued, false); assert.equal(result.notificationSent, false);
  assert.equal(s.mutations.length, 1);
  assert.deepEqual(s.corrections[0].original_attempt, source);
  assert.deepEqual(s.attempt.part2_case_state, source.part2_case_state);
  const rpc = s.mutations[0].body;
  assert.equal(rpc.p_actor_user_id, OWNER); assert.equal(rpc.p_expected_revision, 1);
  assert.equal(s.attempt.certification_decision, 'pass');
  assert.equal(s.educator.attempt4_authorized, false); assert.equal(s.completions.length, 0);
  const detail = await (await onRequestGet({ env, request: get() })).json();
  assert.equal(detail.canEdit, false); assert.equal(detail.canAuthorize, false); assert.equal(detail.canPreviewCorrection, false);
  assert.equal(detail.resultCorrection.reason, reason);
  assert.equal(detail.attempts[0].scores.applied, p.correctedScores.applied);
  assert.equal(detail.attempts[0].cases[0].score, source.part2_case_state[source.part2_selected_ids[0]].score);
}));

test('student, support and inactive roles cannot preview or approve or read source evidence', async () => {
  for (const role of [null, 'support']) await fixture(async s => {
    const r = await onRequestPost({ env, request: request('preview_result_correction') });
    assert.equal(r.status, 403); assert.ok(!s.calls.some(call => call.path.includes('certification_')));
  }, { role });
  await fixture(async s => {
    assert.equal((await onRequestPost({ env, request: request('preview_result_correction') })).status, 403);
    assert.deepEqual(s.mutations, []);
  }, { active: false });
});

test('client-supplied scores, missing confirmation and missing reasons never reach SQL', async () => fixture(async s => {
  const p = await preview();
  for (const extra of [{ correctedScores: { applied: 1 } }, { policy: 'free-pass' }, { confirm: false }, { reason: '' }, { previewFingerprint: 'unbound' }]) {
    assert.equal((await approve(p.fingerprint, extra)).status, 400);
  }
  assert.deepEqual(s.mutations, []);
}));

test('missing saved session, changed revision, authorization and later attempt block correction', async () => {
  for (const mutate of [
    s => { s.review = null; }, s => { s.review.review.sessionCompleted = false; },
    s => { s.review.review.decision = 'ready_for_attempt4'; }, s => { s.review.review.independentDemonstration = ''; },
    s => { s.review.revision = 2; }, s => { s.educator.attempt4_authorized = true; },
    s => { s.otherRequests = [{ ...s.educator, id: OWNER, attempt4_authorized: true }]; },
    s => { s.extraAttempts = [{ ...s.attempt, id: OWNER, attempt_number: 4 }]; },
  ]) await fixture(async s => {
    mutate(s);
    assert.equal((await onRequestPost({ env, request: request('preview_result_correction') })).status, 409);
    assert.deepEqual(s.mutations, []);
  });
});

test('source or saved-note changes invalidate preview; database concurrency conflicts are not success', async () => {
  for (const mutate of [s => { s.attempt.updated_at = '2026-02-01T00:00:00Z'; }, s => { s.review.review.teaching += ' Changed.'; }]) {
    await fixture(async s => { const p = await preview(); mutate(s); assert.equal((await approve(p.fingerprint)).status, 409); assert.deepEqual(s.mutations, []); });
  }
  await fixture(async s => {
    const p = await preview(); s.rpcFailure = { code: 'PT409', message: 'Saved revision changed under lock.' };
    const r = await approve(p.fingerprint); assert.equal(r.status, 409); assert.equal((await r.json()).ok, undefined);
    assert.equal(s.attempt.certification_decision, 'not_yet_passed'); assert.equal(s.corrections.length, 0);
  });
});

test('failed component or new unsafe gate remains visible but cannot be approved', async () => {
  for (const options of [{ writtenScore: .2 }, { unsafeClassification: true }]) await fixture(async s => {
    const p = await preview(); assert.equal(p.eligible, false); assert.ok(p.gates.some(gate => !gate.passed));
    assert.equal((await approve(p.fingerprint)).status, 409); assert.deepEqual(s.mutations, []);
  }, options);
});

test('a committed response retry is idempotent, while changed reason or revision is rejected', async () => fixture(async s => {
  const p = await preview(); assert.equal((await approve(p.fingerprint)).status, 200);
  const retry = await approve(p.fingerprint); assert.equal(retry.status, 200); assert.equal((await retry.json()).alreadyApproved, true);
  assert.equal(s.corrections.length, 1);
  assert.equal((await approve(p.fingerprint, { reason: 'Different reason.' })).status, 409);
  assert.equal((await approve(p.fingerprint, { expectedRevision: 2 })).status, 409);
}));

test('missing correction storage and inconsistent provenance fail closed', async () => {
  await fixture(async s => { assert.equal((await onRequestGet({ env, request: get() })).status, 503); assert.deepEqual(s.mutations, []); }, { storageDown: true });
  await fixture(async s => { s.attempt.result_correction_id = OWNER; assert.equal((await onRequestGet({ env, request: get() })).status, 503); });
});

test('approved canonical pass reaches student status and normal issuance without private evidence', async () => fixture(async s => {
  const p = await preview(); await approve(p.fingerprint);
  s.calls = [];
  const r = await studentStatus({ env, request: new Request('https://aimt.example.test/api/certification/get-status', { headers: { Authorization: 'Bearer student' } }) });
  assert.equal(r.status, 200); const status = await r.json();
  assert.equal(status.state, 'C'); assert.equal(status.ladder.alreadyCertified, true);
  assert.equal(status.performanceReview.componentScores.appliedCases, p.correctedScores.applied);
  assert.equal(status.performanceReview.resultReview.policy, p.policy);
  assert.doesNotMatch(JSON.stringify(status), /Synthetic independent|Reviewed correction of|original_attempt|corrected_result|review_snapshot|criterionScores|responses/);
  assert.ok(!s.calls.some(call => call.path.includes('result_corrections') || call.path.includes('educator_reviews')));
  const user = { id: STUDENT, email: 'student@example.test', user_metadata: { full_name: 'Synthetic Student' } };
  s.entitled = false; assert.equal((await ensureCertificateIssued(env, user)).status, 'not_entitled');
  s.entitled = true; s.complete = false; assert.equal((await ensureCertificateIssued(env, user)).status, 'incomplete');
  s.complete = true; s.completions = [{ revoked: true }]; assert.equal((await ensureCertificateIssued(env, user)).status, 'revoked');
  s.completions = []; const issued = await ensureCertificateIssued(env, user); assert.equal(issued.status, 'issued');
  const retry = await ensureCertificateIssued(env, user); assert.equal(retry.status, 'already_issued');
  assert.equal(retry.credential.credential_id, issued.credential.credential_id); assert.equal(s.completions.length, 1);
}));
