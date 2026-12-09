// Local browser behavior tests. All authentication, data and HTTP are mocked;
// this harness cannot contact a live admin or Supabase service.
// Optional runtime, without adding a website dependency:
// AIMT_CHROMIUM_EXECUTABLE=/usr/bin/chromium node --test tests/educator-review-ui.test.mjs
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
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
const ATTEMPT = '33333333-3333-4333-8333-333333333333';
const PRIVATE_TEXT = 'PRIVATE-SYNTHETIC-EDUCATOR-EVIDENCE';
function fixture() {
  return {
    role: 'owner', signedOut: false, calls: [],
    detail: { student: { userId: STUDENT, email: 'student@example.test', name: 'Synthetic Student', accountCreated: true }, attempts: [], entitlements: [], reviews: [], remediation: [], educatorRequests: [{ id: REQUEST, status: 'requested' }] },
    review: {
      request: { id: REQUEST, attempt_id: ATTEMPT, attempt4_authorized: false },
      review: { revision: 1, review: { sessionCompleted: true, sessionAt: '2026-01-01T12:00:00Z', independentDemonstration: PRIVATE_TEXT, gaps: '', teaching: 'Synthetic teaching.', reviewPlan: 'Synthetic review.', decision: 'ready_for_attempt4' } },
      canEdit: true, canAuthorize: true, authorizationIssue: null, canPreviewCorrection: false,
      correctionIssue: 'Save a completed check-in ready for result correction before previewing.', resultCorrection: null,
      attempts: [{
        id: ATTEMPT,
        attemptNumber: 3, decision: 'not_yet_passed', scores: { knowledge: .9, applied: .6, interview: .9, overall: .8 }, bankVersion: 'synthetic-bank',
        criticalDomains: [{ domainId: 'synthetic_safety', cleared: false, failureType: 'explicit_unsafe_reasoning', triggeringEvidence: [{ itemId: 'TEST-C', explicitUnsafe: true }] }],
        knowledge: [], interviews: [],
        cases: [{ id: 'TEST-C', score: .5, scenario: 'Synthetic scenario.', evidenceAvailable: true, parts: [{ id: 'TEST-P', type: 'structured-short-response', prompt: 'Synthetic prompt.', responseText: PRIVATE_TEXT + '<img src=x onerror="window.privateAnswerExecuted=true">', expectedAnswer: null, rubric: { criteria: [{ points: 2, description: 'Synthetic criterion.' }] } }], gradingEvidence: { partResults: [{ partId: 'TEST-P', explicitUnsafe: true, unsafeEvidenceQuote: 'Synthetic unsafe quotation.', criterionResults: [{ criterionId: 'c1', points: 1, maxPoints: 2, description: 'Synthetic criterion.', reason: 'Synthetic saved explanation.', evidenceQuote: 'Synthetic quotation.' }] }] } }],
      }],
    },
  };
}

