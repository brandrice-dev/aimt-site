// AIMT hands-on design preview — static implementation contract, no live enrollment.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (p) => readFileSync(new URL('../'+p, import.meta.url), 'utf8');
const html = read('hands-on-intensive-preview.html');
const css = read('assets/css/aimt-hands-on-preview.css');
const routes = JSON.parse(read('_routes.json'));

test('hands-on preview route is explicit and stays within Cloudflare rule limit', () => {
  for (const path of ['/hands-on-intensive-preview', '/hands-on-intensive-preview.html', '/hands-on-intensive-preview/']) {
    assert.ok(routes.exclude.includes(path), path);
  }
  assert.ok(routes.include.length+routes.exclude.length <= 100);
});

test('visual preview is discoverable for review but not indexable, saleable or a student portal', () => {
  assert.match(html, /<meta name="robots" content="noindex,nofollow,noarchive">/);
  assert.match(html, /DESIGN REVIEW/);
  assert.match(html, /not an enrollment page/i);
  assert.match(html, /No real credential is checked/);
  assert.match(html, /no registration or seat reservations/);
  assert.doesNotMatch(html, /<form\b/i);
  assert.doesNotMatch(html, /\/api\/verify-credential|\/api\/create-checkout-session|stripe\.com|checkout\.session/i);
  assert.match(html, /disabled>Enrollment not open<\/button>/);
});

test('all prospective training photos and videos are explicit placeholders, not fabricated proof', () => {
  for (const slot of ['H01', 'H02', 'H03', 'H04', 'H05', 'I01', 'V01']) {
    assert.match(html, new RegExp(slot+' \\/ '));
  }
  assert.match(html, /Authentic close-up/);
  assert.match(html, /I01 \/ CADY BRANDT PORTRAIT/);
  assert.match(html, /data-media-slot="I01"/);
  assert.match(html, /Photographs and video will be replaced/);
  assert.doesNotMatch(html, /<video\b|<iframe\b/);
  assert.match(css, /\.media-slot/);
});

test('draft has both days, all three routes, graduate eligibility and no invented seats or dates', () => {
  for (const section of ['id="curriculum"', 'id="two-days"', 'id="instructor"', 'id="admissions"', 'id="graduate-path"']) {
    assert.ok(html.includes(section), section);
  }
  assert.doesNotMatch(html, /id="student-area"/);
  assert.match(html, /Cady Brandt/);
  assert.match(html, /MEET YOUR INSTRUCTOR/);
  assert.match(html, /Co-owner, ATRIUM Head Spa/);
  for (const price of ['$2,195', '$2,495', '$2,795']) assert.ok(html.includes(price));
  assert.match(html, /Four students maximum/);
  assert.match(html, /Next date/);
  assert.match(html, /To be announced/);
  assert.match(html, /Credential must match the authenticated student's own active record/);
  assert.match(html, /data-day="1"/);
  assert.match(html, /data-day="2"/);
  assert.match(html, /data-demo-state="locked"/);
  assert.match(html, /data-demo-state="unlocked"/);
});

test('mobile design and accessible interactive demo have explicit states', () => {
  for (const breakpoint of ['1040px', '760px', '540px']) {
    assert.ok(css.includes('max-width:'+breakpoint), breakpoint);
  }
  assert.match(html, /aria-pressed="true"/);
  assert.match(html, /aria-pressed="false"/);
  assert.match(html, /aria-label="Select training day"/);
  assert.match(html, /aria-label="Preview enrollment eligibility state"/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /prefers-reduced-motion:reduce/);
});
