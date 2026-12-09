// Execute My AIMT's real inline controller with a deterministic DOM/auth
// boundary. No provider calls, real sessions, contact details or emails.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const html = read('my-aimt.html');
const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('const COURSES ='));
assert.ok(script, 'the actual dashboard controller is present');

function element(markup = '') {
  const classes = new Set();
  const style = {};
  if (/display\s*:\s*none/.test(markup)) style.display = 'none';
  return {
    hidden: /\shidden(?:\s|>)/.test(markup), style, textContent: '', innerHTML: '', dataset: {},
    classList: { contains: name => classes.has(name), add: name => classes.add(name), remove: name => classes.delete(name), toggle(name) { if (classes.has(name)) { classes.delete(name); return false; } classes.add(name); return true; } },
    addEventListener() {}, setAttribute() {}, querySelector() { return null; }, querySelectorAll() { return []; }, contains() { return false; }
  };
}

async function runDashboard({ url = 'https://aimtrichology.com/my-aimt.html', user = null, entitlements = [], entitlementError = false, entitlementThrow = false, noSdk = false, deferTable = null, deferUser = false } = {}) {
  let parsedLocation = new URL(url);
  const location = {
    get hostname() { return parsedLocation.hostname; }, get protocol() { return parsedLocation.protocol; },
    get port() { return parsedLocation.port; },
    get search() { return parsedLocation.search; }, get pathname() { return parsedLocation.pathname; },
    get href() { return parsedLocation.href; }, set href(value) { parsedLocation = new URL(value, parsedLocation); }
  };
  const nodes = new Map([...html.matchAll(/<[^>]+\sid="([^"]+)"[^>]*>/g)].map(m => [m[1], element(m[0])]));
  const freeLinks = [element(), element()];
  const authListeners = [], pending = new Map();
  const events = { client: [], auth: [], tables: [], network: [], localReads: [] };
  const document = {
    getElementById(id) { assert.ok(nodes.has(id), 'real dashboard element exists: ' + id); return nodes.get(id); },
    querySelectorAll(selector) { return selector === '[data-free-course-link]' ? freeLinks : []; },
    addEventListener() {}
  };
  const supabaseClient = {
    auth: {
      async getUser() {
        events.auth.push('getUser');
        if (deferUser) await new Promise(resolve => pending.set('auth:getUser', resolve));
        return { data: { user } };
      },
      async getSession() { events.auth.push('getSession'); return { data: { session: null } }; },
      async signOut() { events.auth.push('signOut'); return { error: null }; },
      onAuthStateChange(callback) { authListeners.push(callback); return { data: { subscription: { unsubscribe() {} } } }; }
    },
    from(table) {
      events.tables.push(table);
      const query = {
        select() { return query; }, eq() { return query; }, or() { return query; }, order() { return query; },
        then(resolve, reject) {
          if (table === deferTable) return new Promise(done => pending.set(table, done)).then(resolve, reject);
          if (table === 'course_entitlements' && entitlementThrow) return Promise.reject(new Error('offline')).then(resolve, reject);
          const result = table === 'course_entitlements'
            ? { data: entitlements, error: entitlementError ? { message: 'unavailable' } : null }
            : { data: [], error: null };
          return Promise.resolve(result).then(resolve, reject);
        }
      };
      return query;
    }
  };
  const localStorage = { getItem(key) { events.localReads.push(key); return null; } };
  const window = {
    location, localStorage,
    AIMTMetricRing: { render() { return '<span data-tested-ring>Coursework</span>'; } },
    AIMT_COURSE_RESOURCES: {},
    ...(noSdk ? {} : { supabase: { createClient(...args) { events.client.push(args); return supabaseClient; } } })
  };
  const context = vm.createContext({ window, document, localStorage, URL, URLSearchParams, Intl, console, setTimeout, clearTimeout,
    fetch: async (...args) => { events.network.push(args); throw new Error('network forbidden in this test'); },
    alert() { throw new Error('unexpected alert'); }
  });
  new vm.Script(script, { filename: 'my-aimt.inline.js' }).runInContext(context);
  // Let actual auth, query and rendering continuations settle.
  const settle = async () => { for (let i = 0; i < 8; i++) await new Promise(resolve => setImmediate(resolve)); };
  await settle();
  return { nodes, events, window, freeLinks, context, authListeners, settle,
    emitAuth(event, session = null) { authListeners.forEach(callback => callback(event, session)); },
    release(key, value) { assert.ok(pending.has(key), 'operation is pending: ' + key); pending.get(key)(value); pending.delete(key); }
  };
}

const user = { id: '00000000-0000-4000-8000-000000000001', email: 'fixture@example.invalid', user_metadata: { first_name: 'sam' } };

test('a verified free account gets both courses without paid progress, credentials or private resources', async () => {
  const run = await runDashboard({ user });
  assert.equal(run.nodes.get('freeLearningArea').hidden, false);
  assert.equal(run.nodes.get('dashboard').style.display, 'block');
  assert.equal(run.nodes.get('greetingTitle').textContent, 'Welcome back, Sam.');
  assert.equal(run.nodes.get('paidCourseInvitation').hidden, false);
  assert.equal(run.nodes.get('coursesArea').style.display, 'none');
  for (const id of ['certArea', 'toolsArea', 'resourcesCard', 'researchArea']) assert.equal(run.nodes.get(id).style.display, 'none', id);
  assert.deepEqual(run.events.tables, ['course_entitlements']);
  assert.equal(run.events.auth.includes('signOut'), false);
  assert.equal(run.events.network.length, 0);
});

for (const kind of ['error', 'network failure']) test('free learning remains available through an entitlement ' + kind, async () => {
  const run = await runDashboard({ user, entitlementError: kind === 'error', entitlementThrow: kind === 'network failure' });
  assert.equal(run.nodes.get('freeLearningArea').hidden, false);
  assert.match(run.nodes.get('coursesArea').innerHTML, /Your free courses are ready below/);
  assert.equal(run.nodes.get('researchArea').style.display, 'none');
  assert.deepEqual(run.events.tables, ['course_entitlements']);
});

test('existing paid students retain their enrolled course, authoritative data reads and free courses', async () => {
  const run = await runDashboard({ user, entitlements: [{ course_slug: 'headspa-mastery' }] });
  assert.equal(run.nodes.get('freeLearningArea').hidden, false);
  assert.match(run.nodes.get('coursesArea').innerHTML, /Head Spa Certification Course/);
  assert.match(run.nodes.get('coursesArea').innerHTML, /head-spa-certification\?enter=1/);
  assert.equal(run.nodes.get('coursesArea').style.display, '');
  assert.equal(run.nodes.get('researchArea').style.display, '');
  assert.equal(run.nodes.get('paidCourseInvitation').hidden, true);
  assert.deepEqual([...run.events.tables].sort(), ['certification_attempts', 'completions', 'course_entitlements', 'course_progress']);
});

function assertCleared(run) {
  assert.equal(run.nodes.get('dashboard').style.display, 'none');
  assert.equal(run.nodes.get('studentModeRoot').hidden, true);
  assert.equal(run.nodes.get('studentNav').style.display, 'none');
  assert.equal(run.nodes.get('freeLearningArea').hidden, true);
  assert.equal(run.nodes.get('paidCourseInvitation').hidden, true);
  assert.equal(run.nodes.get('accountArea').style.display, 'none');
  for (const id of ['navUserEmail', 'mobileUserEmail', 'accountEmail']) assert.equal(run.nodes.get(id).textContent, '', id);
  for (const id of ['coursesArea', 'certArea', 'toolsArea', 'resourcesCard', 'founderReviewArea']) assert.equal(run.nodes.get(id).innerHTML, '', id);
  assert.equal(run.nodes.get('greetingTitle').textContent, 'Please sign in.');
  assert.equal(run.window.location.pathname, '/student-access.html');
}

test('SIGNED_OUT immediately clears rendered account details and private panes before returning to sign-in', async () => {
  const run = await runDashboard({ user, entitlements: [{ course_slug: 'headspa-mastery' }] });
  assert.equal(run.authListeners.length, 1);
  assert.match(run.nodes.get('coursesArea').innerHTML, /Head Spa Certification/);
  run.nodes.get('founderReviewArea').innerHTML = 'Private offer fixture';
  run.nodes.get('founderReviewArea').hidden = false;
  run.emitAuth('SIGNED_OUT');
  assertCleared(run);
  assert.equal(run.nodes.get('founderReviewArea').hidden, true);
});

test('a pending user lookup cannot restore an identity after SIGNED_OUT', async () => {
  const run = await runDashboard({ user, deferUser: true });
  run.emitAuth('SIGNED_OUT');
  run.release('auth:getUser');
  await run.settle();
  assertCleared(run);
  assert.deepEqual(run.events.tables, []);
});

test('an identity switch during initial verification cannot render the previous account', async () => {
  const run = await runDashboard({ user, deferUser: true });
  run.emitAuth('SIGNED_IN', { user: { ...user, id: 'different-user' } });
  run.release('auth:getUser');
  await run.settle();
  assertCleared(run);
  assert.deepEqual(run.events.tables, []);
});

test('a pending entitlement response cannot reopen the dashboard or begin paid queries after SIGNED_OUT', async () => {
  const run = await runDashboard({ user, deferTable: 'course_entitlements' });
  assert.equal(run.nodes.get('freeLearningArea').hidden, false);
  run.emitAuth('SIGNED_OUT');
  run.release('course_entitlements', { data: [{ course_slug: 'headspa-mastery' }], error: null });
  await run.settle();
  assertCleared(run);
  assert.deepEqual(run.events.tables, ['course_entitlements']);
});

test('a pending progress response cannot render paid coursework after SIGNED_OUT', async () => {
  const run = await runDashboard({ user, entitlements: [{ course_slug: 'headspa-mastery' }], deferTable: 'course_progress' });
  assert.ok(run.events.tables.includes('course_progress'));
  run.emitAuth('SIGNED_OUT');
  run.release('course_progress', { data: [{ course_slug: 'headspa-mastery', state: { progress: { 0: { complete: true } } } }], error: null });
  await run.settle();
  assertCleared(run);
});

test('a pending credential response cannot continue into another private query after SIGNED_OUT', async () => {
  const run = await runDashboard({ user, entitlements: [{ course_slug: 'headspa-mastery' }], deferTable: 'completions' });
  run.emitAuth('SIGNED_OUT');
  run.release('completions', { data: [], error: null });
  await run.settle();
  assertCleared(run);
  assert.equal(run.events.tables.includes('certification_attempts'), false);
});

test('changing identity clears the previous dashboard, while a same-user refresh does not', async () => {
  const run = await runDashboard({ user });
  run.emitAuth('TOKEN_REFRESHED', { user });
  assert.equal(run.nodes.get('dashboard').style.display, 'block');
  run.emitAuth('SIGNED_IN', { user: { ...user, id: 'different-user' } });
  assertCleared(run);
});

for (const url of [
  'https://review.aimt-site.pages.dev/my-aimt.html',
  'https://aimt-site.pages.dev/my-aimt.html',
  'http://localhost:8765/my-aimt.html',
  'http://127.0.0.1:8765/my-aimt.html',
  'https://review.aimt-site.pages.dev/my-aimt?preview=free',
  'http://localhost:8765/my-aimt.html?preview=free',
  'http://127.0.0.1:8765/my-aimt.html?preview=free'
]) test('free preview has no account, SDK dependency, Supabase initialization or provider calls: ' + new URL(url).hostname, async () => {
  const run = await runDashboard({ url, noSdk: true });
  assert.equal(run.nodes.get('freeLearningArea').hidden, false);
  assert.equal(run.nodes.get('freeLearningPreviewNote').hidden, false);
  assert.equal(run.nodes.get('studentNav').style.display, 'none');
  assert.equal(run.nodes.get('previewNav').style.display, 'flex');
  assert.equal(run.nodes.get('accountArea').style.display, 'none');
  assert.equal(run.nodes.get('greetingTitle').textContent, 'Your learning starts here.');
  for (const link of run.freeLinks) assert.equal(link.textContent, 'Preview course');
  assert.deepEqual(run.events, { client: [], auth: [], tables: [], network: [], localReads: [] });
  assert.equal(run.authListeners.length, 0);
});

for (const url of [
  'https://aimtrichology.com/my-aimt?preview=free',
  'https://www.aimtrichology.com/my-aimt?preview=free'
]) test('preview flag cannot bypass account verification on ' + new URL(url).origin, async () => {
  const run = await runDashboard({ url });
  assert.equal(run.nodes.get('freeLearningArea').hidden, true);
  assert.equal(run.nodes.get('freeLearningPreviewNote').hidden, true);
  assert.equal(run.events.client.length, 1);
  assert.deepEqual(run.events.auth, ['getUser']);
  assert.equal(run.window.location.pathname, '/student-access.html');
});

for (const url of [
  'https://review.aimt-site.pages.dev.attacker.invalid/my-aimt?preview=free',
  'https://attacker-aimt-site.pages.dev/my-aimt?preview=free',
  'http://review.aimt-site.pages.dev/my-aimt?preview=free',
  'https://aimtrichology.com:8443/my-aimt',
  'http://aimtrichology.com/my-aimt',
  'https://unknown.invalid/my-aimt?preview=readiness'
]) test('unsupported account host neither starts auth nor grants a preview: ' + new URL(url).origin, async () => {
  const run = await runDashboard({ url, noSdk: true });
  assert.equal(run.nodes.get('dashboard').style.display, 'none');
  assert.equal(run.nodes.get('freeLearningArea').hidden, true);
  assert.equal(run.nodes.get('freeLearningPreviewNote').hidden, true);
  assert.match(run.nodes.get('loading').innerHTML, /href="https:\/\/aimtrichology\.com\/student-access\.html"/);
  assert.deepEqual(run.events, { client: [], auth: [], tables: [], network: [], localReads: [] });
  assert.equal(run.authListeners.length, 0);
});

test('the catalogue default My AIMT link opens a local preview without querying an account', async () => {
  const catalogue = read('free-tools.html');
  const destination = catalogue.match(/href="([^"]+)"[^>]*>Open My AIMT</)?.[1];
  assert.equal(destination, '/my-aimt.html');
  const run = await runDashboard({ url: new URL(destination, 'https://review.aimt-site.pages.dev').href, noSdk: true });
  assert.equal(run.nodes.get('freeLearningArea').hidden, false);
  assert.equal(run.nodes.get('freeLearningPreviewNote').hidden, false);
  assert.deepEqual(run.events, { client: [], auth: [], tables: [], network: [], localReads: [] });
  assert.equal(run.authListeners.length, 0);
});

