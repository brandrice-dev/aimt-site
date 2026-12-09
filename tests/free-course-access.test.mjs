import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost as register } from '../functions/api/free-tools/submit.js';
import { onRequestPost as verify, onRequestGet } from '../functions/api/free-courses/access.js';
import { hashAccessToken } from '../functions/_lib/free-courses/access.mjs';
import { freeCourse, courseReturnUrl } from '../functions/_lib/free-courses/catalog.mjs';
import { renderCourseReturnEmail, sendCourseReturnEmail } from '../functions/_lib/free-courses/return-email.mjs';

const COURSE = 'glp1-hair-shift';
const OTHER = 'head-spa-launch-accelerator';
const LEAD = '11111111-1111-4111-8111-111111111111';
const GRANT = '22222222-2222-4222-8222-222222222222';
const SEND = '33333333-3333-4333-8333-333333333333';
const PROVIDER = '44444444-4444-4444-8444-444444444444';
const TOKEN = 'A'.repeat(43);
const env = { SUPABASE_URL: 'https://mock.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'mock-server-only',
  FREE_COURSE_REGISTRATION_ENABLED: 'true', RESEND_API_KEY: 'mock-resend-only' };
const contact = { tool: COURSE, first_name: ' Alex ', email: 'Alex@example.test', marketing_consent: false };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const request = (body, path = '/api/free-tools/submit', origin = 'https://aimtrichology.com', headers = {}) =>
  new Request(origin + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin, ...headers }, body: JSON.stringify(body) });

function storage(t, options = {}) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    const body = init.body ? JSON.parse(init.body) : null;
    calls.push({ url, init, body });
    assert.ok(init.signal instanceof AbortSignal, 'new-course calls have bounded timeouts');
    if (url.includes('/free_tool_leads?')) return json(options.contactBody ?? [{ id: LEAD }], options.contactStatus ?? 200);
    if (url.includes('/free_course_access_grants?') && init.method === 'POST') {
      return json([{ id: GRANT, expires_at: body.expires_at.replace('Z', '+00:00') }], options.grantStatus ?? 200);
    }
    if (url.includes('/free_course_email_config?')) return json([{ enabled: options.emailEnabled ?? false }], options.configStatus ?? 200);
    if (url.includes('/rpc/claim_free_course_return_email')) return json(options.claim ?? { status: 'reserved', send_id: SEND }, options.claimStatus ?? 200);
    if (url === 'https://api.resend.com/emails') {
      if (options.sendThrow) throw options.sendThrow;
      return json(options.sendBody ?? { id: PROVIDER }, options.sendStatus ?? 200);
    }
    if (url.includes('/free_course_email_sends?')) return json([{ status: body.status }], options.ledgerStatus ?? 200);
    throw Error('Unexpected mocked request');
  });
  return calls;
}

test('new-course registration defaults off and never writes on preview, HTTP or noncanonical hosts', async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw Error('Must not call storage'); });
  for (const [origin, enabled] of [
    ['https://aimtrichology.com', undefined], ['https://aimtrichology.com', 'false'],
    ['https://branch.aimt-site.pages.dev', 'true'], ['https://aimtrichology.com.attacker.test', 'true'],
    ['http://aimtrichology.com', 'true'], ['https://aimtrichology.com:444', 'true'],
  ]) {
    const res = await register({ request: request(contact, undefined, origin), env: { ...env, FREE_COURSE_REGISTRATION_ENABLED: enabled } });
    assert.equal(res.status, 503);
    assert.deepEqual(await res.json(), { error: 'Course registration is not open yet.' });
  }
});

test('both courses store contact then hash-only grant; no learning data or PII is returned', async t => {
  const calls = storage(t);
  for (const course of [COURSE, OTHER]) {
    const start = calls.length;
    const res = await register({ request: request({ ...contact, tool: course, quiz_answers: ['PRIVATE'], plan: 'PRIVATE', return_url: 'https://attacker.test' }), env });
    const data = await res.json();
    assert.equal(res.status, 200);
    assert.deepEqual(Object.keys(data).sort(), ['access_token', 'course', 'email_status', 'expires_at', 'return_path', 'saved']);
    assert.equal(data.saved, true); assert.equal(data.course, course); assert.equal(data.email_status, 'disabled');
    assert.match(data.access_token, /^[A-Za-z0-9_-]{43}$/);
    assert.equal(data.return_path, freeCourse(course).path);
    assert.ok(Math.abs(Date.parse(data.expires_at) - Date.now() - 90 * 86400000) < 1000);
    const lead = calls[start].body, grant = calls[start + 1].body;
    assert.equal(lead.marketing_consent, false); assert.equal(lead.email, 'alex@example.test');
    assert.deepEqual(Object.keys(lead).sort(), ['email', 'first_name', 'last_submitted_at', 'marketing_consent', 'marketing_consented_at', 'tool']);
    assert.equal(grant.token_hash, await hashAccessToken(data.access_token));
    assert.deepEqual(Object.keys(grant).sort(), ['course', 'expires_at', 'lead_id', 'token_hash']);
    assert.equal(JSON.stringify(calls).includes(data.access_token), false);
    assert.equal(res.headers.get('Cache-Control'), 'no-store');
  }
  assert.equal(calls.filter(c => c.url.includes('api.resend.com')).length, 0);
});

