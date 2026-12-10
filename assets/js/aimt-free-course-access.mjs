import { createFreeLearningClient, confirmedFreeLearningUser } from './aimt-free-learning-session.mjs';

// Shared verified account access. The receipt helpers below remain only for
// existing course-specific return links; they never create an account identity.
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
export function courseAccountUrl(course, signup = false) {
  if (!isCourse(course)) return '/student-access.html';
  return '/student-access.html?' + (signup ? 'mode=signup&' : '') +
    'next=' + encodeURIComponent(COURSES[course].slice(1));
}

export async function bindFreeCourseAccess(root = document, host = window, send = fetch,
    clientFactory = () => createFreeLearningClient(root, host)) {
  const gate = root.getElementById('freeCourseGate');
  if (!gate || !isCourse(gate.dataset.course)) return;
  const course = gate.dataset.course;
  const content = root.getElementById('freeCourseContent');
  const status = root.getElementById('freeCourseStatus');
  const note = root.getElementById('freeCourseAccessNote');
  const noteText = root.getElementById('freeCourseAccessMessage');
  const preview = root.getElementById('freeCoursePreview');
  const previewHome = root.getElementById('freeCoursePreviewHome');
  const retry = root.getElementById('freeCourseRetry');
  const copy = root.getElementById('freeCourseCopyLink');
  const manual = root.getElementById('freeCourseReturnLink');
  const signUp = root.getElementById('freeCourseSignUp');
  const signIn = root.getElementById('freeCourseSignIn');
  const myAimt = root.getElementById('freeCourseMyAimt');
  const join = root.getElementById('freeCourseJoin');
  const signOut = root.getElementById('freeCourseSignOut');
  const store = createGrantStore(course, () => host.localStorage);
  let currentGrant = null, currentMode = null, client = null, revision = 0, authRevision = 0;
  let pendingToken = host.aimtFreeCourseReturnToken || null;
  let legacyAllowed = true;
  delete host.aimtFreeCourseReturnToken;
  signUp.href = courseAccountUrl(course, true);
  signIn.href = courseAccountUrl(course);
  join.href = signUp.href;

  function unlock(mode, grant = null, focus = true) {
    const moveFocus = focus || gate.contains(root.activeElement);
    currentGrant = grant; currentMode = mode;
    if (grant) store.save(grant);
    gate.hidden = true; content.hidden = false; note.hidden = false;
    root.body?.classList.remove('fc-course-locked');
    noteText.textContent = mode === 'account'
      ? 'Included with your free AIMT account. Practice and progress stay in this browser.'
      : mode === 'legacy'
        ? 'Your original course return link is open. A free AIMT account gives you access to all free courses.'
        : 'Preview only. No account is created. Practice and progress stay in this browser.';
    copy.hidden = mode !== 'legacy'; manual.hidden = true;
    join.hidden = mode !== 'legacy'; signOut.hidden = mode !== 'account';
    myAimt.href = mode === 'preview' ? '/my-aimt.html?preview=free' : '/my-aimt.html';
    root.querySelectorAll?.('[data-free-learning-home]').forEach(link => { link.href = myAimt.href; });
    if (moveFocus) {
      const heading = content.querySelector('h1, h2');
      if (heading) { heading.setAttribute('tabindex', '-1'); heading.focus(); }
    }
  }
  function lock(message, focus = false) {
    const moveFocus = focus || content.contains(root.activeElement);
    currentMode = null; currentGrant = null;
    content.hidden = true; note.hidden = true; gate.hidden = false;
    root.body?.classList.add('fc-course-locked');
    copy.hidden = true; manual.hidden = true; manual.value = '';
    signOut.hidden = true; join.hidden = true;
    noteText.textContent = ''; status.textContent = message;
    if (moveFocus) signIn.focus();
  }
  copy.addEventListener('click', async () => {
    const url = courseReturnUrl(course, currentGrant?.access_token);
    if (!url) return;
    try { await host.navigator.clipboard.writeText(url); copy.textContent = 'Return link copied'; }
    catch (_) { manual.value = url; manual.hidden = false; manual.focus(); manual.select(); copy.textContent = 'Select and copy your return link below'; }
  });
  if (!isLiveCourseHost(host.location)) {
    preview.hidden = false; previewHome.hidden = false;
    status.textContent = 'Design preview. Explore the course or review the shared account flow. Signups and emails are off here.';
    preview.addEventListener('click', () => unlock('preview'));
    return;
  }
  preview.hidden = true; previewHome.hidden = true;

  function signedOut() {
    revision++; legacyAllowed = false; pendingToken = null;
    // Sign-out must not silently fall back to an old contact receipt. Learning
    // answers/progress are separate keys and are never removed here.
    for (const slug of Object.keys(COURSES)) createGrantStore(slug, () => host.localStorage).clear();
    store.clear(); retry.hidden = true;
    lock('You are signed out. Sign in to return to your free learning.', true);
  }
  async function accountClient() {
    if (client) return client;
    client = await clientFactory();
    client.auth.onAuthStateChange?.(event => {
      if (event === 'SIGNED_OUT') {
        authRevision++;
        // A stale stored session can be cleaned up during the first check.
        // That is not an explicit logout from an open account and must not
        // discard a valid original course link. Ignore any late user result.
        if (currentMode === 'account' || !legacyAllowed) signedOut();
        return;
      }
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        // Run outside Supabase's auth callback lock before calling getUser.
        host.setTimeout(() => { void restore(false); }, 0);
      }
    });
    return client;
  }
  async function restore(focus = false) {
    const requestRevision = ++revision;
    const accountRevision = authRevision;
    retry.hidden = true; retry.disabled = true;
    status.textContent = 'Checking your AIMT account…';
    let accountError = false;
    try {
      const user = await confirmedFreeLearningUser(await accountClient());
      if (requestRevision !== revision) return;
      if (user && accountRevision === authRevision) {
        pendingToken = null; store.clear();
        unlock('account', null, focus); return;
      }
    } catch (_) { accountError = true; }
    if (requestRevision !== revision) return;
    const token = legacyAllowed && (pendingToken || store.read()?.access_token);
    if (token) {
      status.textContent = 'Checking your original course return link…';
      try {
        const grant = await verifyFreeCourse(course, token, send);
        if (requestRevision !== revision) return;
        pendingToken = null;
        if (grant) { unlock('legacy', grant, focus); return; }
        store.clear();
        lock('This return link has expired. Sign in or create one free account to open all AIMT free courses.', focus);
        return;
      } catch (_) {
        if (requestRevision !== revision) return;
        lock('Your access could not be checked. Try again or sign in with your AIMT account.', focus);
        retry.hidden = false; return;
      } finally { retry.disabled = false; }
    }
    lock(accountError ? 'Your account could not be checked. Please try again.' :
      'Sign in once to access this course and the rest of your free AIMT learning.', focus);
    retry.hidden = !accountError; retry.disabled = false;
  }
  retry.addEventListener('click', async () => {
    await restore(true);
    if (!retry.hidden) retry.focus();
  });
  signOut.addEventListener('click', async () => {
    signOut.disabled = true;
    try {
      const result = await client.auth.signOut();
      if (result?.error) throw result.error;
      signedOut();
    } catch (_) { noteText.textContent = 'Sign-out did not complete. Please try again.'; }
    finally { signOut.disabled = false; }
  });
  root.addEventListener?.('visibilitychange', () => {
    if (root.visibilityState === 'visible' && currentMode === 'account') void restore(false);
  });
  host.addEventListener?.('pageshow', event => { if (event.persisted) void restore(false); });
  await restore();
}
if (typeof document !== 'undefined') void bindFreeCourseAccess();
