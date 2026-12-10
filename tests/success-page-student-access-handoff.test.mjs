// Post-launch hotfix — Task A coverage: the paid-purchaser account-creation
// → course-access handoff on success.html.
//
// Root cause (see the comment left in success.html itself): success.html's
// Supabase client passed `storage: createSessionAuthStorage()`
// (sessionStorage-backed) while student-access.html and headspa-mastery.html
// use Supabase's default (localStorage-backed) persistence. Commit 41e612d
// ("Fix: persistent auth sessions + sync init on all entry paths") already
// removed that same override from headspa-mastery.html, my-aimt.html, and
// student-access.html — success.html was the one file missed. Because each
// page's Supabase client only reads its own configured storage bucket, a
// session created by signUp() on success.html was invisible to every other
// page, so a freshly-created paid account looked signed-out the instant it
// redirected anywhere else and got bounced to the public course page.
//
// This is a flat-HTML site with no build step and no DOM test runner (see
// CLAUDE.md) — per the established pattern (tests/service-timer-login-next-
// route.test.mjs, tests/aimt-dashboard-resources-launch.test.mjs), this
// retains the original structural source checks. The confirmation-required
// regression cases below also execute the shipped scripts in a Node VM.
//
// Run: node --test tests/success-page-student-access-handoff.test.mjs

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const successSrc = readFileSync(path.join(ROOT, 'success.html'), 'utf8');
const studentAccessSrc = readFileSync(path.join(ROOT, 'student-access.html'), 'utf8');
const headspaSrc = readFileSync(path.join(ROOT, 'headspa-mastery.html'), 'utf8');
// The paid course now initializes Auth through its public loader; the
// protected lesson runtime is no longer embedded in the sales-page HTML.
const headspaLoaderSrc = readFileSync(path.join(ROOT, 'assets/js/aimt-paid-course-loader.js'), 'utf8');

function extractFunctionSource(src, signature) {
  const start = src.indexOf(signature);
  if (start === -1) throw new Error('signature not found: ' + signature);
  const braceStart = src.indexOf('{', start);
  let depth = 0;
  for (let i = braceStart; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) return src.slice(start, i + 1);
    }
  }
  throw new Error('unbalanced braces for: ' + signature);
}

// Extracts just the `createClient(...)` call's own arguments (not any
// surrounding explanatory comment, which is free to mention the removed
// `storage:` override in prose without that making this a false positive).
function extractCreateClientCall(src) {
  const signature = 'createClient(SUPABASE_URL, SUPABASE_ANON_KEY,';
  const start = src.indexOf(signature);
  if (start === -1) throw new Error('createClient(...) call not found');
  const parenStart = src.indexOf('(', start);
  let depth = 0;
  for (let i = parenStart; i < src.length; i++) {
    if (src[i] === '(') depth++;
    else if (src[i] === ')') {
      depth--;
      if (depth === 0) return src.slice(parenStart, i + 1);
    }
  }
  throw new Error('unbalanced parens for createClient(...) call');
}

// ─────────────────────────────────────────────────────────────────────────
// A. ROOT CAUSE — SUPABASE CLIENT STORAGE NOW MATCHES EVERY OTHER AUTH PAGE
// ─────────────────────────────────────────────────────────────────────────

test('success.html no longer overrides Supabase auth storage (matches student-access.html and headspa-mastery.html defaults)', () => {
  const createClientCall = extractCreateClientCall(successSrc);
  assert.doesNotMatch(
    createClientCall,
    /storage:\s*createSessionAuthStorage\(\)/,
    'success.html must not pass a sessionStorage-backed storage override to createClient() anymore'
  );
});

test('Student Access and the actual Head Spa loader use default persistent storage', () => {
  assert.match(headspaSrc, /<script src="\/assets\/js\/aimt-paid-course-loader\.js" defer><\/script>/);
  assert.doesNotMatch(extractCreateClientCall(studentAccessSrc), /storage:\s*createSessionAuthStorage\(\)/);
  assert.doesNotMatch(extractCreateClientCall(headspaLoaderSrc), /storage:\s*createSessionAuthStorage\(\)/);
});

test('all three pages configure the same auth persistence options (persistSession/autoRefreshToken/detectSessionInUrl), so a session written by one is readable by the others', () => {
  for (const src of [successSrc, studentAccessSrc, headspaLoaderSrc]) {
    const config = extractCreateClientCall(src);
    assert.match(config, /persistSession:\s*true/);
    assert.match(config, /autoRefreshToken:\s*true/);
    assert.match(config, /detectSessionInUrl:\s*true/);
  }
});

