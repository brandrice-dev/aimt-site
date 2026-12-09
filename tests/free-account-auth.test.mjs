import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const source = readFileSync(new URL('../student-access.html', import.meta.url), 'utf8');
const script = source.match(/<script id="aimt-account-access">([\s\S]*?)<\/script>/)?.[1];
assert.ok(script, 'exercise the actual shipped account script');
const confirmed = Object.freeze({ id: 'fixture-free-user', email: 'learner@example.test', email_confirmed_at: '2026-12-09T00:00:00Z', user_metadata: { first_name: 'Renée' } });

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
    q.limit = async () => ({ data: options.entitled ? [{ checkout_session_id: 'fixture-checkout' }] : [], error: null });
    q.then = callback => Promise.resolve({ data: null, error: null }).then(callback);
    return q;
  }
  const supabase = options.missingSdk ? undefined : {
    createClient(...args) { calls.push(['createClient', ...args]); return { auth, from }; }
  };
  const window = { location, supabase, localStorage, sessionStorage: localStorage,
    history: { replaceState(_state, _title, next) { calls.push(['replaceState', next]); currentUrl = new URL(next, currentUrl); } }
  };
  const context = vm.createContext({ window, document, localStorage, sessionStorage: localStorage, URLSearchParams,
    setTimeout: callback => { queueMicrotask(callback); return 1; }, console: { info() {} },
    fetch: async (...args) => { calls.push(['fetch', ...args]); return { ok: true, status: 200 }; }
  });
  vm.runInContext(script, context);
  await vm.runInContext('accountAccessReady', context);
  return {
    calls, elements, document, window, context, auth,
    el: id => elements.get(id), run: expression => vm.runInContext(expression, context),
    count: name => calls.filter(row => row[0] === name).length,
    emit: event => onAuthState(event),
    fill(values = {}) {
      for (const [id, value] of Object.entries({ email: 'learner@example.test', password: 'Samplepass8', firstName: 'Renée', ...values })) elements.get(id).value = value;
    }
  };
}

test('bounded probe: a verified free-only session stays signed in and opens My AIMT without paid queries', async () => {
  const f = await fixture({ user: confirmed });
  assert.equal(f.count('signOut'), 0);
  assert.equal(f.el('accountFields').hidden, true);
  assert.equal(f.count('from'), 0);
  await f.el('signInForm').fire('submit');
  assert.equal(f.window.location.pathname, '/my-aimt.html');
  assert.equal(f.count('signOut'), 0);
  assert.equal(f.count('from'), 0);
});

for (const next of ['glp1-hair-shift', 'glp1-hair-shift.html', 'head-spa-accelerator-classroom', 'head-spa-accelerator-classroom.html']) {
  test(`same verified account enters ${next} with no second registration`, async () => {
    const f = await fixture({ user: confirmed, url: `https://aimtrichology.com/student-access.html?next=${next}` });
    await f.el('signInForm').fire('submit');
    assert.equal(f.window.location.pathname, '/' + next);
    assert.equal(f.count('signUp'), 0);
    assert.equal(f.count('from'), 0);
  });
}

test('ordinary password sign-in accepts a free-only verified account', async () => {
  const f = await fixture(); f.fill();
  await f.el('signInForm').fire('submit');
  assert.equal(f.count('signInWithPassword'), 1);
  assert.equal(f.window.location.pathname, '/my-aimt.html');
  assert.equal(f.count('signOut'), 0);
  assert.ok(f.calls.filter(row => row[0] === 'from').every(row => row[1] === 'aimt_logs'));
});

test('paid Service Timer still requires enrollment and does not sign the free learner out', async () => {
  const f = await fixture({ user: confirmed, url: 'https://aimtrichology.com/student-access.html?next=aimt-service-timer.html' });
  await f.el('signInForm').fire('submit');
  assert.equal(f.window.location.pathname, '/student-access.html');
  assert.equal(f.count('signOut'), 0);
  assert.equal(f.el('accountNextStep').hidden, false);
  assert.match(f.el('notice').textContent, /Service Timer.*enrollment/);
  assert.ok(f.calls.some(row => row[0] === 'from' && row[1] === 'course_entitlements'));
});

