// Isolated rollback verification against main plus confirmation compatibility only.
// All identities, messages and claim calls are synthetic and remain inside Node.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const source = readFileSync(new URL('../student-access.html', import.meta.url), 'utf8');
const script = [...source.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(match => match[1]).find(value => value.includes('const supabaseClient = createClient'));
assert.ok(script, 'exercise the actual shipped account script');
const confirmed = Object.freeze({ id: 'fixture-paid-user', email: 'learner@example.test', email_confirmed_at: '2026-12-09T00:00:00Z', user_metadata: { first_name: 'Renée' } });

class Element {
  constructor(id, attributes, document) {
    this.id = id; this.document = document; this.attributes = attributes; this.events = new Map();
    this.value = ''; this.textContent = ''; this.hidden = /\shidden(?:\s|>)/.test(attributes);
    this.disabled = /\sdisabled(?:\s|>)/.test(attributes); this.required = /\srequired(?:\s|>)/.test(attributes);
    this.type = attributes.match(/type="([^"]*)"/)?.[1] || ''; this.style = {};
    this.classList = { add() {}, remove() {} };
  }
  addEventListener(type, listener) { this.events.set(type, listener); }
  setAttribute(name, value) { this.attributes += ` ${name}="${value}"`; }
  getAttribute(name) { return this.attributes.match(new RegExp(name + '="([^"]*)"'))?.[1] || null; }
  focus() { this.document.activeElement = this; }
  reportValidity() { return this.document.valid; }
  async fire(type) { return await this.events.get(type)?.({ preventDefault() {} }); }
}

async function fixture(options = {}) {
  let currentUrl = new URL(options.url || 'https://aimtrichology.com/student-access.html');
  let sessionUser = options.user || null;
  let entitled = !!options.entitled;
  let onAuthState = () => {};
  const calls = [];
  const document = { activeElement: null, valid: true };
  const elements = new Map([...source.matchAll(/<[^>]+\bid="([^"]+)"[^>]*>/g)].map(([tag, id]) => [id, new Element(id, tag, document)]));
  document.getElementById = id => {
    assert.ok(elements.has(id), `real element exists: ${id}`);
    return elements.get(id);
  };
  document.querySelectorAll = selector => selector === '[data-password-toggle]'
    ? [...elements.values()].filter(el => el.attributes.includes('data-password-toggle')) : [];
  const location = {};
  for (const property of ['protocol', 'hostname', 'port', 'origin', 'pathname', 'search', 'hash', 'href']) {
    Object.defineProperty(location, property, { get: () => currentUrl[property], set: value => {
      if (property === 'href') { calls.push(['navigate', value]); currentUrl = new URL(value, currentUrl); }
      else currentUrl[property] = value;
    } });
  }
  const storage = new Map();
  if (options.pendingCheckout) storage.set('aimt_headspa_pending_checkout_session', options.pendingCheckout);
  const localStorage = { getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) };
  const auth = {
    async initialize() {
      calls.push(['initialize']);
      if (options.initializeError) return { error: { message: 'synthetic initialization rejection' } };
      if (options.autoConsumeCode) {
        sessionUser = options.callbackUser || confirmed;
        currentUrl.searchParams.delete('code');
      }
      if (currentUrl.hash.includes('access_token=') && options.implicitValid) {
        sessionUser = options.callbackUser || confirmed;
        currentUrl.hash = '';
      }
      return { error: null };
    },
    async getUser() {
      calls.push(['getUser']);
      return { data: { user: options.rejectUser ? null : sessionUser }, error: null };
    },
    async getSession() { calls.push(['getSession']); return { data: { session: sessionUser ? { user: sessionUser, access_token: 'synthetic-fixture-token' } : null }, error: null }; },
    async signInWithPassword(payload) {
      calls.push(['signInWithPassword', payload]);
      if (options.signInError) return { data: { user: null }, error: options.signInError };
      sessionUser = options.signInUser || confirmed;
      return { data: { user: sessionUser, session: { user: sessionUser } }, error: null };
    },
    async signUp(payload) {
      calls.push(['signUp', payload]);
      if (options.signUpResult) {
        sessionUser = options.signUpResult.data?.session?.user || null;
        return options.signUpResult;
      }
      return { data: { user: { id: 'new-fixture', identities: [{ provider: 'email' }] }, session: null }, error: null };
    },
    async verifyOtp(payload) {
      calls.push(['verifyOtp', payload]);
      if (options.callbackError) return { error: { message: 'invalid fixture callback' } };
      sessionUser = options.callbackUser || confirmed;
      return { data: { user: sessionUser, session: { user: sessionUser } }, error: null };
    },
    async exchangeCodeForSession(code) {
      calls.push(['exchangeCodeForSession', code]);
      if (options.callbackError) return { error: { message: 'expired fixture callback' } };
      sessionUser = options.callbackUser || confirmed;
      currentUrl.searchParams.delete('code');
      return { data: { user: sessionUser, session: { user: sessionUser } }, error: null };
    },
    async signOut(value) { calls.push(['signOut', value]); sessionUser = null; onAuthState('SIGNED_OUT'); return { error: null }; },
    async resetPasswordForEmail(email, value) { calls.push(['resetPasswordForEmail', email, value]); return { error: null }; },
    async updateUser(value) { calls.push(['updateUser', value]); return { data: { user: sessionUser }, error: null }; },
    onAuthStateChange(listener) { calls.push(['onAuthStateChange']); onAuthState = listener; return { data: { subscription: { unsubscribe() {} } } }; }
  };
  function from(table) {
    calls.push(['from', table]);
    const q = {};
    for (const method of ['select', 'eq', 'or', 'ilike', 'is', 'update', 'insert']) {
      q[method] = (...args) => { calls.push([method, table, ...args]); return q; };
    }
    q.limit = async () => ({ data: entitled ? [{ checkout_session_id: 'fixture-checkout' }] : [], error: null });
    q.then = callback => Promise.resolve({ data: null, error: null }).then(callback);
    return q;
  }
  const supabase = options.missingSdk ? undefined : {
    createClient(...args) { calls.push(['createClient', ...args]); return { auth, from }; }
  };
  const window = { location, supabase, localStorage, sessionStorage: localStorage,
    history: { replaceState(_state, _title, next) { calls.push(['replaceState', next]); currentUrl = new URL(next, currentUrl); } }
  };
  const context = vm.createContext({ window, document, supabase, localStorage, sessionStorage: localStorage, URLSearchParams,
    setTimeout: callback => { queueMicrotask(callback); return 1; }, console: { info() {} },
    fetch: async (...args) => {
      assert.equal(args[0], '/api/claim-course-access');
      assert.equal(args[1].headers.Authorization, 'Bearer synthetic-fixture-token');
      assert.ok(sessionUser, 'purchase recovery requires an authenticated user');
      calls.push(['fetch', ...args]); entitled = true; return { ok: true, status: 200 };
    }
  });
  vm.runInContext(script, context);
  await vm.runInContext('accountAccessReady', context);
  return {
    calls, elements, document, window, context, auth,
    el: id => elements.get(id), run: expression => vm.runInContext(expression, context),
    count: name => calls.filter(row => row[0] === name).length,
    emit: event => onAuthState(event),
    fill(values = {}) {
      for (const [id, value] of Object.entries({ email: 'learner@example.test', password: 'Samplepass8', firstName: 'Renée', ...values })) if (elements.has(id)) elements.get(id).value = value;
    }
  };
}

