#!/usr/bin/env node
// AIMT paid-course deployment smoke: public preview GETs only, no credentials,
// cookies, state changes, writes or production test transactions.
import assert from 'node:assert/strict';

const PREVIEW = 'https://review-aimt-security-meta-20.aimt-site.pages.dev';
const origin = new URL(PREVIEW);
assert.equal(origin.protocol, 'https:');
assert.equal(origin.hostname, 'review-aimt-security-meta-20.aimt-site.pages.dev');
const paths = [
  { path: '/head-spa-certification', expected: 200, type: 'sales' },
  { path: '/api/course-material?resource=course-app', expected: 401, type: 'private-course' },
  { path: '/api/course-material?resource=module-02-intake', expected: 401, type: 'private-download-intake' },
  { path: '/api/course-material?resource=module-08-core-map', expected: 401, type: 'private-download-core-map' },
  { path: '/api/course-material?resource=module-08-extended-map', expected: 401, type: 'private-download-extended-map' },
  { path: '/api/course-material?resource=module-09-enhancement-guide', expected: 401, type: 'private-download-enhancement-guide' },
  { path: '/api/course-material?resource=module-10-reset', expected: 401, type: 'private-download-reset' },
  { path: '/api/course-material?resource=module-11-toolkit', expected: 401, type: 'private-download-toolkit' },
  { path: '/assets/images/course/module-02/module-02-head-spa-intake-service-plan-fillable.pdf', expected: 401, type: 'private-original-pdf' },
  { path: '/assets/images/course/module-08/module-08-core-format-service-map.png', expected: 401, type: 'private-image' },
  { path: '/assets/images/course/module-09/AIMT-Head-Spa-Enhancement-Strategy-Guide.pdf', expected: 401, type: 'private-original-enhancement-pdf' },
  { path: '/assets/audio/listen/headspa-mastery/module-08/m8-01.mp3', expected: 401, type: 'private-audio' },
  { path: '/assets/audio/listen/headspa-mastery/module-12/m12-01.mp3', expected: 401, type: 'private-audio-exam' },
  { path: '/docs/security/paid-content-cutover.md', expected: 404, type: 'internal-doc' },
  { path: '/supabase/migrations/20261119_aimt_private_paid_content_bucket.sql', expected: 404, type: 'internal-migration' },
  { path: '/assets/images/course/module-06/module-06-dry-scalp-vs-dandruff-illustration.webp', expected: 302, type: 'approved-education-alias' },
  { path: '/assets/images/education/dry-scalp-vs-dandruff-illustration.webp', expected: 200, type: 'public-education' }
];
for (const item of paths) {
  const response = await fetch(origin.origin + item.path, {
    method: 'GET',
    cache: 'no-store',
    redirect: 'manual',
    signal: AbortSignal.timeout(15000),
    headers: { 'Cache-Control': 'no-cache', 'Accept': '*/*' }
  });
  assert.equal(response.status, item.expected,
    `${item.type} expected ${item.expected}; received ${response.status} for ${item.path}`);
  const mime = response.headers.get('content-type') || '';
  if (item.type === 'sales') {
    const html = await response.text();
    assert.match(html, /id="landingPage"/, 'public sales content stays visible');
    for (const paid of ['id="module12Wrap"', 'id="lessonView"', 'const M8_CHAPTERS = [']) {
      assert.ok(!html.includes(paid), 'paid course content leaked into public sales page: ' + paid);
    }
  }
  if (item.type === 'approved-education-alias') {
    assert.equal(response.headers.get('location'), '/assets/images/education/dry-scalp-vs-dandruff-illustration.webp');
  }
  if (item.type === 'public-education') {
    assert.match(mime, /image\/webp/i, 'approved public illustration must remain an image');
  }
  if (item.type.startsWith('private-')) {
    const cache = response.headers.get('cache-control') || '';
    assert.match(cache, /no-store/i, 'private material refusal must not be cached');
    const text = await response.text();
    assert.ok(!/<!DOCTYPE html>\s*<html/i.test(text) || item.type === 'private-course',
      'private media unexpectedly served an HTML fallback');
  }
  console.log(`PASS ${item.type}: HTTP ${response.status}`);
}
console.log(`Preview anonymous access smoke: all ${paths.length} checks passed; no credential was used.`);

// TEMPORARY PR #170 Preview-only read-only diagnostic. This checks which
// Stripe account the *deployed* secret key reaches; it cannot charge a card.
// Poll briefly because GitHub CI and Cloudflare's Preview deployment run
// independently on the same pull request.
let diagnostic = null;
for (let attempt = 0; attempt < 13; attempt++) {
  const result = await fetch(origin.origin + '/api/preview-stripe-diagnostic', {
    cache: 'no-store', redirect: 'manual',
    signal: AbortSignal.timeout(12000),
    headers: { 'Cache-Control': 'no-cache', Accept: 'application/json' }
  });
  if (result.status === 404) {
    if (attempt === 12) throw Error('Preview diagnostic has not been deployed after 60 seconds');
    await new Promise(resolve => setTimeout(resolve, 5000));
    continue;
  }
  assert.equal(result.status, 200, 'Preview diagnostic HTTP status');
  diagnostic = await result.json();
  break;
}
assert.equal(diagnostic.previewOnly, true);
console.log('Preview Stripe account diagnostic (no keys/account IDs): ' + JSON.stringify(diagnostic));
assert.equal(diagnostic.secretMode, 'test', 'Preview Stripe secret key must be a TEST key');
assert.equal(diagnostic.publishableMode, 'test', 'Preview Stripe publishable key must be a TEST key');
assert.equal(diagnostic.priceBindingCorrect, true, 'Preview $697 Price binding');
assert.equal(diagnostic.accountMatchesSandbox, true, 'Preview Stripe secret must authenticate to AIMT sandbox account');
assert.equal(diagnostic.priceAccessible, true, 'Preview Stripe secret must be allowed to read configured $697 Sandbox Price');
console.log('PASS: Preview Stripe secret, account, publishable key mode, and $697 price are aligned.');

