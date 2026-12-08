// Local browser behavior tests. All authentication, data and HTTP are mocked;
// this harness cannot contact a live admin or Supabase service.
// Optional runtime, without adding a website dependency:
// AIMT_CHROMIUM_EXECUTABLE=/usr/bin/chromium node --test tests/educator-review-ui.test.mjs
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import test, { before, after } from 'node:test';

let playwright;
try {
  const runtime = process.env.AIMT_PLAYWRIGHT_MODULE || createRequire(import.meta.url).resolve('playwright');
  const imported = await import(pathToFileURL(runtime));
  playwright = imported.default || imported;
} catch { /* The website itself deliberately has no browser-test dependency. */ }
const browserPath = process.env.AIMT_CHROMIUM_EXECUTABLE || playwright?.chromium?.executablePath();
const browserEnabled = playwright && browserPath && existsSync(browserPath);
const browserTest = (name, run) => test(name, { skip: !browserEnabled && 'Playwright and a Chromium executable must be supplied', timeout: 30000 }, run);
let browser;
before(async () => {
  if (browserEnabled) browser = await playwright.chromium.launch({ headless: true, executablePath: browserPath });
});
after(async () => { if (browser) await browser.close(); });

const html = await readFile(new URL('../admin.html', import.meta.url), 'utf8');
const mainScript = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(match => match[1]).find(script => script.includes('const SUPABASE_URL='));
const widgetScript = await readFile(new URL('../assets/js/aimt-educator-review-admin.js', import.meta.url), 'utf8');
const documentHtml = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '').replace(/<link\b[^>]*>/g, '');
const STUDENT = '22222222-2222-4222-8222-222222222222';
const REQUEST = '55555555-5555-4555-8555-555555555553';
const PRIVATE_TEXT = 'PRIVATE-SYNTHETIC-EDUCATOR-EVIDENCE';
function fixture() {
  return {
    role: 'owner', signedOut: false, calls: [],
    detail: { student: { userId: STUDENT, email: 'student@example.test', name: 'Synthetic Student', accountCreated: true }, attempts: [], entitlements: [], reviews: [], remediation: [], educatorRequests: [{ id: REQUEST, status: 'requested' }] },
    review: {
      request: { id: REQUEST, attempt4_authorized: false },
      review: { revision: 1, review: { sessionCompleted: true, sessionAt: '2026-01-01T12:00:00Z', independentDemonstration: PRIVATE_TEXT, gaps: '', teaching: 'Synthetic teaching.', reviewPlan: 'Synthetic review.', decision: 'ready_for_attempt4' } },
      canEdit: true, canAuthorize: true, authorizationIssue: null,
      attempts: [{
        attemptNumber: 3, decision: 'not_yet_passed', scores: { knowledge: .9, applied: .6, interview: .9, overall: .8 }, bankVersion: 'synthetic-bank',
        criticalDomains: [{ domainId: 'synthetic_safety', cleared: false, failureType: 'explicit_unsafe_reasoning', triggeringEvidence: [{ itemId: 'TEST-C', explicitUnsafe: true }] }],
        knowledge: [], interviews: [],
        cases: [{ id: 'TEST-C', score: .5, scenario: 'Synthetic scenario.', evidenceAvailable: true, parts: [{ id: 'TEST-P', type: 'structured-short-response', prompt: 'Synthetic prompt.', responseText: PRIVATE_TEXT + '<img src=x onerror="window.privateAnswerExecuted=true">', expectedAnswer: null, rubric: { criteria: [{ points: 2, description: 'Synthetic criterion.' }] } }], gradingEvidence: { partResults: [{ partId: 'TEST-P', explicitUnsafe: true, unsafeEvidenceQuote: 'Synthetic unsafe quotation.', criterionResults: [{ criterionId: 'c1', points: 1, maxPoints: 2, description: 'Synthetic criterion.', reason: 'Synthetic saved explanation.', evidenceQuote: 'Synthetic quotation.' }] }] } }],
      }],
    },
  };
}