test('enrolled student still reaches the Timer through the existing entitlement check', async () => {
  const f = await fixture({ user: confirmed, entitled: true, url: 'https://aimtrichology.com/student-access.html?next=aimt-service-timer.html' });
  await f.el('signInForm').fire('submit');
  assert.equal(f.window.location.pathname, '/aimt-service-timer.html');
  assert.ok(f.calls.some(row => row[0] === 'from' && row[1] === 'course_entitlements'));
});

test('existing pending checkout still uses server claim before the account handoff', async () => {
  const f = await fixture({ user: confirmed, pendingCheckout: 'cs_fixture' });
  await f.el('signInForm').fire('submit');
  const claim = f.calls.find(row => row[0] === 'fetch' && row[1] === '/api/claim-course-access');
  assert.ok(claim);
  assert.equal(JSON.parse(claim[2].body).sessionId, 'cs_fixture');
  assert.equal(claim[2].headers.Authorization, 'Bearer synthetic-fixture-token');
  assert.equal(f.window.location.pathname, '/my-aimt.html');
});

test('signup requests email confirmation and preserves safe course intent without marketing enrollment', async () => {
  const f = await fixture({ url: 'https://aimtrichology.com/student-access.html?mode=signup&next=glp1-hair-shift' });
  f.fill(); await f.el('signInForm').fire('submit');
  const request = f.calls.find(row => row[0] === 'signUp')[1];
  assert.equal(request.options.emailRedirectTo, 'https://aimtrichology.com/student-access.html?auth=signup&next=glp1-hair-shift');
  assert.deepEqual(Object.keys(request.options.data), ['first_name']);
  assert.equal(request.options.data.first_name, 'Renée');
  assert.equal(f.count('navigate'), 0);
  assert.match(f.el('notice').textContent, /Check your email for a confirmation link/);
  assert.equal(f.el('password').value, '');
  assert.equal(f.count('from'), 0);
});

test('signup never accepts an auto-confirm session as evidence of email verification', async () => {
  const f = await fixture({ url: 'https://aimtrichology.com/student-access.html?mode=signup',
    signUpResult: { data: { user: confirmed, session: { user: confirmed } }, error: null } });
  f.fill(); await f.el('signInForm').fire('submit');
  assert.equal(f.count('signOut'), 1);
  assert.equal(f.count('navigate'), 0);
  assert.match(f.el('notice').textContent, /Email confirmation is required/);
});

test('existing-account signup points back to sign-in without creating a competing identity', async () => {
  const f = await fixture({ url: 'https://aimtrichology.com/student-access.html?mode=signup',
    signUpResult: { data: { user: { identities: [] }, session: null }, error: null } });
  f.fill(); await f.el('signInForm').fire('submit');
  assert.equal(f.el('firstName').disabled, true);
  assert.match(f.el('notice').textContent, /already have an AIMT account/);
  assert.equal(f.count('signInWithPassword'), 0);
});

test('signup validates the existing password standard before calling Auth', async () => {
  const f = await fixture({ url: 'https://aimtrichology.com/student-access.html?mode=signup' });
  f.fill({ password: 'short' }); await f.el('signInForm').fire('submit');
  assert.equal(f.count('signUp'), 0);
  assert.match(f.el('notice').textContent, /Password must include/);
});

test('signup token confirmation opens its course and never the recovery panel', async () => {
  const f = await fixture({ url: 'https://aimtrichology.com/student-access.html?auth=signup&token_hash=fixture-confirm&next=head-spa-accelerator-classroom' });
  assert.equal(f.window.location.pathname, '/head-spa-accelerator-classroom');
  assert.equal(f.calls.find(row => row[0] === 'verifyOtp')[1].type, 'signup');
  assert.notEqual(f.el('recoveryPanel').style.display, 'block');
  assert.equal(f.window.location.search, '');
});

test('valid implicit signup callback is consumed by the SDK and then verified against Auth', async () => {
  const f = await fixture({ implicitValid: true, url: 'https://aimtrichology.com/student-access.html?auth=signup&next=glp1-hair-shift#access_token=fixture&refresh_token=fixture-refresh&type=signup' });
  assert.equal(f.window.location.pathname, '/glp1-hair-shift');
  assert.equal(f.count('exchangeCodeForSession'), 0);
  assert.ok(f.count('getUser') > 0);
  assert.notEqual(f.el('recoveryPanel').style.display, 'block');
});