function correctionFixture() {
  const state = fixture();
  state.review.review.review.decision = 'ready_for_result_correction';
  state.review.canAuthorize = false;
  state.review.canPreviewCorrection = true;
  state.review.authorizationIssue = 'The saved review is for a result correction.';
  state.review.correctionIssue = null;
  state.review.attempts[0].criticalDomains = ['D1', 'D2', 'D3', 'D4'].map(domainId => ({ domainId, cleared: true }));
  state.review.attempts[0].scores = { knowledge: .9, applied: .65, interview: .85, overall: .815 };
  state.detail.attempts = [{ id: ATTEMPT, attempt_number: 3, status: 'scored', certification_decision: 'not_yet_passed', knowledge_score: .9, applied_cases_score: .65, interview_score: .85, overall_score: .815 }];
  state.correctionPreview = {
    fingerprint: 'synthetic-preview-1', policy: 'synthetic-correction-policy', attemptId: ATTEMPT, attemptNumber: 3, reviewRevision: 1,
    originalScores: { ...state.review.attempts[0].scores }, correctedScores: { knowledge: .9, applied: .82, interview: .85, overall: .866 },
    cases: [{ id: 'TEST-C', originalScore: .5, correctedScore: .8, writtenScorePreserved: true }],
    gates: [
      { id: 'knowledge', label: 'Knowledge', passed: true, score: .9, minimum: .75 },
      { id: 'appliedCases', label: 'Applied cases', passed: true, score: .82, minimum: .75 },
      { id: 'interview', label: 'Interview', passed: true, score: .85, minimum: .8 },
      { id: 'overall', label: 'Overall', passed: true, score: .866, minimum: .8 },
      { id: 'criticalDomains', label: 'Critical safety domains', passed: true },
    ], eligible: true, issue: null,
  };
  return state;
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
          state.review.canAuthorize = action.review.decision === 'ready_for_attempt4' && action.review.sessionCompleted;
          state.review.canPreviewCorrection = action.review.decision === 'ready_for_result_correction' && action.review.sessionCompleted;
          return respond({ ok: true, authorized: false });
        }
        if (action?.action === 'authorize_attempt4') {
          state.review.request.attempt4_authorized = true;
          state.review.canEdit = false; state.review.canAuthorize = false;
          return respond({ ok: true, authorized: true, notificationSent: false });
        }
        if (action?.action === 'import_references') return respond({ ok: true, inserted: action.entries.length, unchanged: 0 });
        if (action?.action === 'preview_result_correction') {
          state.previewStarted = true;
          if (state.holdPreview) await new Promise(resolve => { state.releasePreview = resolve; });
          state.previewReleased = true;
          if (state.failPreview) return respond({ error: 'Synthetic stale preview.' }, state.failPreview);
          const preview = { ...state.correctionPreview, reviewRevision: state.review.review.revision, fingerprint: 'synthetic-preview-' + state.review.review.revision };
          state.lastPreview = preview;
          return respond({ ok: true, preview });
        }
        if (action?.action === 'approve_reviewed_result') {
          state.approvalStarted = true;
          if (state.holdApproval) await new Promise(resolve => { state.releaseApproval = resolve; });
          state.approvalReleased = true;
          if (state.failApproval) return respond({ error: 'Synthetic stale approval. Reload the saved review.' }, state.failApproval);
          const preview = state.lastPreview;
          state.review.resultCorrection = { id: 'synthetic-correction-id', policy: preview.policy, attemptId: preview.attemptId, attemptNumber: 3,
            approvedAt: '2026-01-02T12:00:00Z', approvedBy: 'owner@example.test', reason: action.reason,
            originalScores: preview.originalScores, correctedScores: preview.correctedScores, cases: preview.cases };
          state.review.canEdit = false; state.review.canAuthorize = false; state.review.canPreviewCorrection = false;
          state.review.review.revision++;
          state.review.attempts[0].scores = { ...preview.correctedScores };
          state.review.attempts[0].decision = 'pass';
          Object.assign(state.detail.attempts[0], { certification_decision: 'pass', knowledge_score: preview.correctedScores.knowledge, applied_cases_score: preview.correctedScores.applied, interview_score: preview.correctedScores.interview, overall_score: preview.correctedScores.overall });
          state.detail.certificateIssuance = { needed: true, nameResolved: true };
          return respond({ ok: true, resultCorrection: state.review.resultCorrection });
        }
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
  assert.match(await page.locator('[data-er-notes]').textContent(), /Authorizing attempt four requires a completed live-video remediation session/);
  assert.match(await page.locator('[data-er-workspace]').textContent(), /Result recorded/);
  await page.locator('[name="teaching"]').fill('Changed synthetic teaching.');
  assert.equal(await page.locator('[data-er-authorize]').isDisabled(), true);
  await page.getByRole('button', { name: 'Save educator notes', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('[data-er-status]')?.textContent.includes('notes saved'));
  let writes = await page.evaluate(() => window.__mock.calls.filter(call => call.action).map(call => call.action));
  assert.deepEqual(writes.map(write => write.action), ['save_review']);
  assert.equal(await page.locator('[data-er-authorize]').isDisabled(), false);
  assert.equal(await page.evaluate(() => window.__mock.review.request.attempt4_authorized), false);
  await page.evaluate(() => { window.confirm = message => { window.__attempt4Confirmation = message; return false; }; });
  await page.locator('[data-er-authorize]').click();
  assert.match(await page.evaluate(() => window.__attempt4Confirmation), /completed live-video remediation session/);
  assert.match(await page.evaluate(() => window.__attempt4Confirmation), /phone scoring-review check-in does not meet this retake requirement/);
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

async function previewCorrection(page) {
  await page.locator('[data-er-preview-correction]').click();
  await page.waitForSelector('[data-er-correction-preview] [data-er-score-comparison]');
}

browserTest('a correction requires a saved completed check-in and remains separate from attempt four', async t => {
  const page = await harness(t, { ...fixture(), correctionPreview: correctionFixture().correctionPreview });
  await openReview(page);
  assert.equal(await page.locator('[data-er-preview-correction]').isDisabled(), true);
  await page.locator('[name="decision"]').selectOption('ready_for_result_correction');
  assert.equal(await page.locator('[data-er-preview-correction]').isDisabled(), true);
  assert.equal(await page.locator('[data-er-authorize]').isDisabled(), true);
  await page.getByRole('button', { name: 'Save educator notes', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('[data-er-status]')?.textContent.includes('notes saved'));
  assert.equal(await page.locator('[data-er-preview-correction]').isDisabled(), false);
  assert.equal(await page.locator('[data-er-authorize]').isDisabled(), true);
  await previewCorrection(page);
  assert.equal(await page.locator('[data-er-gate]').count(), 5);
  assert.equal(await page.locator('[data-er-approve-correction]').isDisabled(), true);
  const calls = await page.evaluate(() => window.__mock.calls.filter(call => call.action).map(call => call.action));
  assert.deepEqual(calls.map(call => call.action), ['save_review', 'preview_result_correction']);
  assert.equal(calls[1].expectedRevision, 2);
});

browserTest('the correction comparison shows near-threshold failure without rounding it into a visual pass', async t => {
  const state = correctionFixture();
  state.correctionPreview.correctedScores.applied = .7499999999;
  state.correctionPreview.gates[1] = { id: 'appliedCases', label: 'Applied cases', passed: false, score: .7499999999, minimum: .75 };
  state.correctionPreview.eligible = false;
  state.correctionPreview.issue = 'Applied cases remain below the required minimum.';
  const page = await harness(t, state);
  await openReview(page);
  await previewCorrection(page);
  const applied = page.locator('[data-er-score="applied"]');
  assert.equal(await applied.locator('td').last().textContent(), '< 75.00%');
  assert.match(await applied.locator('td').last().locator('span').getAttribute('title'), /74\.999/);
  assert.match(await page.locator('[data-er-gate="appliedCases"]').textContent(), /Not met/);
  assert.match(await page.locator('[data-er-correction-preview]').textContent(), /Applied cases remain below/);
  assert.equal(await page.locator('[data-er-correction-approval]').isVisible(), false);
  assert.equal(await page.evaluate(() => window.__mock.calls.some(call => call.action?.action === 'approve_reviewed_result')), false);
});

browserTest('a missing certification gate cannot enable approval even if the preview is marked eligible', async t => {
  const state = correctionFixture();
  state.correctionPreview.gates.pop();
  const page = await harness(t, state);
  await openReview(page);
  await previewCorrection(page);
  assert.match(await page.locator('[data-er-gate="criticalDomains"]').textContent(), /Not met/);
  assert.equal(await page.locator('[data-er-correction-approval]').isVisible(), false);
});

browserTest('notes edits invalidate a reviewed-result preview and saving requires a fresh preview', async t => {
  const page = await harness(t, correctionFixture());
  await openReview(page);
  await previewCorrection(page);
  await page.locator('[name="correctionReason"]').fill('A documented synthetic scoring defect has been reviewed.');
  assert.equal(await page.locator('[data-er-approve-correction]').isDisabled(), false);
  await page.locator('[name="teaching"]').fill('Additional synthetic clarification.');
  assert.equal(await page.locator('[data-er-correction-preview]').textContent(), '');
  assert.equal(await page.locator('[data-er-correction-approval]').isVisible(), false);
  assert.equal(await page.locator('[data-er-preview-correction]').isDisabled(), true);
  await page.getByRole('button', { name: 'Save educator notes', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('[data-er-status]')?.textContent.includes('notes saved'));
  assert.equal(await page.locator('[data-er-correction-preview]').textContent(), '');
  assert.equal(await page.locator('[data-er-correction-approval]').isVisible(), false);
  await previewCorrection(page);
  const previews = await page.evaluate(() => window.__mock.calls.filter(call => call.action?.action === 'preview_result_correction').map(call => call.action.expectedRevision));
  assert.deepEqual(previews, [1, 2]);
  assert.equal(await page.locator('[name="correctionReason"]').inputValue(), '');
});

browserTest('approval sends only the reviewed identity, fingerprint and reason, then reloads the certificate action and preserved correction', async t => {
  const state = correctionFixture();
  state.correctionPreview.policy = 'synthetic-policy<img src=x onerror="window.correctionMarkupExecuted=true">';
  const page = await harness(t, state);
  await openReview(page);
  await previewCorrection(page);
  const reason = 'Documented synthetic scoring correction.<img src=x onerror="window.correctionMarkupExecuted=true">';
  await page.locator('[name="correctionReason"]').fill(reason);
  await page.evaluate(() => { window.confirm = message => { window.__correctionConfirmation = message; return false; }; });
  await page.locator('[data-er-approve-correction]').click();
  assert.equal(await page.evaluate(() => window.__mock.calls.some(call => call.action?.action === 'approve_reviewed_result')), false);
  assert.match(await page.evaluate(() => window.__correctionConfirmation), /Synthetic Student/);
  assert.match(await page.evaluate(() => window.__correctionConfirmation), /Applied cases: 65% → 82%/);
  assert.match(await page.evaluate(() => window.__correctionConfirmation), /All five certification requirements are met/);
  await page.evaluate(() => { window.confirm = () => true; });
  await page.locator('[data-er-approve-correction]').click();
  await page.waitForSelector('[data-er-correction-record]');
  await page.waitForSelector('[data-issue-cert]');
  await page.waitForFunction(() => document.querySelector('[data-er-correction-record]') && document.querySelector('[data-er-notes]'));
  const writes = await page.evaluate(() => window.__mock.calls.filter(call => call.action).map(call => call.action));
  assert.deepEqual(writes.map(write => write.action), ['preview_result_correction', 'approve_reviewed_result']);
  assert.deepEqual(writes[1], { action: 'approve_reviewed_result', userId: STUDENT, requestId: REQUEST, courseSlug: 'headspa-mastery', expectedRevision: 1, previewFingerprint: 'synthetic-preview-1', reason, confirm: true });
  assert.match(await page.locator('[data-er-correction-record]').textContent(), /owner@example\.test/);
  assert.match(await page.locator('[data-er-correction-record]').textContent(), /Documented synthetic scoring correction/);
  assert.match(await page.locator('[data-er-workspace]').textContent(), /TEST-C · Original case score 50\.0%/);
  assert.equal(await page.locator('[data-er-correction-record] [data-er-score="applied"] td').last().textContent(), '82.00%');
  assert.equal(await page.locator('[name="teaching"]').isDisabled(), true);
  assert.equal(await page.locator('[data-er-authorize]').count(), 0);
  assert.equal(await page.locator('[data-er-approve-correction]').count(), 0);
  assert.equal(await page.locator('[data-er-workspace] img').count(), 0);
  assert.equal(await page.evaluate(() => window.correctionMarkupExecuted), undefined);
  assert.match(await page.locator('[data-cert-state="pass-not-issued"]').textContent(), /Certificate issuance is pending/);
  assert.equal(await page.evaluate(() => window.__mock.calls.some(call => call.action?.action === 'issue_certificate')), false);
});

browserTest('failed preview and stale approval clear the comparison and require a reload', async t => {
  const page = await harness(t, { ...correctionFixture(), failPreview: 409 });
  await openReview(page);
  await page.locator('[data-er-preview-correction]').click();
  await page.waitForFunction(() => document.querySelector('[data-er-status]')?.textContent.includes('Synthetic stale preview'));
  assert.equal(await page.locator('[data-er-preview-correction]').isDisabled(), true);
  assert.equal(await page.locator('[data-er-correction-preview]').textContent(), '');
  await page.evaluate(() => { window.__mock.failPreview = null; });
  await page.locator('[data-er-reload]').click();
  await page.waitForFunction(() => document.querySelector('[data-er-status]')?.textContent.includes('Saved review reloaded'));
  await previewCorrection(page);
  await page.locator('[name="correctionReason"]').fill('Synthetic documented correction.');
  await page.evaluate(() => { window.__mock.failApproval = 409; });
  await page.locator('[data-er-approve-correction]').click();
  await page.waitForFunction(() => document.querySelector('[data-er-status]')?.textContent.includes('Synthetic stale approval'));
  assert.equal(await page.locator('[data-er-correction-preview]').textContent(), '');
  assert.equal(await page.locator('[data-er-preview-correction]').isDisabled(), true);
  assert.equal(await page.locator('[data-er-correction-approval]').isVisible(), false);
  assert.equal(await page.locator('[data-issue-cert]').count(), 0);
  assert.equal(await page.evaluate(() => window.__mock.calls.filter(call => call.action?.action === 'approve_reviewed_result').length), 1);
});

browserTest('in-flight preview and approval lock edits and reject duplicate actions', async t => {
  const page = await harness(t, { ...correctionFixture(), holdPreview: true, holdApproval: true });
  await openReview(page);
  await page.locator('[data-er-preview-correction]').click();
  await page.waitForFunction(() => window.__mock.previewStarted);
  assert.equal(await page.locator('[name="teaching"]').isDisabled(), true);
  assert.equal(await page.locator('[data-er-open]').isDisabled(), true);
  assert.equal(await page.locator('[data-er-reload]').isDisabled(), true);
  await page.evaluate(() => document.querySelector('[data-er-preview-correction]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  assert.equal(await page.evaluate(() => window.__mock.calls.filter(call => call.action?.action === 'preview_result_correction').length), 1);
  await page.evaluate(() => { window.__mock.releasePreview(); });
  await page.waitForSelector('[data-er-correction-preview] [data-er-score-comparison]');
  await page.locator('[name="correctionReason"]').fill('Synthetic documented correction.');
  await page.locator('[data-er-approve-correction]').click();
  await page.waitForFunction(() => window.__mock.approvalStarted);
  assert.equal(await page.locator('[name="correctionReason"]').isDisabled(), true);
  assert.equal(await page.locator('[name="decision"]').isDisabled(), true);
  await page.evaluate(() => document.querySelector('[data-er-correction-approval]').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  assert.equal(await page.evaluate(() => window.__mock.calls.filter(call => call.action?.action === 'approve_reviewed_result').length), 1);
  await page.evaluate(() => { window.__mock.releaseApproval(); });
  await page.waitForSelector('[data-issue-cert]');
});

browserTest('a late correction preview cannot restore private evidence after sign out', async t => {
  const page = await harness(t, { ...correctionFixture(), holdPreview: true });
  await openReview(page);
  await page.locator('[data-er-preview-correction]').click();
  await page.waitForFunction(() => window.__mock.previewStarted);
  await page.evaluate(() => document.getElementById('signOutBtn').click());
  await page.evaluate(() => { window.__mock.releasePreview(); });
  await page.waitForFunction(() => window.__mock.previewReleased);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
  await assertPrivateCleared(page);
});

browserTest('a late approval cannot reload the private student record after sign out', async t => {
  const page = await harness(t, { ...correctionFixture(), holdApproval: true });
  await openReview(page);
  await previewCorrection(page);
  await page.locator('[name="correctionReason"]').fill('Synthetic documented correction.');
  await page.locator('[data-er-approve-correction]').click();
  await page.waitForFunction(() => window.__mock.approvalStarted);
  const readsBefore = await page.evaluate(() => window.__mock.calls.filter(call => !call.action).length);
  await page.evaluate(() => document.getElementById('signOutBtn').click());
  await page.evaluate(() => { window.__mock.releaseApproval(); });
  await page.waitForFunction(() => window.__mock.approvalReleased);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
  await assertPrivateCleared(page);
  assert.equal(await page.evaluate(() => window.__mock.calls.filter(call => !call.action).length), readsBefore, 'the late approval starts no private reload');
});

browserTest('reviewed-result comparisons fit desktop and phone widths', async t => {
  for (const width of [390, 1440]) {
    const page = await harness(t, correctionFixture());
    await page.setViewportSize({ width, height: 960 });
    await openReview(page);
    await previewCorrection(page);
    await page.locator('[name="correctionReason"]').fill('Synthetic reviewed scoring correction after the completed check-in.');
    assert.equal(await page.locator('[data-er-gate]').count(), 5);
    const bounds = await page.locator('[data-er-correction]').evaluate(panel => {
      const nodes = [panel, ...panel.querySelectorAll('table, textarea, button')];
      return nodes.map(node => ({ width: innerWidth, left: node.getBoundingClientRect().left, right: node.getBoundingClientRect().right, scrollWidth: node.scrollWidth, clientWidth: node.clientWidth }));
    });
    assert.ok(bounds.every(rect => rect.left >= -1 && rect.right <= rect.width + 1 && rect.scrollWidth <= rect.clientWidth + 1), JSON.stringify(bounds));
    if (process.env.AIMT_UI_SCREENSHOT_DIR) {
      await mkdir(process.env.AIMT_UI_SCREENSHOT_DIR, { recursive: true });
      await page.locator('[data-er-correction]').evaluate(panel => panel.scrollIntoView({ block: 'start' }));
      await page.screenshot({ path: join(process.env.AIMT_UI_SCREENSHOT_DIR, 'reviewed-result-' + width + '.png') });
      await page.locator('[data-er-approve-correction]').scrollIntoViewIfNeeded();
      await page.screenshot({ path: join(process.env.AIMT_UI_SCREENSHOT_DIR, 'reviewed-result-' + width + '-approval.png') });
    }
  }
});