async function harness(t, changes = {}) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => route.abort());
  await page.setContent(documentHtml);
  await page.evaluate(state => {
    window.__mock = state;
    window.confirm = () => true;
    window.supabase = { createClient: () => ({ auth: {
      getSession: async () => ({ data: { session: state.signedOut ? null : { access_token: 'synthetic-owner-token', user: { id: 'synthetic-owner' } } } }),
      signOut: async () => { state.signedOut = true; state.authListener?.('SIGNED_OUT', null); return { error: null }; },
      onAuthStateChange: listener => { state.authListener = listener; listener('INITIAL_SESSION', { user: { id: 'synthetic-owner' } }); return { data: {} }; },
    } }) };
    window.fetch = async (input, options = {}) => {
      const url = new URL(input, 'https://aimt.example.test');
      const action = options.body ? JSON.parse(options.body) : null;
      state.calls.push({ path: url.pathname, query: url.search, action });
      const respond = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
      if (state.failNext) { const status = state.failNext; state.failNext = null; return respond({ error: 'Synthetic access denied.' }, status); }
      if (url.pathname === '/api/admin/educator-review') {
        if (action?.action === 'save_review') {
          state.review.review = { revision: state.review.review.revision + 1, review: action.review };
          state.review.canAuthorize = true;
          return respond({ ok: true, authorized: false });
        }
        if (action?.action === 'authorize_attempt4') {
          state.review.request.attempt4_authorized = true;
          state.review.canEdit = false; state.review.canAuthorize = false;
          return respond({ ok: true, authorized: true, notificationSent: false });
        }
        if (action?.action === 'import_references') return respond({ ok: true, inserted: action.entries.length, unchanged: 0 });
        state.reviewStarted = true;
        if (state.holdReview) await new Promise(resolve => { state.releaseReview = resolve; });
        state.reviewReleased = true;
        return respond(state.review);
      }
      if (url.pathname !== '/api/admin') throw new Error('Unexpected request: ' + url);
      if (url.searchParams.get('view') === 'me') return respond({ actor: { email: 'owner@example.test', role: state.role } });
      if (url.searchParams.get('view') === 'dashboard') return respond({ metrics: { enrolled: 0, active30d: 0, certified: 0, openReviews: 0, educatorRequests: 1 }, recentStudents: [] });
      if (url.searchParams.get('view') === 'student') {
        state.studentStarted = true;
        if (state.holdStudent) await new Promise(resolve => { state.releaseStudent = resolve; });
        return respond(state.detail);
      }
      throw new Error('Unexpected admin view: ' + url);
    };
  }, { ...fixture(), ...changes });
  await page.addScriptTag({ content: widgetScript });
  await page.addScriptTag({ content: mainScript });
  await page.waitForFunction(() => document.getElementById('appShell').style.display === 'grid');
  t.after(async () => { await page.close(); assert.deepEqual(errors, [], 'browser script errors'); });
  return page;
}
async function openReview(page) {
  await page.evaluate(student => openStudent(student, 'student@example.test'), STUDENT);
  await page.locator('[data-er-open]').click();
  await page.waitForSelector('[data-er-notes]');
}
async function assertPrivateCleared(page) {
  assert.equal(await page.locator('#studentDrawer').getAttribute('aria-hidden'), 'true');
  assert.equal(await page.locator('#drawerContent').textContent(), '');
  assert.equal(await page.locator('#drawerEmail').textContent(), '');
  assert.equal(await page.locator('[data-er-workspace]').count(), 0);
  assert.ok(!(await page.content()).includes(PRIVATE_TEXT), 'private evidence is removed from DOM');
}

browserTest('sign out removes private educator DOM and renders stored safety evidence without executing answer markup', async t => {
  const page = await harness(t);
  await openReview(page);
  const content = await page.locator('[data-er-workspace]').textContent();
  assert.match(content, /Critical safety domains · Review required/);
  assert.match(content, /explicit unsafe reasoning recorded/);
  assert.match(content, /Synthetic unsafe quotation/);
  assert.match(content, /PRIVATE-SYNTHETIC-EDUCATOR-EVIDENCE/);
  assert.equal(await page.locator('[data-er-workspace] img').count(), 0);
  assert.equal(await page.evaluate(() => window.privateAnswerExecuted), undefined);
  await page.evaluate(() => document.getElementById('signOutBtn').click());
  await assertPrivateCleared(page);
});

browserTest('a student-detail request in flight cannot repopulate the drawer after sign out', async t => {
  const page = await harness(t, { holdStudent: true });
  await page.evaluate(student => { window.__pendingStudent = openStudent(student, 'student@example.test'); }, STUDENT);
  await page.waitForFunction(() => window.__mock.studentStarted);
  await page.evaluate(() => document.getElementById('signOutBtn').click());
  await page.evaluate(async () => { window.__mock.releaseStudent(); await window.__pendingStudent; });
  await assertPrivateCleared(page);
});

