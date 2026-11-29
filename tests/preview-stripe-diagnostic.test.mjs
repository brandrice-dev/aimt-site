import assert from 'node:assert/strict';
import test from 'node:test';
import { onRequestGet } from '../functions/api/preview-stripe-diagnostic.js';

const PREVIEW = 'https://review-aimt-security-meta-20.aimt-site.pages.dev/api/preview-stripe-diagnostic';
const PRICE = 'price_1UdyGPKjk8tjNSVUJm9DnnDm';
const ACCOUNT = 'acct_1TNBqhKjk8tjNSVU';
const env = {
  STRIPE_SECRET_KEY: 'sk_test_fake_stripe_key_NEVERREAL',
  STRIPE_PUBLISHABLE_KEY: 'pk_test_fake_publishable_NEVERREAL',
  STRIPE_PRICE_ID: PRICE
};

test('temporary Stripe diagnostic refuses all production and unrelated hosts', async t => {
  t.mock.method(globalThis, 'fetch', () => { throw new Error('Stripe should not be contacted'); });
  for (const hostname of ['aimtrichology.com', 'aimt-site.pages.dev', 'other-branch.aimt-site.pages.dev']) {
    const response = await onRequestGet({ request: new Request('https://' + hostname + '/api/preview-stripe-diagnostic'), env });
    assert.equal(response.status, 404);
    assert.equal(await response.text(), 'Not found');
  }
});

test('read-only Preview diagnostic proves exact Stripe account and $697 test price without exposing keys', async t => {
  const seen = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    seen.push({ url: String(url), method: options.method });
    if (String(url).endsWith('/v1/account')) return Response.json({ id: ACCOUNT });
    if (String(url).endsWith('/v1/prices/' + PRICE)) {
      return Response.json({ id: PRICE, unit_amount: 69700, currency: 'usd', livemode: false });
    }
    throw Error('Unexpected URL');
  });
  const response = await onRequestGet({ request: new Request(PREVIEW), env });
  const body = await response.text();
  const data = JSON.parse(body);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(data.secretMode, 'test');
  assert.equal(data.publishableMode, 'test');
  assert.equal(data.priceBindingCorrect, true);
  assert.equal(data.accountMatchesSandbox, true);
  assert.equal(data.priceAccessible, true);
  assert.equal(data.priceStatus, 200);
  assert.equal(seen.length, 2);
  assert.ok(seen.every(x => x.method === 'GET'));
  for (const secret of ['sk_test_fake_stripe_key_NEVERREAL', 'pk_test_fake_publishable_NEVERREAL', ACCOUNT, PRICE]) {
    assert.ok(!body.includes(secret), 'diagnostic response must not reveal credentials or provider IDs');
  }
});

test('diagnostic distinguishes a different Test Mode account from a missing price', async t => {
  t.mock.method(globalThis, 'fetch', async url => {
    if (String(url).endsWith('/v1/account')) return Response.json({ id: 'acct_OTHER_TEST' });
    return Response.json({ error: { message: 'No such price' } }, { status: 404 });
  });
  const response = await onRequestGet({ request: new Request(PREVIEW), env });
  const data = await response.json();
  assert.equal(data.accountMatchesSandbox, false);
  assert.equal(data.priceAccessible, false);
  assert.equal(data.priceStatus, 404);
});

test('live Stripe API keys never trigger an outbound diagnostic Stripe call', async t => {
  t.mock.method(globalThis, 'fetch', () => { throw new Error('Must not call live Stripe'); });
  const response = await onRequestGet({ request: new Request(PREVIEW), env: {
    ...env,
    STRIPE_SECRET_KEY: 'sk_live_fake',
    STRIPE_PUBLISHABLE_KEY: 'pk_live_fake'
  } });
  const body = await response.json();
  assert.equal(body.secretMode, 'live');
  assert.equal(body.publishableMode, 'live');
  assert.equal(body.priceStatus, 'not_checked');
  assert.equal(body.accountMatchesSandbox, null);
});
