import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { isLiveCourseHost, validGrant, courseReturnUrl, createGrantStore, registerFreeCourse, verifyFreeCourse, accessMessage, bindFreeCourseAccess } from '../assets/js/aimt-free-course-access.mjs';

const course = 'glp1-hair-shift';
const token = 'a'.repeat(43);
const grant = { course, access_token: token, expires_at: '2099-01-01T00:00:00Z' };
const success = { ...grant, saved: true, return_path: '/glp1-hair-shift', email_status: 'sent' };
const payload = { tool: course, first_name: 'Test', email: 'test@example.test', marketing_consent: false };
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
function storage() { const data = new Map(); return { getItem: key => data.get(key) || null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key), data }; }

test('only exact canonical HTTPS origins can collect contacts', () => {
  for (const origin of ['https://aimtrichology.com', 'https://www.aimtrichology.com']) assert.equal(isLiveCourseHost(new URL(origin)), true);
  for (const origin of ['http://aimtrichology.com', 'https://aimtrichology.com:8443', 'https://aimtrichology.com.example.test', 'https://feature.aimt-site.pages.dev']) assert.equal(isLiveCourseHost(new URL(origin)), false);
});
test('grants reject expired, wrong-course and malformed tokens', () => {
  assert.equal(validGrant(grant, course), true);
  for (const value of [{ ...grant, course: 'head-spa-launch-accelerator' }, { ...grant, expires_at: '2000-01-01' }, { ...grant, expires_at: 'tomorrow' }, { ...grant, access_token: token + '\n' }, { ...grant, access_token: 'bad' }]) assert.equal(validGrant(value, course), false);
  assert.equal(validGrant(grant, 'unknown'), false);
});
test('return links have a fixed canonical destination and fragment token', () => {
  assert.equal(courseReturnUrl(course, token), `https://aimtrichology.com/glp1-hair-shift#access=${token}`);
  assert.equal(courseReturnUrl('head-spa-launch-accelerator', token), `https://aimtrichology.com/head-spa-accelerator-classroom#access=${token}`);
  assert.equal(courseReturnUrl('https://evil.example', token), null);
  assert.equal(courseReturnUrl(course, token + '\n'), null);
});
test('inherited object keys are not course identities', async () => {
  let calls = 0;
  const send = async () => { calls++; return reply(success); };
  for (const unknown of ['constructor', 'toString', '__proto__']) {
    assert.equal(validGrant({ ...grant, course: unknown }, unknown), false);
    assert.equal(courseReturnUrl(unknown, token), null);
    assert.equal(await verifyFreeCourse(unknown, token, send), null);
    await assert.rejects(registerFreeCourse({ ...payload, tool: unknown }, send), /Unknown course/);
  }
  assert.equal(calls, 0);
});
test('storage keeps only the course receipt and clears it', () => {
  const local = storage(); const store = createGrantStore(course, () => local);
  assert.equal(store.save({ ...grant, email: payload.email, first_name: 'Test', answers: ['private'] }), true);
  assert.deepEqual(store.read(), grant);
  assert.doesNotMatch([...local.data.values()].join(''), /email|first_name|answers|example/);
  store.clear(); assert.equal(store.read(), null);
});
test('denied storage getter and quota failures retain a current-tab receipt honestly', () => {
  for (const getter of [() => { throw new Error('denied'); }, () => ({ getItem: () => null, setItem: () => { throw new Error('quota'); }, removeItem() {} })]) {
    const store = createGrantStore(course, getter);
    assert.equal(store.read(), null); assert.equal(store.save(grant), false); assert.deepEqual(store.read(), grant);
    store.clear(); assert.equal(store.read(), null);
  }
});
test('silent failed writes cannot claim persistent access', () => {
  const store = createGrantStore(course, () => ({ getItem: () => null, setItem() {}, removeItem() {} }));
  assert.equal(store.save(grant), false); assert.deepEqual(store.read(), grant);
});
test('failed overwrite keeps the fresh tab receipt instead of reviving an older stored one', () => {
  const local = storage(); const store = createGrantStore(course, () => local);
  const old = { ...grant, access_token: 'b'.repeat(43) };
  assert.equal(store.save(old), true);
  local.setItem = () => { throw new Error('quota'); };
  assert.equal(store.save(grant), false);
  assert.deepEqual(store.read(), grant);
});
test('failed removal cannot revive a cleared receipt in this tab', () => {
  const local = storage(); const store = createGrantStore(course, () => local);
  assert.equal(store.save(grant), true);
  local.removeItem = () => { throw new Error('denied'); };
  store.clear();
  assert.equal(store.read(), null);
  assert.equal(store.save(grant), true);
  assert.deepEqual(store.read(), grant);
});
test('corrupt or expired stored values are ignored', () => {
  for (const value of ['broken-json', JSON.stringify({ ...grant, expires_at: '2000-01-01' }), JSON.stringify({ ...grant, course: 'wrong' })]) {
    assert.equal(createGrantStore(course, () => ({ getItem: () => value })).read(), null);
  }
});
test('registration sends only required contact fields, with optional consent false by default', async () => {
  let sent;
  const actual = await registerFreeCourse({ ...payload, answers: { private: true }, client: 'private' }, async (url, init) => { sent = { url, init }; return reply(success); });
  assert.equal(sent.url, '/api/free-tools/submit'); assert.equal(sent.init.method, 'POST');
  assert.deepEqual(JSON.parse(sent.init.body), { tool: course, first_name: 'Test', email: 'test@example.test', marketing_consent: false, website: '' });
  assert.equal(sent.init.credentials, 'same-origin'); assert.ok(sent.init.signal); assert.deepEqual(actual, success);
});
test('only a complete confirmed matching grant opens the course', async () => {
  for (const body of [{ saved: true }, { ...success, saved: false }, { ...success, course: 'head-spa-launch-accelerator' }, { ...success, return_path: '//evil.test' }, { ...success, email_status: 'invented' }, { ...success, access_token: 'bad' }]) {
    await assert.rejects(registerFreeCourse(payload, async () => reply(body)), /could not be opened/);
  }
});
test('email failures do not block a saved grant, and copy never claims they were sent', async () => {
  for (const email_status of ['disabled', 'not_configured', 'rate_limited', 'already_requested', 'failed', 'uncertain']) {
    const actual = await registerFreeCourse(payload, async () => reply({ ...success, email_status }));
    assert.equal(actual.email_status, email_status);
    assert.doesNotMatch(accessMessage(email_status, false), /We sent/);
    assert.match(accessMessage(email_status, false), /cannot save access/);
  }
});
test('disabled registration and network errors remain failures', async () => {
  await assert.rejects(registerFreeCourse(payload, async () => reply({ error: 'Course registration is not open yet.' }, 503)), /not open yet/);
  await assert.rejects(registerFreeCourse(payload, async () => reply({}, 503)), /could not be opened/);
  await assert.rejects(registerFreeCourse(payload, async () => { throw new Error('offline'); }), /offline/);
});
test('return verification sends no contact details and distinguishes invalid from outage', async () => {
  let sent;
  assert.deepEqual(await verifyFreeCourse(course, token, async (url, init) => { sent = { url, body: JSON.parse(init.body) }; return reply({ valid: true, course, expires_at: grant.expires_at }); }), grant);
  assert.deepEqual(sent, { url: '/api/free-courses/access', body: { course, token } });
  assert.equal(await verifyFreeCourse(course, token, async () => reply({ valid: false }, 401)), null);
  await assert.rejects(verifyFreeCourse(course, token, async () => reply({}, 503)), /could not be checked/);
  await assert.rejects(verifyFreeCourse(course, token, async () => reply({ valid: true, course: 'wrong', expires_at: grant.expires_at })), /could not be checked/);
});
test('boot strips valid or invalid private fragments before other scripts and keeps ordinary lesson hashes', async () => {
  const code = await readFile(new URL('../assets/js/aimt-free-course-boot.js', import.meta.url), 'utf8');
  for (const hash of [`#access=${token}`, '#access=malformed', '#access=' ]) {
    const changes = []; const window = { location: { hash, pathname: '/glp1-hair-shift', search: '?utm_source=test' }, history: { replaceState: (...args) => changes.push(args[2]) } };
    vm.runInNewContext(code, { window, URLSearchParams });
    assert.deepEqual(changes, ['/glp1-hair-shift?utm_source=test']);
    assert.equal(window.aimtFreeCourseReturnToken, hash.includes(token) ? token : undefined);
  }
  const window = { location: { hash: '#module-3' } }; vm.runInNewContext(code, { window, URLSearchParams }); assert.equal(window.aimtFreeCourseReturnToken, undefined);
});

