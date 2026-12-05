import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// The repository uses plain .js Pages Functions without a package.json.
const source = await readFile(new URL('../functions/glp1-design-preview.js', import.meta.url), 'utf8');
const { onRequest } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

const ORIGIN = 'https://docs-glp1-course-authoring.aimt-site.pages.dev';
const PREVIEW_URL = `${ORIGIN}/glp1-design-preview`;
const ASSET_URL = `${ORIGIN}/docs/free-courses/glp1-hair-loss/claude-combined/prototype/glp1-module-1-prototype`;
const HTML = '<!doctype html><html lang="en"><head><title>The GLP-1 Hair Shift · Module 1 Design Preview | AIMT</title></head><body><p>Prototype · Module 1 only</p></body></html>';

function assetResponse(html = HTML, options = {}) {
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' }, ...options });
}

function harness(respond = () => assetResponse()) {
  const calls = [];
  const env = { ASSETS: { fetch: async request => {
    calls.push(request);
    return respond(request);
  } } };
  return { calls, env };
}

function assertPrivatePreviewHeaders(response) {
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('location'), null);
  assert.equal(response.headers.get('set-cookie'), null);
}

test('serves the HTML only through the known authoring-branch preview', async () => {
  const { calls, env } = harness(() => assetResponse(HTML, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=86400',
      'Set-Cookie': 'unwanted=1',
    },
  }));
  const response = await onRequest({ request: new Request(PREVIEW_URL), env });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.equal(await response.text(), HTML);
  assert.equal(calls.length, 1);
  assertPrivatePreviewHeaders(response);
});

test('denies production, other branches, hash deployments and lookalike origins without reading assets', async () => {
  for (const origin of [
    'https://aimtrichology.com',
    'https://www.aimtrichology.com',
    'https://aimt-site.pages.dev',
    'https://another-branch.aimt-site.pages.dev',
    'https://05c5efe1.aimt-site.pages.dev',
    'https://docs-glp1-course-authoring.aimt-site.pages.dev.example.com',
    'http://docs-glp1-course-authoring.aimt-site.pages.dev',
    `${ORIGIN}:8443`,
  ]) {
    const { calls, env } = harness();
    const response = await onRequest({ request: new Request(`${origin}/glp1-design-preview`), env });
    assert.equal(response.status, 404, origin);
    assert.equal(calls.length, 0, origin);
    assertPrivatePreviewHeaders(response);
  }
});

test('accepts the route trailing slash and denies any other path', async () => {
  const { env, calls } = harness();
  assert.equal((await onRequest({ request: new Request(`${PREVIEW_URL}/`), env })).status, 200);
  for (const path of ['/glp1-design-preview.html', '/glp1-design-preview/extra', '/docs/AGENTS.md']) {
    assert.equal((await onRequest({ request: new Request(`${ORIGIN}${path}`), env })).status, 404);
  }
  assert.equal(calls.length, 1);
});

test('rejects other HTTP methods without reading assets', async () => {
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
    const { calls, env } = harness();
    const response = await onRequest({ request: new Request(PREVIEW_URL, { method }), env });
    assert.equal(response.status, 405, method);
    assert.equal(response.headers.get('allow'), 'GET, HEAD');
    assert.equal(calls.length, 0);
    assertPrivatePreviewHeaders(response);
  }
});

test('fetches one fixed pretty asset path regardless of query or incoming credentials', async () => {
  const { calls, env } = harness();
  const response = await onRequest({
    request: new Request(`${PREVIEW_URL}?file=/docs/AGENTS.md&url=https://example.com/private&token=secret`, {
      headers: { Authorization: 'Bearer private-token', Cookie: 'session=private' },
    }),
    env,
  });
  assert.equal(response.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, ASSET_URL);
  assert.equal(calls[0].method, 'GET');
  assert.equal(calls[0].redirect, 'manual');
  assert.equal(calls[0].headers.get('authorization'), null);
  assert.equal(calls[0].headers.get('cookie'), null);
});