test('contact failure, false success or grant-storage failure never reports access saved or sends email', async t => {
  for (const failure of [{ contactStatus: 503 }, { contactBody: [] }, { grantStatus: 503 }]) {
    await t.test(JSON.stringify(failure), async t => {
      const calls = storage(t, { ...failure, emailEnabled: true });
      const res = await register({ request: request(contact), env });
      assert.equal(res.status, 503); assert.equal((await res.json()).saved, undefined);
      assert.equal(calls.some(c => c.url.includes('api.resend.com')), false);
      if (!failure.grantStatus) assert.equal(calls.some(c => c.url.includes('free_course_access_grants')), false);
    });
  }
});

test('unique random grants and www registration still produce canonical course links', async t => {
  const calls = storage(t, { emailEnabled: true });
  const a = await (await register({ request: request(contact), env })).json();
  const b = await (await register({ request: request(contact, undefined, 'https://www.aimtrichology.com'), env })).json();
  assert.notEqual(a.access_token, b.access_token);
  for (const c of calls.filter(c => c.url.includes('api.resend.com'))) {
    assert.match(c.body.html, /https:\/\/aimtrichology\.com\/glp1-hair-shift#access=/);
    assert.doesNotMatch(c.body.html, /www\.aimtrichology|pages\.dev/);
  }
});

test('email sends only after atomic reservation and reports accepted delivery without exposing provider data', async t => {
  const calls = storage(t, { emailEnabled: true });
  const res = await register({ request: request(contact), env });
  const data = await res.json();
  assert.equal(data.email_status, 'sent'); assert.equal(data.saved, true);
  const urls = calls.map(c => c.url);
  assert.ok(urls.findIndex(u => u.includes('/free_course_access_grants?')) < urls.findIndex(u => u.includes('/rpc/claim_free_course_return_email')));
  assert.ok(urls.findIndex(u => u.includes('/rpc/claim_free_course_return_email')) < urls.indexOf('https://api.resend.com/emails'));
  const send = calls.find(c => c.url === 'https://api.resend.com/emails');
  assert.equal(send.init.headers['Idempotency-Key'], `free-course-return/${SEND}`);
  assert.equal(send.init.redirect, 'error'); assert.deepEqual(send.body.to, ['alex@example.test']);
  assert.equal(calls.at(-1).body.status, 'sent'); assert.equal(calls.at(-1).body.provider_id, PROVIDER);
  for (const secret of [LEAD, GRANT, SEND, PROVIDER, env.RESEND_API_KEY, env.SUPABASE_SERVICE_ROLE_KEY, 'alex@example.test']) assert.ok(!JSON.stringify(data).includes(secret));
});

test('disabled, missing configuration, caps and duplicate reservations preserve immediate course access', async t => {
  const cases = [
    [{ emailEnabled: false }, env, 'disabled'],
    [{ emailEnabled: true }, { ...env, RESEND_API_KEY: '' }, 'not_configured'],
    [{ emailEnabled: true, configStatus: 503 }, env, 'not_configured'],
    [{ emailEnabled: true, claimStatus: 503 }, env, 'not_configured'],
    ...['disabled', 'rate_limited', 'already_requested', 'not_configured'].map(status => [{ emailEnabled: true, claim: { status } }, env, status]),
    [{ emailEnabled: true, claim: { status: 'reserved', send_id: 'invalid' } }, env, 'not_configured'],
  ];
  for (const [options, settings, status] of cases) await t.test(status, async t => {
    const calls = storage(t, options);
    const res = await register({ request: request(contact), env: settings }); const data = await res.json();
    assert.equal(res.status, 200); assert.equal(data.saved, true); assert.equal(data.email_status, status);
    assert.equal(calls.some(c => c.url.includes('api.resend.com')), false);
  });
});

test('provider failure and ambiguity are truthful; each attempt is made only once', async t => {
  const cases = [
    [{ sendStatus: 422 }, 'failed'], [{ sendStatus: 401 }, 'failed'],
    [{ sendStatus: 500 }, 'uncertain'], [{ sendStatus: 429 }, 'uncertain'],
    [{ sendStatus: 409 }, 'uncertain'], [{ sendBody: {} }, 'uncertain'],
    [{ sendBody: { id: 'not-a-provider-uuid' } }, 'uncertain'],
    [{ sendBody: { id: [PROVIDER] } }, 'uncertain'],
    [{ sendBody: { id: PROVIDER + '\n' } }, 'uncertain'],
    [{ sendThrow: new Error('network') }, 'uncertain'],
    [{ sendThrow: new DOMException('timed out', 'TimeoutError') }, 'uncertain'],
    [{ ledgerStatus: 503 }, 'uncertain'],
  ];
  for (const [options, status] of cases) await t.test(status, async t => {
    const calls = storage(t, { emailEnabled: true, ...options });
    const data = await (await register({ request: request(contact), env })).json();
    assert.equal(data.saved, true); assert.equal(data.email_status, status);
    assert.equal(calls.filter(c => c.url === 'https://api.resend.com/emails').length, 1);
  });
});

test('the sender independently blocks mirrored production secrets on preview', async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw Error('Must not call any provider'); });
  assert.equal(await sendCourseReturnEmail(env, { request: request(contact, undefined, 'https://preview.pages.dev') }), 'disabled');
});

