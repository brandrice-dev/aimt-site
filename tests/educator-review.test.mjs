import assert from 'node:assert/strict';
import test from 'node:test';
import { onRequestGet, onRequestPost } from '../functions/api/admin/educator-review.js';
import { getProductionBanks } from '../functions/_lib/certification/content-bank.mjs';
import { getCurrentAssessmentConfig, getAssessmentConfig, ASSESSMENT_VERSION_V1 } from '../functions/_lib/certification/assessment-config.mjs';
import { matchesReviewBank, normalizeReferenceImport, normalizeReview, projectEducatorAttempt } from '../functions/_lib/admin/educator-review.mjs';
import { fingerprintCaseEvidence } from '../functions/_lib/certification/case-evaluation-evidence.mjs';

const OWNER = '11111111-1111-4111-8111-111111111111';
const STUDENT = '22222222-2222-4222-8222-222222222222';
const OTHER = '33333333-3333-4333-8333-333333333333';
const ATTEMPT = '44444444-4444-4444-8444-444444444443';
const REQUEST = '55555555-5555-4555-8555-555555555553';
const config = getCurrentAssessmentConfig();
const banks = getProductionBanks();
const env = { SUPABASE_URL: 'https://educator.example.test', SUPABASE_SERVICE_ROLE_KEY: 'test-server-only-key' };
const scope = { userId: STUDENT, requestId: REQUEST, courseSlug: config.courseSlug };
const notes = (extra = {}) => ({ sessionCompleted: true, sessionAt: '2026-01-01T12:00:00Z', independentDemonstration: 'Synthetic demonstration.', gaps: '', teaching: 'Synthetic teaching.', reviewPlan: 'Synthetic review complete.', decision: 'ready_for_attempt4', ...extra });