test('HEAD validates the same document and returns no response body', async () => {
  const { env, calls } = harness();
  const response = await onRequest({ request: new Request(PREVIEW_URL, { method: 'HEAD' }), env });
  assert.equal(response.status, 200);
  assert.equal(calls[0].method, 'GET');
  assert.equal(await response.text(), '');
  assert.equal(response.headers.get('content-type'), 'text/html; charset=utf-8');
  assertPrivatePreviewHeaders(response);
});

test('HEAD failures also have no body', async () => {
  const { env } = harness(() => assetResponse('private error', { status: 500 }));
  const response = await onRequest({ request: new Request(PREVIEW_URL, { method: 'HEAD' }), env });
  assert.equal(response.status, 503);
  assert.equal(await response.text(), '');
  assertPrivatePreviewHeaders(response);
});

test('upstream errors and redirects return a neutral failure without leaking targets or content', async () => {
  for (const status of [301, 302, 307, 308, 404, 500]) {
    const { env } = harness(() => assetResponse('private upstream details', {
      status,
      headers: { 'Content-Type': 'text/html', Location: '/docs/private-record.html', 'Set-Cookie': 'private=1' },
    }));
    const response = await onRequest({ request: new Request(PREVIEW_URL), env });
    assert.equal(response.status, 503, String(status));
    assert.equal(await response.text(), 'Design preview is temporarily unavailable.');
    assertPrivatePreviewHeaders(response);
  }
});

test('rejects an asset response that already followed a redirect', async () => {
  const { env } = harness(() => ({
    status: 200,
    redirected: true,
    headers: new Headers({ 'Content-Type': 'text/html' }),
    text: async () => HTML,
  }));
  assert.equal((await onRequest({ request: new Request(PREVIEW_URL), env })).status, 503);
});

test('rejects missing or non-HTML content types', async () => {
  for (const type of [null, 'application/json', 'text/plain']) {
    const { env } = harness(() => new Response(HTML, { headers: type ? { 'Content-Type': type } : {} }));
    assert.equal((await onRequest({ request: new Request(PREVIEW_URL), env })).status, 503);
  }
});

test('rejects fallback pages, fragments and malformed documents returned with status 200', async () => {
  for (const html of [
    '<!doctype html><html><head><title>Page not found</title></head><body>Not found</body></html>',
    '<title>The GLP-1 Hair Shift · Module 1 Design Preview | AIMT</title>',
    '<!doctype html><html><head><title>The GLP-1 Hair Shift · Module 1 Design Preview | AIMT</title></head><body>Truncated',
    '{"message":"not HTML"}',
  ]) {
    const { env } = harness(() => assetResponse(html));
    assert.equal((await onRequest({ request: new Request(PREVIEW_URL), env })).status, 503);
  }
});

test('missing binding, fetch rejection and body-read failure produce neutral 503 responses', async () => {
  const brokenEnvironments = [
    undefined,
    {},
    { ASSETS: { fetch: async () => { throw new Error('private deployment detail'); } } },
    { ASSETS: { fetch: async () => ({
      status: 200,
      redirected: false,
      headers: new Headers({ 'Content-Type': 'text/html' }),
      text: async () => { throw new Error('private body detail'); },
    }) } },
  ];
  for (const env of brokenEnvironments) {
    const response = await onRequest({ request: new Request(PREVIEW_URL), env });
    assert.equal(response.status, 503);
    assert.equal(await response.text(), 'Design preview is temporarily unavailable.');
    assertPrivatePreviewHeaders(response);
  }
});

test('accepts the actual prototype file without changing its bytes', async () => {
  const html = await readFile(new globalThis.URL(
    '../docs/free-courses/glp1-hair-loss/claude-combined/prototype/glp1-module-1-prototype.html',
    import.meta.url,
  ), 'utf8');
  const { env } = harness(() => assetResponse(html));
  const response = await onRequest({ request: new Request(PREVIEW_URL), env });
  assert.equal(response.status, 200);
  assert.equal(await response.text(), html);
});
