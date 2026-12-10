// Exact public free-education pages. Keep the root default-deny and paid assets intact.
// These pages use Functions because adding three static variants per page exceeds
// Cloudflare's 100-rule limit. Never accept a client-supplied asset path or prefix.
export const PUBLIC_FREE_COURSE_PAGES = Object.freeze([
  'glp1-hair-shift', 'head-spa-launch-accelerator', 'head-spa-accelerator-classroom',
  'head-spa-scope-finder', 'head-spa-equipment-planner', 'scalp-observation-lab',
]);
const RETIRED_PILOTS = Object.freeze({
  'head-spa-accelerator-pilot': 'head-spa-launch-accelerator',
  'head-spa-scope-finder-pilot': 'head-spa-scope-finder',
});
const pages = new Set(PUBLIC_FREE_COURSE_PAGES);
const canonicalHosts = new Set(['aimtrichology.com', 'www.aimtrichology.com']);

export async function servePublicFreeCourse(request, env) {
  const url = new URL(request.url);
  const match = /^\/([a-z0-9-]+)(?:\.html|\/)?$/.exec(url.pathname);
  if (!match || (!pages.has(match[1]) && !Object.hasOwn(RETIRED_PILOTS, match[1]))) return null;
  const head = request.method === 'HEAD';
  if (request.method !== 'GET' && !head) return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD', 'Cache-Control': 'no-store' } });
  const slug = RETIRED_PILOTS[match[1]] || match[1];
  const path = `/${slug}`;
  if (url.pathname !== path) return new Response(null, { status: 308, headers: { Location: path + url.search, 'Cache-Control': 'no-store' } });
  let response;
  try {
    response = await env.ASSETS.fetch(new Request(new URL(path, url.origin), { method: 'GET', redirect: 'manual' }));
    if (response.status !== 200 || response.redirected || !/^text\/html(?:;|$)/i.test(response.headers.get('content-type') || '')) throw new Error('Missing public course');
    const html = await response.text();
    if (!/^\s*<!doctype html>/i.test(html) || !/<\/html>\s*$/i.test(html) || !/<title>[^<]*(?:AIMT|Head Spa|Scalp)/i.test(html) || /<title>[^<]*not found/i.test(html)) throw new Error('Invalid public page');
    const headers = new Headers({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' });
    if (!canonicalHosts.has(url.hostname)) headers.set('X-Robots-Tag', 'noindex, nofollow');
    return new Response(head ? null : html, { status: 200, headers });
  } catch {
    return new Response(head ? null : 'This course is temporarily unavailable. Please try again later.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff' } });
  }
}