test('rollback remains a paid-only Student Access page with the original safe destinations', async () => {
  assert.doesNotMatch(source, /accountModeSwitch|createFreeAccount|glp1-hair-shift|head-spa-accelerator-classroom/);
  const f = await fixture();
  assert.equal(f.run("isSafeNextRoute('my-aimt.html')"), true);
  assert.equal(f.run("isSafeNextRoute('aimt-service-timer.html')"), true);
  assert.equal(f.run("isSafeNextRoute('https://elsewhere.invalid/')"), false);
});

test('signup confirmation recovers the pending paid claim and offers paid Continue without opening recovery', async () => {
  const f = await fixture({ pendingCheckout: 'cs_fixture', implicitValid: true,
    url: 'https://aimtrichology.com/student-access.html?auth=signup&next=my-aimt.html#access_token=fixture-access&refresh_token=fixture-refresh&type=signup' });
  assert.equal(f.count('fetch'), 1);
  assert.equal(JSON.parse(f.calls.find(row => row[0] === 'fetch')[2].body).sessionId, 'cs_fixture');
  assert.equal(f.run('getPendingCheckoutSessionId()'), '');
  assert.equal(f.run('recoveryMode'), false);
  assert.equal(f.el('recoveryPanel').style.display, undefined);
  assert.match(f.el('notice').textContent, /active AIMT session/);
  assert.equal(f.window.location.hash, '');
  assert.equal(f.window.location.search, '');
  await f.el('signInForm').fire('submit');
  assert.equal(f.window.location.pathname, '/my-aimt.html');
  assert.equal(f.count('signInWithPassword'), 0);
});

test('a signup token hash is verified as signup and an SDK-consumed signup code is not exchanged twice', async () => {
  const token = await fixture({ entitled: true,
    url: 'https://aimtrichology.com/student-access.html?auth=signup&token_hash=fixture-token&type=signup' });
  assert.equal(token.calls.find(row => row[0] === 'verifyOtp')[1].type, 'signup');
  assert.equal(token.run('recoveryMode'), false);
  assert.match(token.el('notice').textContent, /active AIMT session/);
  const code = await fixture({ entitled: true, autoConsumeCode: true,
    url: 'https://aimtrichology.com/student-access.html?auth=signup&code=fixture-code' });
  assert.equal(code.count('exchangeCodeForSession'), 0);
  assert.equal(code.run('recoveryMode'), false);
  assert.match(code.el('notice').textContent, /active AIMT session/);
});