test('a code already consumed by SDK initialization is never exchanged twice', async () => {
  const f = await fixture({ autoConsumeCode: true, url: 'https://aimtrichology.com/student-access.html?auth=signup&code=fixture-code&next=glp1-hair-shift' });
  assert.equal(f.window.location.pathname, '/glp1-hair-shift');
  assert.equal(f.count('exchangeCodeForSession'), 0);
});

test('a remaining bare code can authenticate but never implies password recovery', async () => {
  const f = await fixture({ url: 'https://aimtrichology.com/student-access.html?code=fixture-code&next=glp1-hair-shift' });
  assert.equal(f.window.location.pathname, '/glp1-hair-shift');
  assert.equal(f.count('exchangeCodeForSession'), 1);
  assert.notEqual(f.el('recoveryPanel').style.display, 'block');
});

test('invalid confirmation never accepts a pre-existing account as proof that the link worked', async () => {
  const f = await fixture({ user: confirmed, callbackError: true, url: 'https://aimtrichology.com/student-access.html?auth=signup&token_hash=expired-fixture&next=glp1-hair-shift' });
  assert.equal(f.count('navigate'), 0);
  assert.equal(f.el('accountFields').hidden, false);
  assert.match(f.el('notice').textContent, /could not be verified/);
  assert.doesNotMatch(f.window.location.href, /expired-fixture|token_hash/);
});

test('a rejected hash-code callback cannot fall back to an unrelated existing session', async () => {
  const f = await fixture({ user: confirmed, callbackError: true, url: 'https://aimtrichology.com/student-access.html?auth=signup#code=expired-fixture' });
  assert.equal(f.count('exchangeCodeForSession'), 1);
  assert.equal(f.count('navigate'), 0);
  assert.match(f.el('notice').textContent, /could not be verified/);
});

test('an unconsumed implicit callback cannot fall back to a previously saved account', async () => {
  const f = await fixture({ user: confirmed, url: 'https://aimtrichology.com/student-access.html?auth=signup#access_token=unconsumed-fixture&refresh_token=unconsumed-refresh' });
  assert.equal(f.count('navigate'), 0);
  assert.match(f.el('notice').textContent, /could not be verified/);
  assert.equal(f.window.location.hash, '');
});

test('failed automatic callback initialization fails closed and removes callback material', async () => {
  const f = await fixture({ user: confirmed, initializeError: true, url: 'https://aimtrichology.com/student-access.html?auth=signup#access_token=fixture&refresh_token=fixture-refresh' });
  assert.equal(f.count('navigate'), 0);
  assert.equal(f.count('getUser'), 0);
  assert.equal(f.window.location.hash, '');
});

test('recovery verifies a recovery token and updates a password without taking the signup path', async () => {
  const f = await fixture({ url: 'https://aimtrichology.com/student-access.html?auth=recovery&token_hash=fixture-reset&next=glp1-hair-shift' });
  assert.equal(f.calls.find(row => row[0] === 'verifyOtp')[1].type, 'recovery');
  assert.equal(f.el('recoveryPanel').style.display, 'block');
  assert.equal(f.count('navigate'), 0);
  f.el('recoveryPassword').value = f.el('recoveryConfirmPassword').value = 'Changedpass9';
  await f.el('recoverySubmitBtn').fire('click');
  assert.equal(f.count('updateUser'), 1);
  assert.equal(f.count('signOut'), 1);
  assert.equal(f.el('recoveryPanel').style.display, 'none');
  assert.equal(f.el('submitBtn').hidden, false);
  assert.match(f.el('notice').textContent, /Password updated/);
});

test('recovery intent with no credential does not turn an old session into a verified reset link', async () => {
  const f = await fixture({ user: confirmed, url: 'https://aimtrichology.com/student-access.html?auth=recovery' });
  assert.notEqual(f.el('recoveryPanel').style.display, 'block');
  assert.match(f.el('notice').textContent, /invalid or expired/);
  assert.equal(f.count('navigate'), 0);
});

test('reset email keeps the exact safe next route and explicitly marks recovery', async () => {
  const f = await fixture({ url: 'https://aimtrichology.com/student-access.html?next=head-spa-accelerator-classroom' });
  f.fill(); await f.el('forgotLink').fire('click');
  const request = f.calls.find(row => row[0] === 'resetPasswordForEmail');
  assert.equal(request[2].redirectTo, 'https://aimtrichology.com/student-access.html?auth=recovery&next=head-spa-accelerator-classroom');
  assert.match(f.el('notice').textContent, /If this email has an AIMT account/);
});

