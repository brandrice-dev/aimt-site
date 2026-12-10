import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Script } from 'node:vm';
const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const source = await read('docs/free-courses/glp1-hair-loss/claude-combined/prototype/glp1-course-prototype.html');
const candidate = await read('glp1-hair-shift.html');
const script = (html, id) => html.match(new RegExp(`<script\\b[^>]*\\bid="${id}"[^>]*>([\\s\\S]*?)<\\/script>`, 'i'))?.[1];

test('release shell preserves all four lessons and the authored activity data', () => {
  const start = '<section class="module-view" id="module-1"';
  const end = '<section class="completion-view"';
  assert.ok(source.includes(end));
  assert.equal(candidate.slice(candidate.indexOf(start), candidate.indexOf(end)), source.slice(source.indexOf(start), source.indexOf(end)));
  assert.equal(script(candidate, 'course-data'), script(source, 'course-data'));
  const data = JSON.parse(script(candidate, 'course-data'));
  assert.equal(Object.keys(data.activities).length, 9);
  assert.equal(Object.values(data.activities).reduce((n, group) => n + group.questions.length, 0), 38);
});
test('complete runtime compiles with the author-only controls removed', () => {
  assert.doesNotThrow(() => new Script(script(candidate, 'course-runtime')));
  assert.match(script(candidate, 'course-runtime'), /if \(idBox\) idBox\.addEventListener/);
  assert.doesNotMatch(candidate, /id="course-review"/);
});
test('production shell has one accessible account wrapper and strips tokens first', () => {
  for (const id of ['freeCourseGate','freeCourseAccountEntry','freeCourseSignUp','freeCourseSignIn','freeCourseContent','freeCourseStatus','freeCoursePreview','freeCourseCopyLink']) assert.equal((candidate.match(new RegExp(`id="${id}"`, 'g')) || []).length, 1, id);
  assert.match(candidate, /data-course="glp1-hair-shift"/);
  assert.doesNotMatch(candidate, /id="freeCourseContact"/);
  assert.match(candidate, /student-access\.html\?mode=signup&amp;next=glp1-hair-shift/);
  assert.match(candidate, /id="freeCourseContent" hidden/);
  assert.ok(candidate.indexOf('aimt-free-course-boot.js') < candidate.indexOf('fonts.googleapis.com'));
  assert.ok(candidate.indexOf('aimt-free-course-access.mjs') > candidate.indexOf('id="course-runtime"'));
  assert.match(candidate, /rel="canonical" href="https:\/\/aimtrichology\.com\/glp1-hair-shift"/);
});
test('the guide download is a real PDF alongside the editable HTML version', async () => {
  assert.match(candidate, /href="\/assets\/downloads\/free-courses\/glp1-client-conversation-guide\.pdf" download/);
  assert.match(candidate, /id="download-guide" download="AIMT-GLP1-Client-Conversation-Guide\.html"/);
  assert.match(script(candidate, 'guide-document'), /href="https:\/\/aimtrichology\.com\/glp1-hair-shift"/);
  assert.doesNotMatch(script(candidate, 'guide-document'), /\.pages\.dev\/glp1-design-preview/);
  const pdf = await readFile(new URL('../assets/downloads/free-courses/glp1-client-conversation-guide.pdf', import.meta.url));
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.ok(pdf.length > 20000);
  assert.match(pdf.toString('latin1'), /\/URI\s*\(https:\/\/aimtrichology\.com\/glp1-hair-shift\)/);
  assert.doesNotMatch(pdf.toString('latin1'), /\.pages\.dev\/glp1-design-preview/);
});