test('explicit recovery still verifies its credential and permits password replacement', async () => {
  const f = await fixture({
    url: 'https://aimtrichology.com/student-access.html?auth=recovery&token_hash=fixture-recovery&type=recovery&next=aimt-service-timer.html' });
  assert.equal(f.calls.find(row => row[0] === 'verifyOtp')[1].type, 'recovery');
  assert.equal(f.run('recoveryMode'), true);
  assert.equal(f.el('recoveryPanel').style.display, 'block');
  assert.equal(f.count('fetch'), 0);
  f.el('recoveryPassword').value = 'Newfixture8';
  f.el('recoveryConfirmPassword').value = 'Newfixture8';
  await f.el('recoverySubmitBtn').fire('click');
  assert.equal(f.count('updateUser'), 1);
  assert.equal(f.count('signOut'), 1);
  assert.equal(f.run('recoveryMode'), false);
  assert.match(f.el('notice').textContent, /Password updated/);
  assert.equal(f.window.location.search, '?next=aimt-service-timer.html');
});

test('recovery intent without a credential cannot reuse a previously signed-in paid user', async () => {
  const f = await fixture({ user: confirmed, entitled: true, pendingCheckout: 'cs_fixture',
    url: 'https://aimtrichology.com/student-access.html?auth=recovery' });
  assert.equal(f.run('recoveryMode'), false);
  assert.equal(f.run('existingAuthorizedSession'), null);
  assert.equal(f.count('fetch'), 0);
  assert.ok(!f.calls.some(row => row[0] === 'from' && row[1] === 'course_entitlements'));
  assert.equal(f.run('getPendingCheckoutSessionId()'), 'cs_fixture');
  assert.match(f.el('notice').textContent, /invalid or expired/);
});

test('a rejected signup callback does not fall back to an old paid session; ordinary sign-in can retry', async () => {
  const f = await fixture({ user: confirmed, callbackError: true, pendingCheckout: 'cs_fixture',
    url: 'https://aimtrichology.com/student-access.html?auth=signup&token_hash=expired-fixture&type=signup' });
  assert.equal(f.run('existingAuthorizedSession'), null);
  assert.equal(f.count('fetch'), 0);
  assert.ok(!f.calls.some(row => row[0] === 'from' && row[1] === 'course_entitlements'));
  assert.equal(f.run('getPendingCheckoutSessionId()'), 'cs_fixture');
  assert.match(f.el('notice').textContent, /could not be verified/);
  assert.equal(f.window.location.search, '');
  f.fill();
  await f.el('signInForm').fire('submit');
  assert.equal(f.count('signInWithPassword'), 1);
  assert.equal(f.count('fetch'), 1);
  assert.equal(f.window.location.pathname, '/my-aimt.html');
});

test('unconsumed implicit credentials and failed SDK initialization never accept a stale session', async () => {
  for (const options of [
    { url: 'https://aimtrichology.com/student-access.html?auth=signup#access_token=unconsumed-fixture&refresh_token=fixture-refresh&type=signup' },
    { initializeError: true, url: 'https://aimtrichology.com/student-access.html?auth=signup&code=fixture-code' }
  ]) {
    const f = await fixture({ user: confirmed, entitled: true, ...options });
    assert.equal(f.run('existingAuthorizedSession'), null);
    assert.equal(f.run('recoveryMode'), false);
    assert.equal(f.count('fetch'), 0);
    assert.ok(!f.calls.some(row => row[0] === 'from' && row[1] === 'course_entitlements'));
    assert.equal(f.window.location.hash, '');
    assert.equal(f.window.location.search, '');
    assert.match(f.el('notice').textContent, /could not be verified/);
  }
});

test('password reset requests carry explicit recovery intent and the existing safe return route', async () => {
  const f = await fixture({ url: 'https://aimtrichology.com/student-access.html?next=aimt-service-timer.html' });
  f.fill();
  await f.el('forgotLink').fire('click');
  const request = f.calls.find(row => row[0] === 'resetPasswordForEmail');
  assert.equal(request[2].redirectTo, 'https://aimtrichology.com/student-access.html?auth=recovery&next=aimt-service-timer.html');
});

test('a confirmed identity without paid enrollment still does not receive paid continuation', async () => {
  const f = await fixture({ user: confirmed });
  assert.equal(f.run('existingAuthorizedSession'), null);
  assert.equal(f.count('signOut'), 1);
  assert.match(f.el('notice').textContent, /does not currently have access/);
  assert.equal(f.window.location.pathname, '/student-access.html');
});

