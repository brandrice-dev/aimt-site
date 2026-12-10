import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFreeLearningClient, confirmedFreeLearningUser } from '../assets/js/aimt-free-learning-session.mjs';

test('free learning uses the existing account project and persistent default storage', async () => {
  const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
  const [access, dashboard, module] = await Promise.all(['student-access.html', 'my-aimt.html', 'assets/js/aimt-free-learning-session.mjs'].map(read));
  for (const name of ['SUPABASE_URL', 'SUPABASE_ANON_KEY']) {
    const value = text => text.match(new RegExp(`const ${name} = '([^']+)'`))?.[1];
    assert.ok(value(access)); assert.equal(value(module), value(access)); assert.equal(value(module), value(dashboard));
  }
  let options;
  const marker = {};
  const host = { location: new URL('https://aimtrichology.com'), supabase: { createClient(url, key, config) { options = config; return marker; } } };
  assert.equal(await createFreeLearningClient({}, host), marker);
  assert.equal(options.auth.persistSession, true); assert.equal(options.auth.autoRefreshToken, true);
  assert.equal(options.auth.detectSessionInUrl, false, 'course links cannot establish account sessions');
  assert.equal('storage' in options.auth, false, 'use the same default browser storage as Student Access');
});

test('preview and spoofed origins cannot create an account client even with an SDK present', async () => {
  let calls = 0;
  for (const origin of ['http://127.0.0.1:8772', 'https://test.aimt-site.pages.dev', 'http://aimtrichology.com', 'https://aimtrichology.com:8443', 'https://aimtrichology.com.evil.test']) {
    await assert.rejects(createFreeLearningClient({}, { location: new URL(origin), supabase: { createClient() { calls++; } } }), /unavailable in a preview/);
  }
  assert.equal(calls, 0);
});

test('a local cached session is never sufficient without a confirmed server-verified user', async () => {
  const cache = { id: 'cached-only', email_confirmed_at: '2026-01-01T00:00:00Z' };
  for (const result of [{ data: { user: null } }, { error: { status: 401 } }, { data: { user: { ...cache, email: 'test@example.test', is_anonymous: true } } }]) {
    const client = { auth: { getSession: async () => ({ data: { session: { user: cache } } }), getUser: async () => result } };
    assert.equal(await confirmedFreeLearningUser(client), null);
  }
});

test('provider outages stay retryable failures rather than authenticated or signed-out success', async () => {
  await assert.rejects(confirmedFreeLearningUser({ auth: { getSession: async () => ({ error: new Error('network') }) } }), /could not be checked/);
  await assert.rejects(confirmedFreeLearningUser({ auth: {
    getSession: async () => ({ data: { session: {} } }), getUser: async () => ({ error: { status: 503 } }),
  } }), /could not be checked/);
});

test('stalled identity checks have a bounded failure instead of hanging entry indefinitely', async () => {
  for (const phase of ['session', 'user']) {
    const client = { auth: {
      getSession: () => phase === 'session' ? new Promise(() => {}) : Promise.resolve({ data: { session: {} } }),
      getUser: () => new Promise(() => {}),
    } };
    await assert.rejects(confirmedFreeLearningUser(client, 5), /could not be checked/);
  }
});
