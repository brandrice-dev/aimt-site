// Strip a private return token before lesson routing or any analytics can read the URL.
// This is free-course access only; it is never an AIMT account or paid-course session.
(function () {
  'use strict';
  if (!/^#access(?:=|&|$)/.test(window.location.hash)) return;
  var token = new URLSearchParams(window.location.hash.slice(1)).get('access');
  if (typeof token === 'string' && token.length === 43 && /^[A-Za-z0-9_-]{43}$/.test(token)) window.aimtFreeCourseReturnToken = token;
  try { window.history.replaceState(null, '', window.location.pathname + window.location.search); }
  catch (_) { window.location.replace(window.location.pathname + window.location.search); }
})();