function domHarness(origin = 'https://aimtrichology.com', local = storage(), slug = course) {
  const elements = new Map(), rootEvents = {}, hostEvents = {}, scheduled = [];
  const classes = new Set(['fc-course-locked']);
  const root = { getElementById: id => elements.get(id), body: { classList: { remove: x => classes.delete(x), add: x => classes.add(x) } },
    addEventListener: (name, callback) => { rootEvents[name] = callback; }, visibilityState: 'visible',
    querySelectorAll: () => [] };
  root.activeElement = root.body;
  const element = id => {
    const listeners = {}; let hidden = true;
    return { id, parentElement: null, disabled: false, textContent: '', value: '', href: '', dataset: {}, listeners,
      get hidden() { return hidden; },
      set hidden(value) { hidden = value; if (value && this.contains(root.activeElement)) root.activeElement = root.body; },
      addEventListener: (name, callback) => { listeners[name] = callback; },
      contains(node) { for (; node; node = node.parentElement) if (node === this) return true; return false; },
      focus() { for (let node = this; node; node = node.parentElement) if (node.hidden) return; root.activeElement = this; },
      select() {}, setAttribute() {},
    };
  };
  for (const id of ['freeCourseGate', 'freeCourseContent', 'freeCourseStatus', 'freeCourseAccessNote', 'freeCourseAccessMessage', 'freeCoursePreview', 'freeCoursePreviewHome', 'freeCourseRetry', 'freeCourseCopyLink', 'freeCourseReturnLink', 'freeCourseSignUp', 'freeCourseSignIn', 'freeCourseMyAimt', 'freeCourseJoin', 'freeCourseSignOut']) elements.set(id, element(id));
  const gate = elements.get('freeCourseGate'); gate.hidden = false; gate.dataset.course = slug;
  for (const id of ['freeCourseRetry', 'freeCoursePreview', 'freeCoursePreviewHome', 'freeCourseSignUp', 'freeCourseSignIn']) elements.get(id).parentElement = gate;
  elements.get('freeCourseSignUp').hidden = false; elements.get('freeCourseSignIn').hidden = false;
  const heading = element('heading'); heading.hidden = false; heading.parentElement = elements.get('freeCourseContent');
  elements.get('freeCourseContent').querySelector = () => heading;
  const host = { location: new URL(origin), localStorage: local, navigator: { clipboard: { writeText: async () => {} } },
    addEventListener: (name, callback) => { hostEvents[name] = callback; }, setTimeout: callback => scheduled.push(callback) };
  return { root, host, elements, gate, heading, classes, rootEvents, hostEvents, scheduled };
}
const verifiedUser = { id: 'synthetic-free-user', email: 'learner@example.test', email_confirmed_at: '2026-11-01T00:00:00Z', user_metadata: {} };
function authFixture(user = null) {
  const state = { user, cached: user, error: null, listener: null, sessionCalls: 0, userCalls: 0, signOutCalls: 0 };
  const client = { auth: {
    getSession: async () => { state.sessionCalls++; return { data: { session: state.cached ? { user: state.cached } : null } }; },
    getUser: async () => { state.userCalls++; return { data: { user: state.user }, error: state.error }; },
    onAuthStateChange: listener => { state.listener = listener; },
    signOut: async () => { state.signOutCalls++; state.user = null; state.cached = null; state.listener?.('SIGNED_OUT'); return {}; },
  } };
  return { state, client };
}
const flush = () => new Promise(resolve => setImmediate(resolve));
const bind = (h, auth, send = async () => { throw new Error('No receipt request expected'); }) => bindFreeCourseAccess(h.root, h.host, send, async () => auth.client);

