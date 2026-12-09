// A free-course contact receipt, not account authentication. Never store contact or practice data here.
const COURSES = Object.freeze({
  'glp1-hair-shift': '/glp1-hair-shift',
  'head-spa-launch-accelerator': '/head-spa-accelerator-classroom',
});
const isCourse = value => typeof value === 'string' && Object.prototype.hasOwnProperty.call(COURSES, value);
const isToken = value => typeof value === 'string' && value.length === 43 && /^[A-Za-z0-9_-]{43}$/.test(value);
const EMAIL_STATES = new Set(['sent', 'disabled', 'not_configured', 'rate_limited', 'already_requested', 'failed', 'uncertain']);
export function isLiveCourseHost(location) {
  return location.protocol === 'https:' && ['aimtrichology.com', 'www.aimtrichology.com'].includes(location.hostname) && !location.port;
}
export function validGrant(value, course, now = Date.now()) {
  return Boolean(isCourse(course) && value?.course === course && isToken(value.access_token) &&
    typeof value.expires_at === 'string' && Number.isFinite(Date.parse(value.expires_at)) && Date.parse(value.expires_at) > now);
}
export function courseReturnUrl(course, token) {
  if (!isCourse(course) || !isToken(token)) return null;
  return `https://aimtrichology.com${COURSES[course]}#access=${token}`;
}
export function createGrantStore(course, getStorage = () => window.localStorage) {
  const key = `aimt-free-course-access:${course}`;
  let memory;
  return {
    read() {
      // Once this tab saves or clears a receipt, a failed storage operation
      // must not resurrect an older persisted value.
      if (memory !== undefined) return validGrant(memory, course) ? memory : null;
      try {
        const parsed = JSON.parse(getStorage().getItem(key) || 'null');
        if (validGrant(parsed, course)) return parsed;
      } catch (_) { /* Storage may be denied; this tab can still use its receipt. */ }
      return null;
    },
    save(grant) {
      if (!validGrant(grant, course)) return false;
      memory = { course, access_token: grant.access_token, expires_at: grant.expires_at };
      try {
        const serialized = JSON.stringify(memory);
        const storage = getStorage();
        storage.setItem(key, serialized);
        return storage.getItem(key) === serialized;
      }
      catch (_) { return false; }
    },
    clear() {
      memory = null;
      try { getStorage().removeItem(key); } catch (_) { /* Cleared receipts stay ignored in this tab. */ }
    },
  };
}
export async function registerFreeCourse(payload, send = fetch) {
  if (!isCourse(payload.tool)) throw new Error('Unknown course.');
  const response = await send('/api/free-tools/submit', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
    body: JSON.stringify({ tool: payload.tool, first_name: payload.first_name, email: payload.email,
      marketing_consent: payload.marketing_consent === true, website: payload.website || '' }),
    signal: AbortSignal.timeout(40000),
  });
  const body = await response.json().catch(() => null);
  if (response.status === 503 && body?.error === 'Course registration is not open yet.') throw new Error('Course registration is not open yet. Please try again later.');
  if (!response.ok || body?.saved !== true || !validGrant(body, payload.tool) || body.return_path !== COURSES[payload.tool] || !EMAIL_STATES.has(body.email_status)) {
    throw new Error('Your course could not be opened. Please try again.');
  }
  return body;
}
export async function verifyFreeCourse(course, token, send = fetch) {
  if (!isCourse(course) || !isToken(token)) return null;
  const response = await send('/api/free-courses/access', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
    body: JSON.stringify({ course, token }), signal: AbortSignal.timeout(15000),
  });
  const body = await response.json().catch(() => null);
  if (response.status === 401) return null;
  const grant = { course: body?.course, access_token: token, expires_at: body?.expires_at };
  if (!response.ok || body?.valid !== true || !validGrant(grant, course)) throw new Error('Your return link could not be checked. Please try again.');
  return grant;
}
export function accessMessage(emailStatus, remembered) {
  const email = emailStatus === 'sent'
    ? 'Your course is open. We sent your return link by email.'
    : emailStatus === 'already_requested'
      ? 'Your course is open. A return email was requested recently; check your inbox and spam folder.'
      : emailStatus === 'uncertain'
        ? 'Your course is open. We could not confirm the return email was sent. Copy your return link to keep it.'
        : emailStatus
          ? 'Your course is open. A return email was not sent. Copy your return link to keep it.'
          : 'Welcome back. Your course is open.';
  return `${email} ${remembered ? 'This browser can also remember your access.' : 'This browser cannot save access between visits. Keep your return link.'} Practice answers stay in the browser where you enter them.`;
}
export async function bindFreeCourseAccess(root = document, host = window, send = fetch) {
  const gate = root.getElementById('freeCourseGate');
  if (!gate) return;
  const course = gate.dataset.course;
  if (!isCourse(course)) return;
  const form = root.getElementById('freeCourseContact');
  const content = root.getElementById('freeCourseContent');
  const status = root.getElementById('freeCourseStatus');
  const note = root.getElementById('freeCourseAccessNote');
  const noteText = root.getElementById('freeCourseAccessMessage');
  const preview = root.getElementById('freeCoursePreview');
  const retry = root.getElementById('freeCourseRetry');
  const copy = root.getElementById('freeCourseCopyLink');
  const manual = root.getElementById('freeCourseReturnLink');
  const submit = form.querySelector('button[type="submit"]');
  const store = createGrantStore(course, () => host.localStorage);
  let currentGrant = null;
  let pendingToken = host.aimtFreeCourseReturnToken || null;
  delete host.aimtFreeCourseReturnToken;
  function unlock(grant, emailStatus, focus = true) {
    const moveFocus = focus || gate.contains(root.activeElement);
    currentGrant = grant;
    const remembered = grant ? store.save(grant) : false;
    gate.hidden = true; content.hidden = false; note.hidden = false;
    root.body?.classList.remove('fc-course-locked');
    noteText.textContent = grant ? accessMessage(emailStatus, remembered) : 'Course preview. Registration and return emails are off in this preview.';
    copy.hidden = !grant;
    if (moveFocus) {
      const heading = content.querySelector('h1, h2');
      if (heading) { heading.setAttribute('tabindex', '-1'); heading.focus(); }
    }
  }
  copy.addEventListener('click', async () => {
    const url = courseReturnUrl(course, currentGrant?.access_token);
    if (!url) return;
    try { await host.navigator.clipboard.writeText(url); copy.textContent = 'Return link copied'; }
    catch (_) { manual.value = url; manual.hidden = false; manual.focus(); manual.select(); copy.textContent = 'Select and copy your return link below'; }
  });
  if (!isLiveCourseHost(host.location)) {
    form.hidden = true; preview.hidden = false;
    status.textContent = 'Review the course here. Contact details are not collected on a preview.';
    preview.addEventListener('click', () => unlock(null, null));
    return;
  }
  form.hidden = false;
  async function restore(focus = false) {
    const stored = store.read();
    const token = pendingToken || stored?.access_token;
    if (!token) return;
    submit.disabled = true; retry.hidden = true;
    status.textContent = 'Checking your return link…';
    try {
      const grant = await verifyFreeCourse(course, token, send);
      if (!grant) {
        store.clear(); pendingToken = null;
        status.textContent = 'This return link has expired or is no longer available. Enter your details to start again.';
        if (focus) form.elements.first_name.focus();
      } else { pendingToken = null; unlock(grant, null, focus); }
    } catch (_) {
      status.textContent = 'Your return link could not be checked. Please try again.';
      retry.hidden = false;
      if (focus) retry.focus();
    } finally { submit.disabled = false; }
  }
  retry.addEventListener('click', () => restore(true));
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled || !form.reportValidity()) return;
    submit.disabled = true; retry.hidden = true;
    status.textContent = 'Opening your course and preparing your return link…';
    try {
      const grant = await registerFreeCourse({ tool: course, first_name: form.elements.first_name.value.trim(),
        email: form.elements.email.value.trim(), marketing_consent: form.elements.marketing_consent.checked,
        website: form.elements.website.value }, send);
      form.reset(); unlock(grant, grant.email_status);
    } catch (error) {
      status.textContent = error.message === 'Course registration is not open yet. Please try again later.'
        ? error.message : 'Your course could not be opened. Please try again. Your details are still in the form.';
    } finally { submit.disabled = false; }
  });
  await restore();
}
if (typeof document !== 'undefined') bindFreeCourseAccess();
