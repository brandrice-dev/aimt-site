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

function domHarness(origin = 'https://aimtrichology.com', local = storage()) {
  const elements = new Map();
  const root = { getElementById: id => elements.get(id), body: { classList: { remove() {} } } };
  root.activeElement = root.body;
  const element = id => {
    const listeners = {}; let hidden = true;
    return { id, parentElement: null, disabled: false, textContent: '', value: '', dataset: {}, listeners,
      get hidden() { return hidden; },
      set hidden(value) { hidden = value; if (value && this.contains(root.activeElement)) root.activeElement = root.body; },
      addEventListener: (name, callback) => { listeners[name] = callback; },
      contains(node) { for (; node; node = node.parentElement) if (node === this) return true; return false; },
      focus() { for (let node = this; node; node = node.parentElement) if (node.hidden) return; root.activeElement = this; },
      select() {}, setAttribute() {},
    };
  };
  for (const id of ['freeCourseGate', 'freeCourseContact', 'freeCourseContent', 'freeCourseStatus', 'freeCourseAccessNote', 'freeCourseAccessMessage', 'freeCoursePreview', 'freeCourseRetry', 'freeCourseCopyLink', 'freeCourseReturnLink']) elements.set(id, element(id));
  const gate = elements.get('freeCourseGate'); gate.hidden = false; gate.dataset.course = course;
  const form = elements.get('freeCourseContact'); const submit = element('submit');
  form.querySelector = () => submit; form.reportValidity = () => true; form.reset = () => { form.wasReset = true; };
  form.parentElement = gate;
  form.elements = Object.fromEntries(['first_name', 'email', 'marketing_consent', 'website'].map(name => {
    const input = element(name); input.hidden = false; input.parentElement = form; return [name, input];
  }));
  form.elements.first_name.value = 'Test'; form.elements.email.value = 'test@example.test'; form.elements.marketing_consent.checked = false;
  submit.hidden = false; submit.parentElement = form;
  for (const id of ['freeCourseRetry', 'freeCoursePreview']) elements.get(id).parentElement = gate;
  const heading = element('heading'); heading.hidden = false; heading.parentElement = elements.get('freeCourseContent');
  elements.get('freeCourseContent').querySelector = () => heading;
  const host = { location: new URL(origin), localStorage: local, navigator: { clipboard: { writeText: async () => {} } } };
  return { root, host, elements, form, submit, gate, heading };
}
test('preview shows a review button and makes zero contact or grant calls', async () => {
  const h = domHarness('https://docs-glp1-course-authoring.aimt-site.pages.dev'); let calls = 0;
  await bindFreeCourseAccess(h.root, h.host, async () => { calls++; throw new Error('must not send'); });
  assert.equal(h.form.hidden, true); assert.equal(h.elements.get('freeCoursePreview').hidden, false);
  h.elements.get('freeCoursePreview').listeners.click();
  assert.equal(h.elements.get('freeCourseContent').hidden, false); assert.equal(calls, 0);
});
test('canonical host exposes the form; failed save keeps it and its contents', async () => {
  const h = domHarness(); await bindFreeCourseAccess(h.root, h.host, async () => reply({}, 500));
  assert.equal(h.form.hidden, false);
  await h.form.listeners.submit({ preventDefault() {} });
  assert.equal(h.gate.hidden, false); assert.equal(h.elements.get('freeCourseContent').hidden, true); assert.equal(h.form.wasReset, undefined);
  assert.equal(h.form.elements.email.value, 'test@example.test'); assert.equal(h.submit.disabled, false);
});
test('confirmed save opens course despite email failure and resets contact form', async () => {
  const h = domHarness(); await bindFreeCourseAccess(h.root, h.host, async () => reply({ ...success, email_status: 'failed' }));
  await h.form.listeners.submit({ preventDefault() {} });
  assert.equal(h.gate.hidden, true); assert.equal(h.elements.get('freeCourseContent').hidden, false); assert.equal(h.form.wasReset, true);
  assert.match(h.elements.get('freeCourseAccessMessage').textContent, /email was not sent/);
});
test('return outage preserves receipt for retry; invalid response clears it', async () => {
  const local = storage(); createGrantStore(course, () => local).save(grant);
  const h = domHarness('https://aimtrichology.com', local); let valid = false;
  await bindFreeCourseAccess(h.root, h.host, async () => valid ? reply({ valid: false }, 401) : reply({}, 503));
  assert.equal(h.gate.hidden, false); assert.equal(h.elements.get('freeCourseRetry').hidden, false); assert.equal(local.data.size, 1);
  valid = true; await h.elements.get('freeCourseRetry').listeners.click(); assert.equal(local.data.size, 0);
});
test('return-link retries leave keyboard focus on the useful next control', async () => {
  for (const result of ['success', 'outage', 'expired']) {
    const h = domHarness(); h.host.aimtFreeCourseReturnToken = token;
    let retrying = false;
    await bindFreeCourseAccess(h.root, h.host, async () => {
      if (!retrying || result === 'outage') return reply({}, 503);
      return result === 'expired' ? reply({ valid: false }, 401) : reply({ valid: true, course, expires_at: grant.expires_at });
    });
    const retry = h.elements.get('freeCourseRetry'); retry.focus(); retrying = true;
    await retry.listeners.click();
    assert.equal(h.root.activeElement, result === 'success' ? h.heading : result === 'expired' ? h.form.elements.first_name : retry, result);
  }
});
test('automatic restore moves focus when it would hide the field the learner is using', async () => {
  const h = domHarness(); h.host.aimtFreeCourseReturnToken = token;
  let complete;
  const pending = bindFreeCourseAccess(h.root, h.host, () => new Promise(resolve => { complete = resolve; }));
  h.form.elements.first_name.focus();
  complete(reply({ valid: true, course, expires_at: grant.expires_at }));
  await pending;
  assert.equal(h.root.activeElement, h.heading);
});