test('preview exposes the course and account review paths with zero auth or receipt calls', async () => {
  const h = domHarness('https://feature.aimt-site.pages.dev'); let calls = 0;
  h.host.aimtFreeCourseReturnToken = token;
  await bindFreeCourseAccess(h.root, h.host, async () => { calls++; }, async () => { calls++; });
  assert.equal(h.elements.get('freeCoursePreview').hidden, false);
  assert.equal(h.elements.get('freeCoursePreviewHome').hidden, false);
  assert.match(h.elements.get('freeCourseSignUp').href, /mode=signup&next=glp1-hair-shift$/);
  h.elements.get('freeCoursePreview').listeners.click();
  assert.equal(h.elements.get('freeCourseContent').hidden, false); assert.equal(calls, 0);
  assert.equal(h.elements.get('freeCourseMyAimt').href, '/my-aimt.html?preview=free');
  assert.equal(h.elements.get('freeCourseSignOut').hidden, true);
  assert.equal(h.host.aimtFreeCourseReturnToken, undefined);
});
test('signed-out visitors use the same account entry, with no per-course contact submission', async () => {
  const h = domHarness(), auth = authFixture(); await bind(h, auth);
  assert.equal(h.gate.hidden, false);
  assert.equal(h.elements.get('freeCourseContent').hidden, true);
  assert.equal(h.elements.get('freeCourseSignIn').href, '/student-access.html?next=glp1-hair-shift');
  assert.equal(h.elements.get('freeCoursePreview').hidden, true);
  assert.equal(auth.state.userCalls, 0);
  assert.match(h.elements.get('freeCourseStatus').textContent, /Sign in once/);
});
test('the same verified account opens both free courses with no paid enrollment or second registration', async () => {
  const auth = authFixture(verifiedUser);
  for (const slug of ['glp1-hair-shift', 'head-spa-launch-accelerator']) {
    const h = domHarness('https://aimtrichology.com', storage(), slug);
    await bind(h, auth);
    assert.equal(h.gate.hidden, true); assert.equal(h.elements.get('freeCourseContent').hidden, false);
    assert.equal(h.elements.get('freeCourseMyAimt').href, '/my-aimt.html');
    assert.equal(h.elements.get('freeCourseSignOut').hidden, false);
    assert.equal(h.elements.get('freeCourseCopyLink').hidden, true);
    assert.doesNotMatch(h.elements.get('freeCourseAccessMessage').textContent, /example.test|synced|email sent/);
  }
  assert.equal(auth.state.userCalls, 2);
  assert.equal(auth.state.signOutCalls, 0);
});
test('cached identity, anonymous and unconfirmed accounts do not authorize free account access', async () => {
  for (const user of [null, { ...verifiedUser, is_anonymous: true }, { ...verifiedUser, email_confirmed_at: null }]) {
    const h = domHarness(), auth = authFixture(user); auth.state.cached = verifiedUser;
    await bind(h, auth);
    assert.equal(h.gate.hidden, false); assert.equal(h.elements.get('freeCourseContent').hidden, true);
  }
  const h = domHarness(), auth = authFixture(verifiedUser); auth.state.error = { status: 401 };
  await bind(h, auth); assert.equal(h.gate.hidden, false);
});
test('account verification outage has a real retry and keeps practice untouched', async () => {
  const local = storage(); local.setItem('aimt-glp1-progress', 'private-practice');
  const h = domHarness('https://aimtrichology.com', local), auth = authFixture(verifiedUser);
  auth.state.error = { status: 503 }; await bind(h, auth);
  assert.equal(h.gate.hidden, false); assert.equal(h.elements.get('freeCourseRetry').hidden, false);
  auth.state.error = null; await h.elements.get('freeCourseRetry').listeners.click();
  assert.equal(h.gate.hidden, true); assert.equal(h.root.activeElement, h.heading);
  assert.equal(local.getItem('aimt-glp1-progress'), 'private-practice');
});
test('sign-out locks the course and clears old receipts without deleting practice', async () => {
  const local = storage(); local.setItem('aimt-glp1-progress', 'private-practice');
  createGrantStore(course, () => local).save(grant);
  createGrantStore('head-spa-launch-accelerator', () => local).save({ ...grant, course: 'head-spa-launch-accelerator' });
  const h = domHarness('https://aimtrichology.com', local), auth = authFixture(verifiedUser);
  await bind(h, auth); await h.elements.get('freeCourseSignOut').listeners.click();
  assert.equal(h.gate.hidden, false); assert.equal(h.elements.get('freeCourseContent').hidden, true);
  assert.equal(h.elements.get('freeCourseSignOut').hidden, true);
  assert.equal(auth.state.signOutCalls, 1); assert.equal(local.data.size, 1);
  assert.equal(local.getItem('aimt-glp1-progress'), 'private-practice');
  assert.equal(h.root.activeElement, h.elements.get('freeCourseSignIn'));
});
test('a late successful verification cannot reopen a signed-out course', async () => {
  const h = domHarness(), auth = authFixture(verifiedUser); let complete;
  auth.client.auth.getUser = () => new Promise(resolve => { complete = resolve; });
  const pending = bind(h, auth); await flush();
  auth.state.listener('SIGNED_OUT');
  complete({ data: { user: verifiedUser } }); await pending;
  assert.equal(h.gate.hidden, false); assert.equal(h.elements.get('freeCourseContent').hidden, true);
});
test('auth refresh runs outside the provider callback and can open a newly signed-in course', async () => {
  const h = domHarness(), auth = authFixture(); await bind(h, auth);
  auth.state.user = auth.state.cached = verifiedUser;
  auth.state.listener('SIGNED_IN');
  assert.equal(auth.state.userCalls, 0);
  h.scheduled.shift()(); await flush();
  assert.equal(h.gate.hidden, true); assert.equal(auth.state.userCalls, 1);
});
test('returning to a visible course rechecks expired account access', async () => {
  const h = domHarness(), auth = authFixture(verifiedUser); await bind(h, auth);
  auth.state.user = auth.state.cached = null;
  h.rootEvents.visibilitychange(); await flush();
  assert.equal(h.gate.hidden, false); assert.equal(h.elements.get('freeCourseContent').hidden, true);
});
test('legacy return links remain limited receipts and never become account identity', async () => {
  const h = domHarness(), auth = authFixture(); h.host.aimtFreeCourseReturnToken = token;
  let sent;
  await bind(h, auth, async (url, init) => { sent = { url, body: JSON.parse(init.body) }; return reply({ valid: true, course, expires_at: grant.expires_at }); });
  assert.deepEqual(sent, { url: '/api/free-courses/access', body: { course, token } });
  assert.equal(h.gate.hidden, true); assert.equal(h.elements.get('freeCourseSignOut').hidden, true);
  assert.equal(h.elements.get('freeCourseJoin').hidden, false);
  assert.equal(h.elements.get('freeCourseCopyLink').hidden, false);
  assert.equal(auth.state.cached, null);
});
test('automatic stale-session cleanup preserves a valid incoming legacy link without trusting a late cached identity', async () => {
  const h = domHarness(), auth = authFixture(); h.host.aimtFreeCourseReturnToken = token;
  auth.client.auth.getSession = async () => {
    auth.state.listener('SIGNED_OUT');
    return { data: { session: { user: verifiedUser } } };
  };
  auth.client.auth.getUser = async () => ({ data: { user: verifiedUser } });
  let legacyCalls = 0;
  await bind(h, auth, async () => { legacyCalls++; return reply({ valid: true, course, expires_at: grant.expires_at }); });
  assert.equal(legacyCalls, 1); assert.equal(h.gate.hidden, true);
  assert.equal(h.elements.get('freeCourseSignOut').hidden, true, 'receipt never becomes account identity');
  assert.equal(h.elements.get('freeCourseJoin').hidden, false);
});
test('return outage preserves receipt for retry; invalid response clears only that receipt', async () => {
  const local = storage(); createGrantStore(course, () => local).save(grant);
  const h = domHarness('https://aimtrichology.com', local), auth = authFixture(); let invalid = false;
  await bind(h, auth, async () => invalid ? reply({ valid: false }, 401) : reply({}, 503));
  assert.equal(h.gate.hidden, false); assert.equal(h.elements.get('freeCourseRetry').hidden, false); assert.equal(local.data.size, 1);
  invalid = true; await h.elements.get('freeCourseRetry').listeners.click(); assert.equal(local.data.size, 0);
  assert.equal(h.root.activeElement, h.elements.get('freeCourseSignIn'));
});
test('automatic restore moves focus when it would hide the control in use', async () => {
  const h = domHarness(), auth = authFixture(verifiedUser); let complete;
  auth.client.auth.getUser = () => new Promise(resolve => { complete = resolve; });
  const pending = bind(h, auth); await flush();
  h.elements.get('freeCourseSignIn').focus();
  complete({ data: { user: verifiedUser } }); await pending;
  assert.equal(h.root.activeElement, h.heading);
});