test('existing readiness preview still renders its local profile entry without an account client or protected queries', async () => {
  const run = await runDashboard({ url: 'https://aimtrichology.com/my-aimt.html?preview=readiness', noSdk: true });
  assert.equal(run.nodes.get('studentModeRoot').hidden, true);
  assert.equal(run.nodes.get('previewModeRoot').hidden, false);
  assert.equal(run.nodes.get('rpEmptyState').hidden, false);
  assert.equal(run.nodes.get('freeLearningArea').hidden, true);
  assert.deepEqual(run.events.client, []);
  assert.deepEqual(run.events.tables, []);
  assert.deepEqual(run.events.network, []);
  assert.deepEqual(run.events.localReads, ['aimt_readiness_profile_v1']);
  assert.equal(run.authListeners.length, 0);
});

test('free course cards use actual classroom routes and describe browser-local learning honestly', () => {
  const freeArea = html.match(/<section\b[^>]*\bid="freeLearningArea"[^>]*>[\s\S]*?<\/section>/)?.[0];
  assert.ok(freeArea, 'the free learning section is present regardless of presentation classes');
  assert.equal((freeArea.match(/data-free-course-link/g) || []).length, 2);
  assert.match(freeArea, /href="\/glp1-hair-shift"/);
  assert.match(freeArea, /href="\/head-spa-accelerator-classroom"/);
  assert.match(freeArea, /does not transfer this learning work/);
  assert.match(freeArea, /Free courses do not award certification/);
  assert.doesNotMatch(freeArea, /data-private-resource|coursework-progress|credential_id/);
});

test('both public worksheets show their working controls without signup, account or capture scripts', () => {
  for (const path of ['head-spa-service-cost.html', 'first-service-blueprint.html']) {
    const source = read(path);
    assert.match(source, /<div id="freeToolContent">/);
    assert.doesNotMatch(source, /freeToolGate|freeToolContact|aimt-free-tool-capture|supabase|<input[^>]*type="email"/);
    assert.match(source, /No account or contact details needed/);
  }
});

test('catalogue explains shared access and the remaining readiness result email step', () => {
  const source = read('free-tools.html');
  assert.match(source, /One free AIMT account opens both courses/);
  assert.match(source, /href="\/student-access.html\?mode=signup"/);
  assert.match(source, /href="\/my-aimt.html"/);
  assert.match(source, /Readiness Score requests your details/);
  assert.doesNotMatch(source, /selected worksheets request your name and email/);
});
