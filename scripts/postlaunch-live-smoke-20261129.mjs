#!/usr/bin/env node
/* One-time post-merge AIMT production verification (GET only, no credentials,
   real payments, mutations, account access or test transaction). Unmerged PR. */
import assert from 'node:assert/strict';

const base = 'https://aimtrichology.com';
async function get(path, expectedStatus=200) {
  const res = await fetch(base + path, {
    method:'GET', cache:'no-store', redirect:'manual',
    headers:{'Cache-Control':'no-cache','Accept':'*/*'},
    signal:AbortSignal.timeout(15000)
  });
  assert.equal(res.status,expectedStatus,`${path}: expected HTTP ${expectedStatus}; got ${res.status}`);
  return res;
}
const [terms, privacy, courses, success, polish, meta, privateCourse] = await Promise.all([
 get('/terms'), get('/privacy'), get('/courses'), get('/success'),
 get('/assets/css/aimt-public-polish.css?v=1'),
 get('/api/meta-config'), get('/api/course-material?resource=course-app',401)
]);
const [termsHtml, privacyHtml, coursesHtml, successHtml, css, metaConfig] = await Promise.all([
 terms.text(), privacy.text(), courses.text(), success.text(), polish.text(), meta.json()
]);
assert.match(termsHtml,/Last updated: November 29, 2026/);
assert.match(termsHtml,/In certification assessments, Cadence also helps evaluate your responses/);
console.log('PASS Terms assessment disclosure and update date');
assert.match(privacyHtml,/Last updated: November 29, 2026/);
assert.match(privacyHtml,/Assessment conversations and voice input/);
assert.match(privacyHtml,/AIMT receives and stores only the text, not audio/);
console.log('PASS Privacy voice and assessment disclosure');
assert.match(coursesHtml,/Hair Loss &amp; Scalp Certification/);
assert.match(coursesHtml,/referring with confidence when it.s medical/);
assert.doesNotMatch(coursesHtml,/<h3>Hair Loss Specialist<\/h3>/);
console.log('PASS Catalog future-program name');
assert.match(successHtml,/class="card-intro-col"/);
assert.match(successHtml,/student-access-suds\.webp/);
assert.match(successHtml,/Different account signed in\?/);
assert.match(successHtml,/This checkout session does not belong to your account/);
console.log('PASS Post-purchase photo and account-switch messaging');
assert.match(css,/#courseHome \.ch-topbar > \.brand-dash-link\{margin-left:auto/);
console.log('PASS Right-aligned My AIMT navigation stylesheet');
assert.equal(metaConfig.pixelId,null);
console.log('PASS Meta remains disabled');
assert.match(privateCourse.headers.get('cache-control')||'',/no-store/i);
console.log('PASS Private course rejects anonymous access HTTP 401');
console.log('SUCCESS: 7 production GET-only checks passed. No enrollment, purchases or state changes.');
