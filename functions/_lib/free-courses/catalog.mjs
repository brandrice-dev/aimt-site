// Public free-course contact receipts. These are not paid-course entitlements.
export const FREE_COURSES = Object.freeze({
  'glp1-hair-shift': Object.freeze({
    slug: 'glp1-hair-shift', title: 'The GLP-1 Hair Shift', path: '/glp1-hair-shift',
    introduction: 'Follow Renée’s consultation as you connect the hair cycle, medication-related changes and the questions that help a client feel understood.',
  }),
  'head-spa-launch-accelerator': Object.freeze({
    slug: 'head-spa-launch-accelerator', title: 'Head Spa Launch Accelerator', path: '/head-spa-accelerator-classroom',
    introduction: 'Work through your scope, first service and next practical steps as you shape a head spa plan you can use.',
  }),
});

export function freeCourse(slug) {
  return typeof slug === 'string' && Object.hasOwn(FREE_COURSES, slug) ? FREE_COURSES[slug] : null;
}

export function isProductionCourseRequest(request) {
  const url = new URL(request.url);
  return url.protocol === 'https:' && !url.port &&
    ['aimtrichology.com', 'www.aimtrichology.com'].includes(url.hostname);
}

export function courseRegistrationEnabled(env, request) {
  return env.FREE_COURSE_REGISTRATION_ENABLED === 'true' && isProductionCourseRequest(request);
}

export const ACCESS_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function courseReturnUrl(course, token) {
  const entry = freeCourse(course);
  if (!entry || typeof token !== 'string' || token.length !== 43 || !ACCESS_TOKEN_PATTERN.test(token)) throw new Error('Invalid free-course return link.');
  return `https://aimtrichology.com${entry.path}#access=${token}`;
}
