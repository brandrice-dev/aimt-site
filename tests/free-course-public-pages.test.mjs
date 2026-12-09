import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PUBLIC_FREE_COURSE_PAGES, servePublicFreeCourse } from '../functions/_lib/free-courses/public-pages.mjs';
import { onRequest as catchAll } from '../functions/[[path]].js';
const origin = 'https://docs-glp1-course-authoring.aimt-site.pages.dev';
const html = '<!doctype html><html><head><title>Free Course | AIMT</title></head><body>Course</body></html>';
const asset = () => new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'set-cookie': 'secret=1' } });
function fixture(response = asset) { const calls = []; return { calls, env: { ASSETS: { fetch: async request => { calls.push(request); return response(request); } } } }; }
test('only the six exact pages read assets; paid/internal/lookalike paths stay with default-deny', async () => {
  for (const slug of PUBLIC_FREE_COURSE_PAGES) {
    const { env, calls } = fixture(); const res = await servePublicFreeCourse(new Request(`${origin}/${slug}`), env);
    assert.equal(res.status, 200); assert.equal(calls[0].url, `${origin}/${slug}`);
  }
  for (const path of ['/headspa-mastery', '/docs/private.html', '/tests/x.html', '/assets/images/course/module-1/private.png', '/glp1-hair-shift-private.md', '/glp1-hair-shift/extra', '/%67lp1-hair-shift', '/glp1-hair-shift.html/extra', '/unknown']) {
    const { env, calls } = fixture(); assert.equal(await servePublicFreeCourse(new Request(origin + path), env), null, path); assert.equal(calls.length, 0);
  }
});
test('clean URL redirects are fixed, preserve query, and never fetch an old pilot', async () => {
  for (const [from, to] of [['glp1-hair-shift.html', 'glp1-hair-shift'], ['glp1-hair-shift/', 'glp1-hair-shift'], ['head-spa-accelerator-pilot', 'head-spa-launch-accelerator'], ['head-spa-scope-finder-pilot.html', 'head-spa-scope-finder']]) {
    const { env, calls } = fixture(); const res = await servePublicFreeCourse(new Request(`${origin}/${from}?utm_source=qa`), env);
    assert.equal(res.status, 308); assert.equal(res.headers.get('location'), `/${to}?utm_source=qa`); assert.equal(calls.length, 0);
  }
});
test('strips request credentials and upstream cookies, and marks previews noindex', async () => {
  const { env, calls } = fixture(); const res = await servePublicFreeCourse(new Request(`${origin}/glp1-hair-shift?file=/docs/private`, { headers: { Cookie: 'secret=1', Authorization: 'Bearer secret' } }), env);
  assert.equal(calls[0].url, `${origin}/glp1-hair-shift`); assert.equal(calls[0].headers.get('cookie'), null); assert.equal(calls[0].headers.get('authorization'), null);
  assert.equal(calls[0].redirect, 'manual'); assert.equal(res.headers.get('set-cookie'), null); assert.equal(res.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.equal(res.headers.get('cache-control'), 'no-store');
});
test('HEAD returns no body and POST does not read assets', async () => {
  const { env, calls } = fixture(); const res = await servePublicFreeCourse(new Request(`${origin}/glp1-hair-shift`, { method: 'HEAD' }), env);
  assert.equal(res.status, 200); assert.equal(await res.text(), ''); assert.equal(calls.length, 1);
  assert.equal((await servePublicFreeCourse(new Request(`${origin}/glp1-hair-shift`, { method: 'POST' }), env)).status, 405); assert.equal(calls.length, 1);
});
test('upstream failures, redirects, wrong documents and body errors fail closed', async () => {
  const broken = [() => new Response('secret', { status: 404 }), () => new Response('secret', { status: 302, headers: { Location: '/docs/private' } }), () => new Response('{}', { headers: { 'content-type': 'application/json' } }), () => new Response('<!doctype html><html><head><title>Not found | AIMT</title></head></html>', { headers: { 'content-type': 'text/html' } }), () => new Response('<title>AIMT</title>', { headers: { 'content-type': 'text/html' } }), () => { throw new Error('private detail'); }];
  for (const respond of broken) { const { env } = fixture(respond); const res = await servePublicFreeCourse(new Request(`${origin}/glp1-hair-shift`), env); assert.equal(res.status, 503); assert.doesNotMatch(await res.text(), /private detail|secret|docs/); }
});
test('routing budget stays under 100 without a broad assets exemption', async () => {
  const routes = JSON.parse(await readFile(new URL('../_routes.json', import.meta.url), 'utf8'));
  assert.ok(routes.include.length + routes.exclude.length <= 100);
  assert.ok(!routes.exclude.includes('/assets/*'));
  assert.ok(routes.exclude.includes('/assets/downloads/free-courses/glp1-client-conversation-guide.pdf'));
  for (const slug of PUBLIC_FREE_COURSE_PAGES) assert.ok(!routes.exclude.includes(`/${slug}`));
  const catchAll = await readFile(new URL('../functions/[[path]].js', import.meta.url), 'utf8');
  assert.match(catchAll, /servePublicFreeCourse\(request, env\)/); assert.match(catchAll, /status: 404/);
});
test('runtime catch-all serves the six exact pages and keeps all other unhandled paths at 404', async () => {
  for (const slug of PUBLIC_FREE_COURSE_PAGES) {
    const { env, calls } = fixture();
    const res = await catchAll({ request: new Request(`${origin}/${slug}`), env });
    assert.equal(res.status, 200); assert.equal(await res.text(), html);
    assert.equal(calls.length, 1); assert.equal(calls[0].url, `${origin}/${slug}`);
  }
  for (const path of ['/docs/private.html', '/functions/_lib/free-courses/access.mjs', '/supabase/migrations/private.sql', '/assets/images/course/module-1/private.png', '/assets/audio/listen/headspa-mastery/module-01/private.mp3', '/assets/downloads/paid-file.pdf', '/glp1-hair-shift-private.html']) {
    const calls = [];
    const env = { ASSETS: { fetch: async target => { calls.push(String(target.url || target)); return asset(); } } };
    const res = await catchAll({ request: new Request(origin + path), env });
    assert.equal(res.status, 404, path); assert.deepEqual(calls, [`${origin}/404`]);
    assert.equal(res.headers.get('x-robots-tag'), 'noindex');
  }
});
test('runtime catch-all keeps HEAD bodyless and never fetches for non-GET methods', async () => {
  const { env, calls } = fixture();
  const res = await catchAll({ request: new Request(`${origin}/glp1-hair-shift`, { method: 'HEAD' }), env });
  assert.equal(res.status, 200); assert.equal(await res.text(), '');
  const before = calls.length;
  for (const path of ['/glp1-hair-shift', '/docs/private.html']) {
    for (const method of ['POST', 'PUT', 'DELETE', 'OPTIONS']) {
      const response = await catchAll({ request: new Request(origin + path, { method }), env });
      assert.equal(response.status, 405); assert.equal(response.headers.get('Allow'), 'GET, HEAD');
    }
  }
  assert.equal(calls.length, before);
});