test('unconfirmed and anonymous identities are not treated as active free accounts', async () => {
  for (const user of [{ ...confirmed, email_confirmed_at: null }, { ...confirmed, is_anonymous: true }]) {
    const f = await fixture({ user });
    assert.equal(f.el('accountFields').hidden, false);
    assert.equal(f.count('navigate'), 0);
  }
});

test('expired session is revalidated before continuation and does not leave stale account controls', async () => {
  const f = await fixture({ user: confirmed });
  f.auth.getUser = async () => ({ data: { user: null }, error: null });
  await f.el('signInForm').fire('submit');
  assert.equal(f.count('navigate'), 0);
  assert.equal(f.el('accountFields').hidden, false);
  assert.equal(f.el('useDifferentAccount').hidden, true);
  assert.match(f.el('notice').textContent, /session has ended/);
});

test('cross-tab sign-out clears account controls without writing learning data', async () => {
  const f = await fixture({ user: confirmed }); f.emit('SIGNED_OUT');
  assert.equal(f.el('accountFields').hidden, false);
  assert.equal(f.el('useDifferentAccount').hidden, true);
  assert.equal(f.count('from'), 0);
});

test('preview and unapproved hosts never instantiate Auth or perform signup/signin/reset/confirmation calls', async () => {
  for (const origin of ['https://candidate.aimt-site.pages.dev', 'http://localhost:8000', 'https://aimtrichology.com:444', 'https://unapproved.example']) {
    const f = await fixture({ url: origin + '/student-access.html?mode=signup&auth=signup&token_hash=fixture-preview' });
    f.fill(); await f.el('signInForm').fire('submit'); await f.el('forgotLink').fire('click');
    assert.equal(f.count('createClient'), 0);
    assert.equal(f.count('signUp'), 0); assert.equal(f.count('signInWithPassword'), 0);
    assert.equal(f.count('resetPasswordForEmail'), 0); assert.equal(f.count('getUser'), 0);
    assert.equal(f.count('fetch'), 0); assert.equal(f.count('navigate'), 0);
    assert.equal(f.el('accountPreview').hidden, false);
    assert.match(f.el('notice').textContent, /No account is created/);
    assert.doesNotMatch(f.window.location.href, /fixture-preview/);
  }
});

test('missing SDK shows a usable error instead of throwing or creating an apparent session', async () => {
  const f = await fixture({ missingSdk: true }); f.fill(); await f.el('signInForm').fire('submit');
  assert.match(f.el('notice').textContent, /could not load/);
  assert.equal(f.count('navigate'), 0);
});

test('shared account uses the existing project and default persistent storage', async () => {
  const f = await fixture(); const config = f.calls.find(row => row[0] === 'createClient');
  assert.equal(config[1], 'https://epcnkncyxqgscrejinwr.supabase.co');
  assert.equal(config[3].auth.persistSession, true);
  assert.equal(config[3].auth.autoRefreshToken, true);
  assert.equal(config[3].auth.detectSessionInUrl, true);
  assert.equal(Object.hasOwn(config[3].auth, 'storage'), false);
});

test('hostile return paths are rejected during signup and confirmation', async () => {
  for (const value of ['https://evil.example', '//evil.example', '/\\evil.example', '../admin.html', 'glp1-hair-shift?next=//evil.example', '%252F%252Fevil.example']) {
    const f = await fixture({ url: 'https://aimtrichology.com/student-access.html?mode=signup&next=' + encodeURIComponent(value) });
    f.fill(); await f.el('signInForm').fire('submit');
    const request = f.calls.find(row => row[0] === 'signUp')[1];
    assert.ok(request.options.emailRedirectTo.endsWith('next=my-aimt.html'));
    assert.equal(f.run('getSafeNextRoute()'), 'my-aimt.html');
  }
});

test('account entry has accessible form names, live feedback, usable controls and no zoom lock', () => {
  assert.match(source, /id="notice" role="status" aria-live="polite"/);
  assert.match(source, /<button type="button" class="forgot" id="forgotLink"/);
  assert.match(source, /for="firstName"/);
  assert.match(source, /\.field-input \{ font-size: 1rem; min-height: 48px; \}/);
  assert.doesNotMatch(source, /maximum-scale=1/);
  assert.match(source, /does not subscribe you to marketing emails/);
});