browserTest('a private-review request in flight cannot repopulate the drawer after sign out', async t => {
  const page = await harness(t, { holdReview: true });
  await page.evaluate(student => openStudent(student, 'student@example.test'), STUDENT);
  await page.locator('[data-er-open]').click();
  await page.waitForFunction(() => window.__mock.reviewStarted);
  await page.evaluate(() => document.getElementById('signOutBtn').click());
  await page.evaluate(() => { window.__mock.releaseReview(); });
  await page.waitForFunction(() => window.__mock.reviewReleased);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
  await assertPrivateCleared(page);
});

browserTest('owner-to-support role change and authorization failure clear previously loaded private content', async t => {
  const page = await harness(t);
  await openReview(page);
  await page.evaluate(async () => { window.__mock.role = 'support'; await verifyAdmin(); });
  await assertPrivateCleared(page);
  await page.evaluate(student => openStudent(student, 'student@example.test'), STUDENT);
  assert.equal(await page.locator('[data-er-open]').count(), 0, 'support role does not mount private review');
  await page.evaluate(async () => { window.__mock.role = 'owner'; await verifyAdmin(); });
  await openReview(page);
  await page.evaluate(async () => { window.__mock.failNext = 403; await verifyAdmin(); });
  await assertPrivateCleared(page);
});

browserTest('dirty notes require saving and attempt four uses a distinct confirmed authorization action', async t => {
  const page = await harness(t);
  await openReview(page);
  await page.locator('[name="teaching"]').fill('Changed synthetic teaching.');
  assert.equal(await page.locator('[data-er-authorize]').isDisabled(), true);
  await page.getByRole('button', { name: 'Save educator notes', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('[data-er-status]')?.textContent.includes('notes saved'));
  let writes = await page.evaluate(() => window.__mock.calls.filter(call => call.action).map(call => call.action));
  assert.deepEqual(writes.map(write => write.action), ['save_review']);
  assert.equal(await page.locator('[data-er-authorize]').isDisabled(), false);
  assert.equal(await page.evaluate(() => window.__mock.review.request.attempt4_authorized), false);
  await page.evaluate(() => { window.confirm = () => false; });
  await page.locator('[data-er-authorize]').click();
  assert.equal(await page.evaluate(() => window.__mock.calls.filter(call => call.action).length), 1);
  await page.evaluate(() => { window.confirm = () => true; });
  await page.locator('[data-er-authorize]').click();
  await page.waitForFunction(() => document.querySelector('[data-er-status]')?.textContent.includes('No email was sent'));
  writes = await page.evaluate(() => window.__mock.calls.filter(call => call.action).map(call => call.action));
  assert.deepEqual(writes.map(write => write.action), ['save_review', 'authorize_attempt4']);
  assert.equal(writes[1].expectedRevision, 2);
  assert.equal(writes[1].confirm, true);
  assert.equal(await page.locator('[data-er-authorize]').count(), 0);
});

browserTest('private reference import requires preview, educator approval and explicit confirmation', async t => {
  const page = await harness(t);
  await openReview(page);
  await page.locator('[data-er-import] > summary').click();
  const entries = [{ item_id: 'TEST-C', part_id: 'TEST-P', assessment_version: 'test-assessment', bank_version: 'test-bank', reference_version: 'synthetic-v1', source_ref: 'test/synthetic', example_answer: 'Synthetic reference example.' }];
  await page.locator('[data-er-reference-file]').setInputFiles({ name: 'synthetic-reference.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ entries })) });
  await page.waitForFunction(() => !document.querySelector('[data-er-reference-reviewed]').disabled);
  assert.match(await page.locator('[data-er-reference-preview]').textContent(), /Synthetic reference example/);
  assert.equal(await page.locator('[data-er-import-submit]').isDisabled(), true);
  await page.locator('[data-er-reference-reviewed]').check();
  await page.evaluate(() => { window.confirm = () => false; });
  await page.locator('[data-er-import-submit]').click();
  assert.equal(await page.evaluate(() => window.__mock.calls.filter(call => call.action).length), 0);
  await page.evaluate(() => { window.confirm = () => true; });
  await page.locator('[data-er-import-submit]').click();
  await page.waitForFunction(() => document.querySelector('[data-er-status]')?.textContent.includes('examples installed'));
  const writes = await page.evaluate(() => window.__mock.calls.filter(call => call.action).map(call => call.action));
  assert.equal(writes.length, 1);
  assert.equal(writes[0].action, 'import_references');
  assert.equal(writes[0].confirm, true);
  assert.deepEqual(writes[0].entries, entries);
});
