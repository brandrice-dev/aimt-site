import { supabaseRest } from '../certification/auth.mjs';
import { renderEmail, paragraph, button, divider, link, textFooter, escapeHtml, SUPPORT_LINK } from '../email/aimt-email-shell.mjs';
import { freeCourse, courseReturnUrl, courseRegistrationEnabled } from './catalog.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SENDER = 'AIMT <no-reply@auth.aimtrichology.com>';
const validUuid = value => typeof value === 'string' && value.length === 36 && UUID.test(value);

export function renderCourseReturnEmail({ course, token, firstName }) {
  const entry = freeCourse(course);
  const url = courseReturnUrl(course, token);
  const name = String(firstName || '').trim();
  const greeting = name ? `Hi ${escapeHtml(name)},` : 'Hello,';
  const subject = `Your ${entry.title} course link`;
  const html = renderEmail({
    title: escapeHtml(subject), preheader: 'Keep this link to return to your free AIMT course.',
    eyebrow: 'Your free AIMT course', headline: escapeHtml(entry.title),
    content: paragraph(greeting, { top: 20 }) +
      paragraph('Your course is ready. Keep this email so you can return when you have a quiet moment.') +
      paragraph(escapeHtml(entry.introduction)) +
      button({ label: 'Open your course', href: escapeHtml(url), width: 260 }) +
      paragraph('This personal link works for 90 days and opens the course on another browser without entering your details again. Your progress and any saved plans stay in the browser where you created them.', { size: 13 }) +
      divider() +
      paragraph(`Button not opening? ${link(escapeHtml(url), 'Use your course link')}.`, { size: 13 }) +
      paragraph(`You received this email because this course was requested using your email address. If that wasn’t you, you can ignore it. Questions? ${SUPPORT_LINK}.`, { size: 13 }),
  });
  const text = [name ? `Hi ${name},` : 'Hello,', '', `${entry.title} is ready.`, '',
    entry.introduction, '', `Open your course: ${url}`, '',
    'Keep this personal link to return within 90 days. It opens the course on another browser without entering your details again. Progress and saved plans stay in the browser where you created them.', '',
    'You received this email because this course was requested using your email address. If that wasn’t you, you can ignore it.', '', textFooter()].join('\n');
  return { subject, html, text };
}

// No queue, backfill or retry. A reserved/uncertain attempt blocks another send
// until an operator resolves it; provider idempotency alone expires after 24h.
export async function sendCourseReturnEmail(env, { request, leadId, grantId, course, token, firstName, email }) {
  if (!courseRegistrationEnabled(env, request)) return 'disabled';
  let reservation;
  try {
    const config = await supabaseRest(env, 'free_course_email_config?select=enabled&singleton=eq.true&limit=1', { signal: AbortSignal.timeout(4000) });
    if (!config.ok || !Array.isArray(config.body) || !config.body[0]) return 'not_configured';
    if (config.body[0].enabled !== true) return 'disabled';
    if (!env.RESEND_API_KEY) return 'not_configured';
    const claimed = await supabaseRest(env, 'rpc/claim_free_course_return_email', {
      method: 'POST', signal: AbortSignal.timeout(4000),
      body: JSON.stringify({ p_lead_id: leadId, p_course: course, p_grant_id: grantId }),
    });
    if (!claimed.ok) return 'not_configured';
    if (['disabled', 'rate_limited', 'already_requested', 'not_configured'].includes(claimed.body?.status)) return claimed.body.status;
    if (claimed.body?.status !== 'reserved' || !validUuid(claimed.body.send_id)) return 'not_configured';
    reservation = claimed.body.send_id;
  } catch {
    // The reservation may have committed. No provider call has occurred and
    // no retry is attempted; an orphan reservation fails closed in the DB.
    return 'not_configured';
  }

  let outcome = 'uncertain';
  let providerId = null;
  try {
    const rendered = renderCourseReturnEmail({ course, token, firstName });
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(7000), redirect: 'error',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json',
        'Idempotency-Key': `free-course-return/${reservation}` },
      body: JSON.stringify({ from: SENDER, reply_to: 'support@aimtrichology.com', to: [email], ...rendered }),
    });
    if (response.ok) {
      const body = await response.json().catch(() => null);
      if (validUuid(body?.id)) { outcome = 'sent'; providerId = body.id; }
    } else if (response.status >= 400 && response.status < 500 && ![408, 409, 425, 429].includes(response.status)) {
      outcome = 'failed';
    }
  } catch { /* Network, timeout, redirect and malformed success remain uncertain. */ }

  try {
    const result = await supabaseRest(env, `free_course_email_sends?id=eq.${reservation}&status=eq.reserved`, {
      method: 'PATCH', signal: AbortSignal.timeout(4000), headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ status: outcome, provider_id: providerId, completed_at: new Date().toISOString() }),
    });
    if (!result.ok || !Array.isArray(result.body) || result.body[0]?.status !== outcome) return 'uncertain';
  } catch { return 'uncertain'; }
  return outcome;
}
