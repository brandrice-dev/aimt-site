import { supabaseRest } from '../certification/auth.mjs';
import { ACCESS_TOKEN_PATTERN, freeCourse } from './catalog.mjs';

const ACCESS_LIFETIME_MS = 90 * 24 * 60 * 60 * 1000;

export async function hashAccessToken(token) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(bytes), value => value.toString(16).padStart(2, '0')).join('');
}

export async function createCourseGrant(env, leadId, course) {
  if (!freeCourse(course)) throw new Error('Unknown free course.');
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const token = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const tokenHash = await hashAccessToken(token);
  const expiresAt = new Date(Date.now() + ACCESS_LIFETIME_MS).toISOString();
  const result = await supabaseRest(env, 'free_course_access_grants?select=id,expires_at', {
    method: 'POST', headers: { Prefer: 'return=representation' },
    signal: AbortSignal.timeout(5000),
    body: JSON.stringify({ lead_id: leadId, course, token_hash: tokenHash, expires_at: expiresAt }),
  });
  const row = Array.isArray(result.body) && result.body[0];
  // PostgREST may normalize a timestamptz to +00:00 rather than Z.
  if (!result.ok || !row?.id || Date.parse(row.expires_at) !== Date.parse(expiresAt)) throw new Error('Free-course access could not be saved.');
  return { token, expiresAt, grantId: row.id };
}

export async function verifyCourseGrant(env, course, token) {
  if (!freeCourse(course) || typeof token !== 'string' || token.length !== 43 || !ACCESS_TOKEN_PATTERN.test(token)) return null;
  const tokenHash = await hashAccessToken(token);
  const path = `free_course_access_grants?select=course,expires_at&course=eq.${course}&token_hash=eq.${tokenHash}&revoked_at=is.null&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&limit=1`;
  const result = await supabaseRest(env, path, { signal: AbortSignal.timeout(5000) });
  if (!result.ok) throw new Error('Free-course access unavailable.');
  const row = Array.isArray(result.body) && result.body[0];
  if (!row || row.course !== course || !(Date.parse(row.expires_at) > Date.now())) return null;
  return { valid: true, course, expires_at: row.expires_at };
}
