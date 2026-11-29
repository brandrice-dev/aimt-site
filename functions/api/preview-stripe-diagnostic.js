/* TEMPORARY PR #170 diagnostic. Read-only and enabled ONLY on the named
   review branch Preview; remove before owner-approved production merge.
   It never exposes API keys, publishable keys, account IDs, Stripe payloads,
   webhook signing secrets, or raw provider errors. */
const PREVIEW_HOST = 'review-aimt-security-meta-20.aimt-site.pages.dev';
const EXPECTED_SANDBOX_ACCOUNT = 'acct_1TNBqhKjk8tjNSVU';
const EXPECTED_SANDBOX_PRICE = 'price_1UdyGPKjk8tjNSVUJm9DnnDm';
const HEADERS = Object.freeze({
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow'
});

function keyMode(value, type) {
  const key = String(value || '').trim();
  if (type === 'secret') {
    if (key.startsWith('sk_test_') || key.startsWith('rk_test_') || key.startsWith('rkcs_test_')) return 'test';
    if (key.startsWith('sk_live_') || key.startsWith('rk_live_')) return 'live';
  } else {
    if (key.startsWith('pk_test_')) return 'test';
    if (key.startsWith('pk_live_')) return 'live';
  }
  return key ? 'unrecognized' : 'missing';
}

async function stripeRead(path, secret) {
  try {
    const response = await fetch('https://api.stripe.com/v1/' + path, {
      method: 'GET',
      headers: { Authorization: 'Bearer ' + secret },
      signal: AbortSignal.timeout(7000)
    });
    if (!response.ok) return { status: response.status, value: null };
    const value = await response.json();
    return { status: response.status, value };
  } catch (_) {
    return { status: 'network_error', value: null };
  }
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  if (url.hostname !== PREVIEW_HOST) {
    return new Response('Not found', { status: 404, headers: HEADERS });
  }
  const secretMode = keyMode(env.STRIPE_SECRET_KEY, 'secret');
  const publishableMode = keyMode(env.STRIPE_PUBLISHABLE_KEY, 'publishable');
  const diagnostics = {
    previewOnly: true,
    secretMode,
    publishableMode,
    priceBindingCorrect: env.STRIPE_PRICE_ID === EXPECTED_SANDBOX_PRICE,
    accountMatchesSandbox: null,
    accountStatus: 'not_checked',
    priceAccessible: false,
    priceStatus: 'not_checked'
  };
  // Never call the live Stripe API from a diagnostic intended for test mode.
  if (secretMode === 'test') {
    const secret = String(env.STRIPE_SECRET_KEY || '').trim();
    const [account, price] = await Promise.all([
      stripeRead('account', secret),
      stripeRead('prices/' + encodeURIComponent(EXPECTED_SANDBOX_PRICE), secret)
    ]);
    diagnostics.accountStatus = account.status;
    diagnostics.accountMatchesSandbox = account.value && typeof account.value.id === 'string'
      ? account.value.id === EXPECTED_SANDBOX_ACCOUNT : null;
    diagnostics.priceStatus = price.status;
    diagnostics.priceAccessible = price.status === 200 &&
      price.value && price.value.id === EXPECTED_SANDBOX_PRICE &&
      price.value.unit_amount === 69700 && price.value.currency === 'usd' &&
      price.value.livemode === false;
  }
  return Response.json(diagnostics, { headers: HEADERS });
}
