// Temporary, read-only production verification following approved PR #170 merge.
// This file exists ONLY on the unmerged verification branch, never production.
// No credentials, sign-in, purchases, new student state, or data mutations.
import assert from 'node:assert/strict';

const cases = [
  { base: 'https://aimtrichology.com', path: '/head-spa-certification', status: 200, kind: 'sales' },
  { base: 'https://aimtrichology.com', path: '/enroll', status: 200, kind: 'enroll' },
  { base: 'https://aimtrichology.com', path: '/api/course-material?resource=course-app', status: 401, kind: 'private' },
  { base: 'https://aimtrichology.com', path: '/api/course-material?resource=module-02-intake', status: 401, kind: 'private' },
  { base: 'https://aimtrichology.com', path: '/api/course-material?resource=module-08-core-map', status: 401, kind: 'private' },
  { base: 'https://aimtrichology.com', path: '/api/course-material?resource=module-08-extended-map', status: 401, kind: 'private' },
  { base: 'https://aimtrichology.com', path: '/api/course-material?resource=module-09-enhancement-guide', status: 401, kind: 'private' },
  { base: 'https://aimtrichology.com', path: '/api/course-material?resource=module-10-reset', status: 401, kind: 'private' },
  { base: 'https://aimtrichology.com', path: '/api/course-material?resource=module-11-toolkit', status: 401, kind: 'private' },
  { base: 'https://aimtrichology.com', path: '/assets/images/course/module-08/module-08-core-format-service-map.png', status: 401, kind: 'private' },
  { base: 'https://aimtrichology.com', path: '/assets/audio/listen/headspa-mastery/module-08/m8-01.mp3', status: 401, kind: 'private' },
  { base: 'https://aimtrichology.com', path: '/docs/security/paid-content-cutover.md', status: 404, kind: 'internal' },
  { base: 'https://aimtrichology.com', path: '/api/preview-stripe-diagnostic', status: 404, kind: 'removed-diagnostic' },
  { base: 'https://aimtrichology.com', path: '/api/meta-config', status: 200, kind: 'meta' },
  { base: 'https://aimtrichology.com', path: '/api/create-checkout-session', status: 200, kind: 'checkout-get' },
  { base: 'https://aimt-site.pages.dev', path: '/api/course-material?resource=course-app', status: 401, kind: 'private' },
  { base: 'https://aimt-site.pages.dev', path: '/assets/images/course/module-08/module-08-core-format-service-map.png', status: 401, kind: 'private' },
  { base: 'https://aimt-site.pages.dev', path: '/api/preview-stripe-diagnostic', status: 404, kind: 'removed-diagnostic' }
];

async function run(item, i) {
  const url = item.base + item.path;
  const result = await fetch(url, {
    method: 'GET', cache: 'no-store', redirect: 'manual',
    headers: { 'Cache-Control': 'no-cache', Accept: '*/*' },
    signal: AbortSignal.timeout(12000)
  });
  assert.equal(result.status, item.status, `[${i+1}] ${url} expected ${item.status} got ${result.status}`);
  if (item.kind === 'sales') {
    const body = await result.text();
    assert.match(body, /Head Spa Certification Course/i);
    for (const forbidden of ['id="module12Wrap"', 'id="lessonView"', 'const M8_CHAPTERS = [']) {
      assert.ok(!body.includes(forbidden), `Public sales page contains private course marker: ${forbidden}`);
    }
  } else if (item.kind === 'enroll') {
    assert.match(await result.text(), /\$697/);
  } else if (item.kind === 'meta') {
    const config = await result.json();
    assert.equal(config.pixelId, null, 'Meta must remain disabled in production');
  } else if (item.kind === 'checkout-get') {
    assert.equal((await result.text()).trim(), 'GET route working');
  } else if (item.kind === 'private') {
    assert.match(result.headers.get('cache-control') || '', /no-store/i);
    const body = await result.text();
    assert.ok(!body.includes('const M8_CHAPTERS = ['), 'Private lesson leaked into a denied response');
  }
  console.log('PASS', item.base, item.path, 'HTTP', result.status);
}

for (let start = 0; start < cases.length; start += 4) {
  await Promise.all(cases.slice(start, start + 4).map((item, offset) => run(item, start + offset)));
}
console.log(`SUCCESS: ${cases.length} production GET checks passed, no payment, login, or data write.`);
