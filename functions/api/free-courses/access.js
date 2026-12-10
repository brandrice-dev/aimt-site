import { verifyCourseGrant } from '../../_lib/free-courses/access.mjs';
import { isProductionCourseRequest } from '../../_lib/free-courses/catalog.mjs';

function reply(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: {
    'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
  } });
}

export async function onRequestPost({ request, env }) {
  if (!isProductionCourseRequest(request)) return reply({ error: 'Course access is unavailable on this preview.' }, 403);
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return reply({ error: 'Course access unavailable. Please try again.' }, 503);
  const origin = request.headers.get('Origin');
  if ((origin && origin !== new URL(request.url).origin) || request.headers.get('Sec-Fetch-Site') === 'cross-site') return reply({ error: 'Origin not allowed.' }, 403);
  if (!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type') || '')) return reply({ error: 'JSON required.' }, 415);
  if (Number(request.headers.get('Content-Length') || 0) > 512) return reply({ error: 'Request too large.' }, 413);
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).length > 512) return reply({ error: 'Request too large.' }, 413);
    let body;
    try { body = JSON.parse(raw); } catch { return reply({ valid: false }, 401); }
    const access = await verifyCourseGrant(env, body?.course, body?.token);
    return access ? reply(access) : reply({ valid: false }, 401);
  } catch { return reply({ error: 'Course access unavailable. Please try again.' }, 503); }
}

export function onRequestGet() { return reply({ error: 'POST required.' }, 405); }