// ─────────────────────────────────────────────────────────────────────────
// B. REDIRECT TARGET — POST-SIGNUP HANDOFF NOW LANDS AT STUDENT ACCESS
// ─────────────────────────────────────────────────────────────────────────

test('COURSE_ENTRY_URL (the direct-into-course link) is no longer defined or used in success.html', () => {
  assert.doesNotMatch(successSrc, /COURSE_ENTRY_URL/);
});

test('COURSE_SIGNIN_URL points at student-access.html', () => {
  assert.match(successSrc, /const COURSE_SIGNIN_URL = 'student-access\.html';/);
});

test('redirectToCourse() now navigates to COURSE_SIGNIN_URL instead of a direct course-entry link', () => {
  const redirectToCourseSrc = extractFunctionSource(successSrc, 'function redirectToCourse(');
  assert.match(redirectToCourseSrc, /window\.location\.href\s*=\s*COURSE_SIGNIN_URL/);
});

test('the manual "already signed in" fallback link also points at Student Access, not a direct course-entry link', () => {
  assert.match(
    successSrc,
    /showNextStep\('Already signed in\?[^)]*COURSE_SIGNIN_URL/,
    'the fallback shown alongside the auto-redirect must stay consistent with redirectToCourse()'
  );
});

test('both real redirect call sites (existing-session continue, post-signup success) still call redirectToCourse()', () => {
  const calls = successSrc.match(/redirectToCourse\(\d+\);/g) || [];
  assert.equal(calls.length, 2, 'handleExistingSession() success path and the form submit success path');
});

// ─────────────────────────────────────────────────────────────────────────
// C. NOTHING ELSE ABOUT THE CLAIM/ENTITLEMENT FLOW WAS TOUCHED
// ─────────────────────────────────────────────────────────────────────────

test('claimCourseAccess() still posts to /api/claim-course-access with the bearer token and checkout session id, unchanged in shape', () => {
  assert.match(successSrc, /fetch\('\/api\/claim-course-access', \{/);
  assert.match(successSrc, /method: 'POST'/);
  assert.match(successSrc, /headers\.Authorization = `Bearer \$\{accessToken\}`/);
});

test('the account-creation form still requires all fields and enforces the same password rule before calling signUp()', () => {
  assert.match(successSrc, /Please complete all fields before continuing\./);
  assert.match(successSrc, /supabaseClient\.auth\.signUp\(\{/);
});

// Confirmation-required paid signup: execute the actual shipped page scripts
// with synthetic Auth/claim responses. No account, message or network request
// leaves this process. Existing structural checks above remain unchanged.
const pendingCheckoutKey = 'aimt_headspa_pending_checkout_session';
const confirmationCallback = 'https://aimtrichology.com/student-access.html?auth=signup&next=my-aimt.html';
const paidFixtureUser = Object.freeze({
  id: 'fixture-paid-user', email: 'purchaser@example.test',
  email_confirmed_at: '2026-12-09T00:00:00Z',
  user_metadata: { first_name: 'Fixture' }
});

function paidFlowState(options = {}) {
  return { storage: new Map(), calls: [], user: null, confirmed: false, entitled: false, claimOk: true, ...options };
}

async function paidPage(page, state, options = {}) {
  const src = page === 'success' ? successSrc : studentAccessSrc;
  const script = page === 'success'
    ? [...src.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(match => match[1]).find(value => value.includes('const supabaseClient = createClient'))
    : src.match(/<script id="aimt-account-access">([\s\S]*?)<\/script>/)?.[1];
  assert.ok(script, 'exercise the actual shipped page script');
  let currentUrl = new URL(options.url || (page === 'success'
    ? 'https://aimtrichology.com/success.html?session_id=cs_fixture_paid'
    : 'https://aimtrichology.com/student-access.html'));
  const document = { activeElement: null };
  const elements = new Map([...src.matchAll(/<[^>]+\bid="([^"]+)"[^>]*>/g)].map(([tag, id]) => {
    const attributes = new Map([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(match => [match[1], match[2]]));
    return [id, {
      id, value: '', textContent: '', style: {}, hidden: /\shidden(?:\s|>)/.test(tag), disabled: false,
      type: attributes.get('type') || '', events: new Map(),
      classList: { add() {}, remove() {} },
      addEventListener(type, listener) { this.events.set(type, listener); },
      getAttribute(name) { return attributes.get(name) || null; },
      setAttribute(name, value) { attributes.set(name, value); },
      querySelector() { return null; },
      focus() { document.activeElement = this; }, reportValidity() { return true; },
      async fire(type) { return await this.events.get(type)?.({ preventDefault() {} }); }
    }];
  }));
  document.getElementById = id => { assert.ok(elements.has(id), 'real element exists: ' + id); return elements.get(id); };
  document.querySelectorAll = () => [];
  const location = {};
  for (const property of ['protocol', 'hostname', 'port', 'origin', 'pathname', 'search', 'hash', 'href']) {
    Object.defineProperty(location, property, { get: () => currentUrl[property], set: value => {
      if (property === 'href') { state.calls.push(['navigate', value]); currentUrl = new URL(value, currentUrl); }
      else currentUrl[property] = value;
    } });
  }
  const storage = { getItem: key => state.storage.get(key) || null, setItem: (key, value) => state.storage.set(key, value), removeItem: key => state.storage.delete(key) };
  const session = () => state.user ? { user: state.user, access_token: 'fixture-paid-token' } : null;
  const auth = {
    async initialize() {
      if (options.implicitValid && currentUrl.hash.includes('access_token=')) {
        state.confirmed = true; state.user = paidFixtureUser; currentUrl.hash = '';
      }
      return { error: null };
    },
    async getSession() { return { data: { session: session() }, error: null }; },
    async getUser() { return { data: { user: state.user }, error: null }; },
    async signUp(payload) {
      state.calls.push(['signup', payload]);
      return { data: { user: { id: paidFixtureUser.id, identities: [{ provider: 'email' }] }, session: null }, error: null };
    },
    async signInWithPassword() {
      state.calls.push(['signin']);
      if (!state.confirmed) return { data: { user: null }, error: { message: 'Email not confirmed' } };
      state.user = paidFixtureUser;
      return { data: { user: state.user, session: session() }, error: null };
    },
    async verifyOtp() {
      state.calls.push(['verify']);
      if (options.rejectCallback) return { data: {}, error: { message: 'Expired fixture callback' } };
      state.confirmed = true; state.user = paidFixtureUser;
      return { data: { user: state.user, session: session() }, error: null };
    },
    async signOut() { state.user = null; return { error: null }; },
    onAuthStateChange() { return { data: { subscription: { unsubscribe() {} } } }; }
  };
  function from(table) {
    const query = {};
    for (const method of ['select', 'eq', 'or', 'ilike', 'is', 'update', 'insert']) query[method] = () => query;
    query.limit = async () => ({ data: state.entitled ? [{ checkout_session_id: 'cs_fixture_paid' }] : [], error: null });
    query.then = callback => Promise.resolve({ data: null, error: null }).then(callback);
    return query;
  }
  const supabase = { createClient: () => ({ auth, from }) };
  const instantTimer = callback => { queueMicrotask(callback); return 1; };
  const window = { location, supabase, localStorage: storage, sessionStorage: storage, setTimeout: instantTimer,
    history: { replaceState(_state, _title, next) { currentUrl = new URL(next, currentUrl); } }
  };
  const context = vm.createContext({ window, document, supabase, localStorage: storage, sessionStorage: storage,
    URLSearchParams, setTimeout: instantTimer, console: { info() {} },
    fetch: async (url, request) => {
      assert.equal(url, '/api/claim-course-access', 'only the stubbed claim endpoint is available');
      const authorized = !!state.user && request.headers.Authorization === 'Bearer fixture-paid-token';
      state.calls.push(['claim', { authorized, body: JSON.parse(request.body) }]);
      const ok = authorized && state.claimOk;
      if (ok) state.entitled = true;
      return { ok, status: ok ? 200 : authorized ? 503 : 401,
        json: async () => ok ? { ok: true } : { error: authorized ? 'Fixture claim unavailable' : 'Missing authentication' } };
    }
  });
  await vm.runInContext(script, context);
  if (page === 'access') await vm.runInContext('accountAccessReady', context);
  return { el: id => elements.get(id), location,
    fill() { for (const [id, value] of Object.entries({ firstName: 'Fixture', lastName: 'Learner', email: paidFixtureUser.email, password: 'Fixturepass8', confirmPassword: 'Fixturepass8' })) if (elements.has(id)) elements.get(id).value = value; }
  };
}

test('confirmation-required paid signup keeps the inbox message and receipt without an anonymous claim', async () => {
  const state = paidFlowState();
  const page = await paidPage('success', state); page.fill();
  await page.el('accountForm').fire('submit');
  assert.equal(state.calls.filter(call => call[0] === 'signup').length, 1);
  const payload = state.calls.find(call => call[0] === 'signup')[1];
  assert.equal(payload.options.emailRedirectTo, confirmationCallback);
  assert.doesNotMatch(payload.options.emailRedirectTo, /session_id|cs_fixture|purchaser|token/);
  assert.equal(state.calls.filter(call => call[0] === 'claim').length, 0);
  assert.equal(state.storage.get(pendingCheckoutKey), 'cs_fixture_paid');
  assert.equal(page.el('formMessage').style.display, 'block');
  assert.match(page.el('formMessage').textContent, /check your inbox/i);
  assert.equal(page.el('formError').style.display, 'none');
  assert.equal(page.el('nextStepButton').href, 'student-access.html');
  assert.equal(page.location.pathname, '/success.html');
});

test('paid confirmation callback authenticates before recovering the saved purchase and opening My AIMT', async () => {
  const state = paidFlowState();
  const signup = await paidPage('success', state); signup.fill();
  await signup.el('accountForm').fire('submit');
  const page = await paidPage('access', state, { implicitValid: true,
    url: confirmationCallback + '#access_token=fixture-confirmation&refresh_token=fixture-refresh&type=signup' });
  const claims = state.calls.filter(call => call[0] === 'claim');
  assert.equal(claims.length, 1);
  assert.equal(claims[0][1].authorized, true);
  assert.equal(claims[0][1].body.sessionId, 'cs_fixture_paid');
  assert.equal(state.storage.has(pendingCheckoutKey), false);
  assert.equal(page.location.pathname, '/my-aimt.html');
  assert.equal(page.location.hash, '');
  assert.notEqual(page.el('recoveryPanel').style.display, 'block');
});

test('an expired paid confirmation callback keeps the receipt and permits an authenticated sign-in retry', async () => {
  const state = paidFlowState(); state.storage.set(pendingCheckoutKey, 'cs_fixture_paid');
  const page = await paidPage('access', state, { rejectCallback: true,
    url: confirmationCallback + '&token_hash=expired-fixture&type=signup' });
  assert.equal(state.calls.filter(call => call[0] === 'claim').length, 0);
  assert.equal(state.storage.get(pendingCheckoutKey), 'cs_fixture_paid');
  assert.match(page.el('notice').textContent, /could not be verified/);
  assert.equal(page.location.search, '');
  page.fill();
  await page.el('signInForm').fire('submit');
  assert.match(page.el('notice').textContent, /Confirm your email/);
  assert.equal(state.calls.filter(call => call[0] === 'claim').length, 0);
  // A later valid confirmation can be followed by ordinary password sign-in.
  state.confirmed = true;
  await page.el('signInForm').fire('submit');
  const claims = state.calls.filter(call => call[0] === 'claim');
  assert.equal(claims.length, 1); assert.equal(claims[0][1].authorized, true);
  assert.equal(state.storage.has(pendingCheckoutKey), false);
  assert.equal(page.location.pathname, '/my-aimt.html');
});

test('existing confirmed paid sessions still claim and continue without signup or a confirmation message', async () => {
  const state = paidFlowState({ user: paidFixtureUser, confirmed: true });
  const page = await paidPage('success', state);
  const claims = state.calls.filter(call => call[0] === 'claim');
  assert.equal(claims.length, 1); assert.equal(claims[0][1].authorized, true);
  assert.equal(claims[0][1].body.sessionId, 'cs_fixture_paid');
  assert.equal(state.calls.filter(call => call[0] === 'signup').length, 0);
  assert.equal(state.storage.has(pendingCheckoutKey), false);
  assert.equal(page.location.pathname, '/student-access.html');
  assert.equal(page.el('successPanelTitle').textContent, 'Account ready.');
  assert.doesNotMatch(page.el('formMessage').textContent, /check your inbox/i);
});

test('a failed authenticated claim retains its receipt for a later Student Access retry', async () => {
  const state = paidFlowState({ user: paidFixtureUser, confirmed: true, claimOk: false });
  const checkout = await paidPage('success', state);
  assert.equal(state.storage.get(pendingCheckoutKey), 'cs_fixture_paid');
  assert.equal(checkout.location.pathname, '/success.html');
  state.claimOk = true;
  const access = await paidPage('access', state);
  await access.el('signInForm').fire('submit');
  const claims = state.calls.filter(call => call[0] === 'claim');
  assert.equal(claims.length, 2); assert.ok(claims.every(call => call[1].authorized));
  assert.equal(state.storage.has(pendingCheckoutKey), false);
  assert.equal(access.location.pathname, '/my-aimt.html');
});