function state(extra = {}) {
  return {
    role: 'owner', active: true, calls: [], rpcBody: null, rpcResult: null,
    attempts: [{ id: ATTEMPT, user_id: STUDENT, course_slug: config.courseSlug, assessment_version: config.assessmentVersion, standard_version: config.standardVersion, bank_version: config.bankVersion, attempt_number: 3, status: 'scored', certification_decision: 'not_yet_passed', part1_selected_ids: [], part1_responses: {}, part2_selected_ids: [], part2_case_state: {}, part3_selected_ids: [], part3_conversation_state: {} }],
    request: { id: REQUEST, user_id: STUDENT, course_slug: config.courseSlug, attempt_id: ATTEMPT, status: 'requested', attempt4_authorized: false },
    review: null, references: [], evaluations: [], ...extra,
  };
}
function response(body, status = 200) { return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }); }
function mockFetch(s) {
  return async (input, options = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url);
    const method = options.method || 'GET';
    s.calls.push({ path: url.pathname, query: new URLSearchParams(url.search), method, body: options.body });
    if (url.pathname === '/auth/v1/user') {
      return options.headers?.Authorization === 'Bearer valid-admin' ? response({ id: OWNER, email: 'owner@example.test' }) : response({ error: 'Invalid session' }, 401);
    }
    if (url.pathname === '/rest/v1/admin_users') return response(s.role ? [{ user_id: OWNER, role: s.role, active: s.active }] : []);
    if (url.pathname === '/rest/v1/certification_educator_requests') {
      if (url.searchParams.get('attempt4_authorized') === 'eq.true') return response(s.request?.attempt4_authorized ? [s.request] : []);
      const match = s.request && url.searchParams.get('id') === 'eq.' + s.request.id && url.searchParams.get('user_id') === 'eq.' + s.request.user_id && url.searchParams.get('course_slug') === 'eq.' + s.request.course_slug;
      return response(match ? [s.request] : []);
    }
    if (url.pathname === '/rest/v1/certification_attempts') return response(s.attempts);
    if (url.pathname === '/rest/v1/certification_educator_reviews') return s.storageDown ? response({ code: '42P01' }, 404) : response(s.review ? [s.review] : []);
    if (url.pathname === '/rest/v1/certification_result_corrections') return response([]);
    if (url.pathname === '/rest/v1/certification_educator_references') return response(s.references);
    if (url.pathname === '/rest/v1/certification_case_evaluations') return response(s.evaluations);
    if (url.pathname.startsWith('/rest/v1/rpc/admin_')) {
      s.rpcBody = JSON.parse(options.body);
      return s.rpcResult ? response(s.rpcResult.body, s.rpcResult.status) : response(url.pathname.endsWith('import_educator_references') ? { inserted: 1, unchanged: 0 } : { revision: (s.review?.revision || 0) + 1, authorized: s.rpcBody.p_action === 'authorize_attempt4' });
    }
    throw new Error('Unexpected network request: ' + method + ' ' + url);
  };
}
async function withState(s, callback) {
  const original = globalThis.fetch; globalThis.fetch = mockFetch(s);
  try { return await callback(); } finally { globalThis.fetch = original; }
}
function getRequest(query = scope, token = 'valid-admin') {
  return new Request('https://aimt.example.test/api/admin/educator-review?' + new URLSearchParams(query), { headers: token ? { Authorization: 'Bearer ' + token } : {} });
}
function postRequest(body, token = 'valid-admin') {
  return new Request('https://aimt.example.test/api/admin/educator-review', { method: 'POST', headers: { ...(token ? { Authorization: 'Bearer ' + token } : {}), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
}

test('unauthenticated, student, inactive and support callers cannot load private evidence', async () => {
  for (const [extra, token, status] of [[{}, '', 401], [{ role: null }, 'valid-admin', 403], [{ role: 'support' }, 'valid-admin', 403], [{ active: false }, 'valid-admin', 403]]) {
    const s = state(extra);
    await withState(s, async () => {
      const result = await onRequestGet({ request: getRequest(scope, token), env });
      assert.equal(result.status, status); assert.equal(result.headers.get('cache-control'), 'private, no-store');
      assert.ok(!s.calls.some(call => /certification_/.test(call.path)));
    });
  }
});

test('private GET is explicitly student/request/course scoped and never reads general course progress', async () => {
  const s = state();
  await withState(s, async () => {
    const result = await onRequestGet({ request: getRequest(), env });
    assert.equal(result.status, 200); const data = await result.json();
    assert.equal(data.request.id, REQUEST); assert.equal(data.attempts.length, 1);
    assert.equal(data.canAuthorize, false); assert.equal(data.canEdit, true);
    assert.ok(!JSON.stringify(data).includes(env.SUPABASE_SERVICE_ROLE_KEY));
    for (const call of s.calls.filter(call => /certification_(attempts|case_evaluations|educator_reviews)$/.test(call.path))) {
      assert.equal(call.query.get('user_id'), 'eq.' + STUDENT); assert.equal(call.query.get('course_slug'), 'eq.' + config.courseSlug);
    }
    assert.ok(!s.calls.some(call => /course_progress|cadence_messages|auth\/v1\/admin/.test(call.path)));
  });
});

test('historical V1 review, reference import and readiness still work after the V2 switch', async () => {
  const legacy = getAssessmentConfig(ASSESSMENT_VERSION_V1);
  const oldBank = getProductionBanks(ASSESSMENT_VERSION_V1);
  const partId = oldBank.caseBank.find((item) => item.id === 'CASE-09').parts[0].id;
  const s = state({ review: { revision: 1, review: notes() } });
  Object.assign(s.attempts[0], { assessment_version: legacy.assessmentVersion, bank_version: legacy.bankVersion,
    part2_selected_ids: ['CASE-09'], part2_case_state: { 'CASE-09': { submitted: true, score: 0.7, responses: { [partId]: 'Synthetic historical response.' } } } });
  const entry = { course_slug: legacy.courseSlug, assessment_version: legacy.assessmentVersion, standard_version: legacy.standardVersion,
    bank_version: legacy.bankVersion, item_id: 'CASE-09', part_id: partId, example_answer: 'Synthetic historical educator reference.',
    reference_version: 'synthetic-v1', source_ref: 'synthetic-review', reviewed_at: '2026-01-01T12:00:00Z' };
  s.references = [entry];
  await withState(s, async () => {
    const result = await onRequestGet({ request: getRequest(), env });
    assert.equal(result.status, 200);
    const data = await result.json();
    assert.equal(data.canEdit, true);
    assert.equal(data.canAuthorize, true);
    assert.equal(data.attempts[0].bankSupported, true);
    assert.equal(data.attempts[0].cases[0].parts[0].rubric.criteria.length, 5);
    assert.equal(data.attempts[0].cases[0].parts[0].prompt, oldBank.caseBank.find((item) => item.id === 'CASE-09').parts[0].prompt);
    assert.equal(data.attempts[0].cases[0].parts[0].reference.exampleAnswer, entry.example_answer);
    const imported = await onRequestPost({ request: postRequest({ action: 'import_references', confirm: true, entries: [entry] }), env });
    assert.equal(imported.status, 200);
    assert.equal(s.rpcBody.p_entries[0].assessment_version, legacy.assessmentVersion);
    const authorized = await onRequestPost({ request: postRequest({ ...scope, action: 'authorize_attempt4', confirm: true, expectedRevision: 1 }), env });
    assert.equal(authorized.status, 200);
    assert.equal(s.rpcBody.p_action, 'authorize_attempt4');
  });
});

test('mixed historical/current attempts show their own rubrics without substituting references', async () => {
  const legacy = getAssessmentConfig(ASSESSMENT_VERSION_V1);
  const s = state();
  const current = { ...s.attempts[0], part2_selected_ids: ['CASE-09'], part2_case_state: {} };
  s.attempts = [current, { ...current, id: OTHER, attempt_number: 2, assessment_version: legacy.assessmentVersion, bank_version: legacy.bankVersion }];
  await withState(s, async () => {
    const result = await onRequestGet({ request: getRequest(), env });
    const data = await result.json();
    assert.equal(result.status, 200);
    assert.equal(data.attempts[0].cases[0].parts[0].rubric.criteria.length, 4);
    assert.equal(data.attempts[1].cases[0].parts[0].rubric.criteria.length, 5);
    assert.ok(data.attempts.every((attempt) => attempt.bankSupported));
    assert.ok(s.calls.every((call) => call.method === 'GET'));
  });
});

test('request belonging to another student and missing storage fail closed', async () => {
  const s = state();
  await withState(s, async () => {
    assert.equal((await onRequestGet({ request: getRequest({ ...scope, userId: OTHER }), env })).status, 404);
    assert.ok(!s.calls.some(call => call.path.endsWith('/certification_attempts')));
  });
  await withState(state({ storageDown: true }), async () => {
    const result = await onRequestGet({ request: getRequest(), env }); assert.equal(result.status, 503);
    assert.ok(!(await result.text()).includes('Synthetic demonstration'));
  });
});

test('ready notes save remains separate from explicit retake authorization', async () => {
  const s = state();
  await withState(s, async () => {
    const result = await onRequestPost({ request: postRequest({ action: 'save_review', ...scope, expectedRevision: 0, review: notes(), actor_user_id: OTHER }), env });
    assert.equal(result.status, 200); assert.equal((await result.json()).authorized, false);
    assert.equal(s.rpcBody.p_action, 'save_review'); assert.equal(s.rpcBody.p_actor_user_id, OWNER);
    assert.equal(s.rpcBody.p_actor_email, 'owner@example.test'); assert.equal(s.rpcBody.p_review.decision, 'ready_for_attempt4');
    assert.ok(!('attempt4_authorized' in s.rpcBody));
    assert.ok(!s.calls.some(call => call.method !== 'GET' && !call.path.startsWith('/rest/v1/rpc/admin_')));
  });
});

test('authorization requires confirmation, saved readiness, and unchanged revision', async () => {
  for (const [extra, body, status] of [
    [{}, { expectedRevision: 1 }, 400],
    [{ review: { revision: 1, review: normalizeReview(notes({ decision: 'further_review' })) } }, { expectedRevision: 1, confirm: true }, 409],
    [{ review: { revision: 2, review: normalizeReview(notes()) } }, { expectedRevision: 1, confirm: true }, 409],
  ]) {
    const s = state(extra);
    await withState(s, async () => {
      assert.equal((await onRequestPost({ request: postRequest({ action: 'authorize_attempt4', ...scope, ...body }), env })).status, status);
      assert.equal(s.rpcBody, null);
    });
  }
  const s = state({ review: { revision: 1, review: normalizeReview(notes()) } });
  await withState(s, async () => {
    const result = await onRequestPost({ request: postRequest({ action: 'authorize_attempt4', ...scope, expectedRevision: 1, confirm: true }), env });
    assert.equal(result.status, 200); assert.equal(s.rpcBody.p_action, 'authorize_attempt4'); assert.equal(s.rpcBody.p_review, null);
    assert.equal((await result.json()).notificationSent, false);
  });
});

test('later attempts, unknown versions and concurrent SQL conflicts cannot authorize', async () => {
  for (const mutate of [
    s => { s.attempts[0].attempt_number = 4; },
    s => { s.attempts[0].bank_version = 'historical-unavailable-bank'; },
    s => { s.request.attempt4_authorized = true; },
  ]) {
    const s = state({ review: { revision: 1, review: normalizeReview(notes()) } }); mutate(s);
    await withState(s, async () => {
      assert.equal((await onRequestPost({ request: postRequest({ action: 'authorize_attempt4', ...scope, expectedRevision: 1, confirm: true }), env })).status, 409);
      assert.equal(s.rpcBody, null);
    });
  }
  const s = state({ review: { revision: 1, review: normalizeReview(notes()) }, rpcResult: { status: 409, body: { code: 'PT409', message: 'Review revision changed; reload before saving.' } } });
  await withState(s, async () => {
    const result = await onRequestPost({ request: postRequest({ action: 'authorize_attempt4', ...scope, expectedRevision: 1, confirm: true }), env });
    assert.equal(result.status, 409); assert.ok(!(await result.json()).ok);
  });
});

test('failed atomic audit/write never reports confirmed success', async () => {
  const s = state({ rpcResult: { status: 500, body: { message: 'Internal audit failure.' } } });
  await withState(s, async () => {
    const result = await onRequestPost({ request: postRequest({ action: 'save_review', ...scope, expectedRevision: 0, review: notes() }), env });
    assert.equal(result.status, 503); assert.ok(!(await result.json()).ok);
  });
});

test('reference import is confirmed, bounded, version/item validated, and server attributes the reviewer', async () => {
  const caseItem = banks.caseBank.find(item => item.status === 'approved' && item.parts.some(part => part.type === 'structured-short-response'));
  const part = caseItem.parts.find(item => item.type === 'structured-short-response');
  const entry = { course_slug: config.courseSlug, assessment_version: config.assessmentVersion, standard_version: config.standardVersion, bank_version: config.bankVersion, item_id: caseItem.id, part_id: part.id, reference_version: 'synthetic-v1', source_ref: 'test/synthetic', example_answer: 'Synthetic example for request plumbing only.', reviewed_by: OTHER };
  for (const body of [
    { action: 'import_references', entries: [entry] },
    { action: 'import_references', confirm: true, entries: Array.from({ length: 21 }, () => entry) },
    { action: 'import_references', confirm: true, entries: [{ ...entry, bank_version: 'unavailable' }] },
    { action: 'import_references', confirm: true, entries: [{ ...entry, part_id: 'not-an-approved-part' }] },
  ]) {
    const s = state(); await withState(s, async () => { assert.equal((await onRequestPost({ request: postRequest(body), env })).status, 400); assert.equal(s.rpcBody, null); });
  }
  const s = state();
  await withState(s, async () => {
    const result = await onRequestPost({ request: postRequest({ action: 'import_references', confirm: true, entries: [entry] }), env });
    assert.equal(result.status, 200); assert.equal(s.rpcBody.p_actor_user_id, OWNER);
    assert.ok(!('reviewed_by' in s.rpcBody.p_entries[0]));
    assert.ok(!s.calls.some(call => /certification_attempts|certification_educator_requests|completions/.test(call.path)));
  });
});

const syntheticConfig = { courseSlug: 'headspa-mastery', assessmentVersion: 'test-assessment', standardVersion: 'test-standard', bankVersion: 'test-bank' };
const syntheticBank = {
  bankVersion: 'test-bank',
  knowledgeBank: [{ id: 'TEST-K', status: 'approved', prompt: 'Synthetic knowledge prompt.', choices: ['Synthetic first choice', 'Synthetic approved choice'], correctChoice: 1, rationale: 'Synthetic rationale.' }],
  caseBank: [{ id: 'TEST-C', status: 'approved', version: 1, scenario: 'Synthetic scenario.', parts: [{ id: 'TEST-P', type: 'structured-short-response', prompt: 'Synthetic written prompt.', rubric: { totalPoints: 2, criteria: [{ points: 2, description: 'Synthetic criterion.' }] } }] }],
  interviewBank: [{ id: 'TEST-I', status: 'approved', primaryPrompt: 'Synthetic interview prompt.', rubricCriteria: [{ id: 'c1', label: 'Synthetic criterion', guidance: 'Synthetic guidance.' }] }],
};
function syntheticAttempt(extra = {}) {
  return { id: ATTEMPT, user_id: STUDENT, course_slug: 'headspa-mastery', assessment_version: 'test-assessment', standard_version: 'test-standard', bank_version: 'test-bank', attempt_number: 3, status: 'scored', part1_selected_ids: ['TEST-K'], part1_responses: { 'TEST-K': 0 }, part2_selected_ids: ['TEST-C'], part2_case_state: { 'TEST-C': { score: 0.5, responses: { 'TEST-P': '<script>Synthetic untrusted answer</script>' } } }, part3_selected_ids: ['TEST-I'], part3_conversation_state: { 'TEST-I': { transcript: [{ role: 'user', content: 'Synthetic spoken response.' }], criterionScores: { c1: 1 } } }, ...extra };
}

test('historical version mismatch preserves raw answers without substituting current rubrics or examples', async () => {
  const original = syntheticAttempt({ bank_version: 'older-bank' });
  const result = await projectEducatorAttempt(original, { bank: syntheticBank, config: syntheticConfig });
  assert.equal(result.bankSupported, false); assert.ok(result.bankWarning);
  assert.equal(result.knowledge[0].expectedAnswer, null); assert.equal(result.cases[0].scenario, null);
  assert.equal(result.cases[0].rawResponses['TEST-P'], '<script>Synthetic untrusted answer</script>');
  assert.equal(result.interviews[0].rubricCriteria, null);
});

test('matching-version projection provides evidence, missing reasons stay absent, and reference versions are scoped', async () => {
  const original = syntheticAttempt();
  const refs = [{ course_slug: 'headspa-mastery', assessment_version: 'test-assessment', standard_version: 'test-standard', bank_version: 'test-bank', item_id: 'TEST-C', part_id: 'TEST-P', example_answer: 'Synthetic private example.', reference_version: 'ref-1', reviewed_at: '2026-01-01T00:00:00Z' }];
  const result = await projectEducatorAttempt(original, { bank: syntheticBank, config: syntheticConfig, references: [...refs, { ...refs[0], standard_version: 'wrong-standard', example_answer: 'Must not match.', reviewed_at: '2027-01-01T00:00:00Z' }] });
  assert.equal(result.knowledge[0].correct, false); assert.equal(result.knowledge[0].expectedAnswer, 'Synthetic approved choice');
  assert.equal(result.cases[0].evidenceAvailable, false); assert.equal(result.cases[0].gradingEvidence, null);
  assert.equal(result.cases[0].parts[0].reference.exampleAnswer, 'Synthetic private example.');
  assert.equal(result.interviews[0].criterionScores.c1, 1);
});

test('private criterion evidence is verified against the actual displayed case and response bytes', async () => {
  const original = syntheticAttempt();
  const evidence = {
    attempt_id: original.id, case_id: 'TEST-C', user_id: original.user_id, course_slug: original.course_slug,
    assessment_version: original.assessment_version, standard_version: original.standard_version, bank_version: original.bank_version,
    case_version: '1', evaluator_version: 'synthetic-evaluator',
    rubric_fingerprint: await fingerprintCaseEvidence(syntheticBank.caseBank[0]),
    response_fingerprint: await fingerprintCaseEvidence(original.part2_case_state['TEST-C'].responses),
    part_results: [{ partId: 'TEST-P', criterionResults: [{ criterionId: 'c1', points: 1, maxPoints: 2, reason: 'Synthetic saved reason.' }] }],
  };
  const options = { bank: syntheticBank, config: syntheticConfig, evaluations: [evidence] };
  const matched = (await projectEducatorAttempt(original, options)).cases[0];
  assert.equal(matched.evidenceIntegrity, 'verified');
  assert.equal(matched.gradingEvidence.partResults[0].criterionResults[0].reason, 'Synthetic saved reason.');

  // The persisted state need not contain a response hash: the private row
  // must still be checked against the current response, never trusted blindly.
  const alteredResponse = structuredClone(original);
  alteredResponse.part2_case_state['TEST-C'].responses['TEST-P'] = 'Changed synthetic answer.';
  const responseMismatch = (await projectEducatorAttempt(alteredResponse, options)).cases[0];
  assert.equal(responseMismatch.evidenceIntegrity, 'mismatch');
  assert.match(responseMismatch.evidenceWarning, /stored response/);
  assert.equal(responseMismatch.gradingEvidence, null);
  assert.equal(responseMismatch.parts[0].responseText, 'Changed synthetic answer.');

  const alteredBank = structuredClone(syntheticBank);
  alteredBank.caseBank[0].parts[0].rubric.criteria[0].description = 'Changed synthetic criterion with the same version label.';
  const rubricMismatch = (await projectEducatorAttempt(original, { ...options, bank: alteredBank })).cases[0];
  assert.equal(rubricMismatch.evidenceIntegrity, 'mismatch');
  assert.match(rubricMismatch.evidenceWarning, /rubric fingerprint/);
  assert.equal(rubricMismatch.gradingEvidence, null);
  assert.equal(rubricMismatch.scenario, null);
  assert.deepEqual(rubricMismatch.parts, []);
  assert.deepEqual(rubricMismatch.rawResponses, original.part2_case_state['TEST-C'].responses);

  const versionMismatch = (await projectEducatorAttempt(original, { ...options, evaluations: [{ ...evidence, assessment_version: 'other-synthetic-version' }] })).cases[0];
  assert.equal(versionMismatch.evidenceIntegrity, 'mismatch');
  assert.equal(versionMismatch.scenario, null);
});

test('review normalization rejects future or incomplete readiness and import rejects duplicate item versions', () => {
  assert.throws(() => normalizeReview(notes({ sessionAt: '2999-01-01' })), /completed session/);
  assert.throws(() => normalizeReview(notes({ independentDemonstration: '' })), /independently/);
  assert.throws(() => normalizeReview({ ...notes(), attempt4_authorized: true }), /Unexpected/);
  assert.equal(matchesReviewBank(syntheticAttempt(), syntheticBank, syntheticConfig), true);
  const ref = { course_slug: 'headspa-mastery', assessment_version: 'test-assessment', standard_version: 'test-standard', bank_version: 'test-bank', item_id: 'TEST-C', part_id: 'TEST-P', reference_version: 'v1', source_ref: 'test/synthetic', example_answer: 'Synthetic private example.' };
  assert.throws(() => normalizeReferenceImport([ref, { ...ref, reference_version: 'v2' }], syntheticBank, syntheticConfig), /duplicate/);
});