test('verification accepts only hash-matched live course grants and still works while registration is paused', async t => {
  const expiry = new Date(Date.now() + 86400000).toISOString();
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const query = new URL(url).searchParams;
    assert.equal(query.get('select'), 'course,expires_at'); assert.equal(query.get('course'), `eq.${COURSE}`);
    assert.equal(query.get('token_hash'), `eq.${await hashAccessToken(TOKEN)}`);
    assert.equal(query.get('revoked_at'), 'is.null'); assert.match(query.get('expires_at'), /^gt\./);
    assert.equal(url.includes(TOKEN), false); assert.ok(init.signal instanceof AbortSignal);
    return json([{ course: COURSE, expires_at: expiry }]);
  });
  const res = await verify({ request: request({ course: COURSE, token: TOKEN }, '/api/free-courses/access'), env: { ...env, FREE_COURSE_REGISTRATION_ENABLED: 'false' } });
  assert.deepEqual(await res.json(), { valid: true, course: COURSE, expires_at: expiry });
  assert.equal(res.headers.get('Cache-Control'), 'no-store'); assert.equal(res.headers.get('Referrer-Policy'), 'no-referrer');
});

test('invalid course/token never queries storage; preview, cross-origin and GET do not expose grants', async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw Error('Must not query'); });
  for (const body of [{ course: 'headspa-mastery', token: TOKEN }, { course: COURSE, token: 'short' }, { course: COURSE, token: '+'.repeat(43) }, { course: COURSE, token: TOKEN + '\n' }, { course: [COURSE], token: TOKEN }, null]) {
    const res = await verify({ request: request(body, '/api/free-courses/access'), env });
    assert.equal(res.status, 401); assert.deepEqual(await res.json(), { valid: false });
  }
  for (const [req, status] of [
    [request({ course: COURSE, token: TOKEN }, '/api/free-courses/access', 'https://preview.pages.dev'), 403],
    [request({ course: COURSE, token: TOKEN }, '/api/free-courses/access', undefined, { Origin: 'https://attacker.test' }), 403],
    [request({ extra: 'x'.repeat(600) }, '/api/free-courses/access'), 413],
  ]) assert.equal((await verify({ request: req, env })).status, status);
  assert.equal(onRequestGet().status, 405);
});

test('invalid, expired, revoked or wrong-course lookups fail generically; outages remain retryable', async t => {
  for (const [rows, responseStatus, expected] of [
    [[], 200, 401], [[{ course: COURSE, expires_at: '2000-01-01T00:00:00Z' }], 200, 401],
    [[{ course: OTHER, expires_at: '2090-01-01T00:00:00Z' }], 200, 401], [null, 503, 503],
  ]) await t.test(String(expected), async t => {
    t.mock.method(globalThis, 'fetch', async () => json(rows, responseStatus));
    const res = await verify({ request: request({ course: COURSE, token: TOKEN }, '/api/free-courses/access'), env });
    assert.equal(res.status, expected); if (expected === 401) assert.deepEqual(await res.json(), { valid: false });
  });
});

test('two email templates escape names, use fixed fragment links and explain browser-local progress', () => {
  for (const course of [COURSE, OTHER]) {
    const rendered = renderCourseReturnEmail({ course, token: TOKEN, firstName: '<img onerror=attack>' });
    assert.ok(rendered.html.includes(courseReturnUrl(course, TOKEN)));
    assert.match(rendered.html, /&lt;img onerror=attack&gt;/); assert.doesNotMatch(rendered.html, /<img onerror/);
    assert.match(rendered.html, /90 days/); assert.match(rendered.text, /Progress and saved plans stay in the browser/);
    assert.doesNotMatch(rendered.html, /unsubscribe|assessment|certificate|password/i);
  }
  assert.throws(() => courseReturnUrl('https://attacker.test', TOKEN));
  assert.throws(() => courseReturnUrl(COURSE, TOKEN + '&redirect=evil'));
  assert.throws(() => courseReturnUrl(COURSE, TOKEN + '\n'));
});
