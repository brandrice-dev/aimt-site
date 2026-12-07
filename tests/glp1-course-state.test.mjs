import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

// Exercise the helpers shipped inside the actual standalone classroom, not a
// test copy of the implementation. No browser globals or DOM emulation needed.
const html = await readFile(new URL(
  '../docs/free-courses/glp1-hair-loss/claude-combined/prototype/glp1-course-prototype.html',
  import.meta.url,
), 'utf8');
const runtime = html.match(/<script\b[^>]*\bid="course-runtime"[^>]*>([\s\S]*?)<\/script>/i)?.[1];
const dataText = html.match(/<script\b[^>]*\bid="course-data"[^>]*>([\s\S]*?)<\/script>/i)?.[1];
assert.ok(runtime, 'The classroom must contain its actual course-runtime script.');
assert.ok(dataText, 'The classroom must contain its actual course-data script.');
const data = JSON.parse(dataText);
const boundary = runtime.indexOf('/* Browser integration.');
assert.ok(boundary > 0, 'The state helper boundary must precede browser integration.');
const { normalizeCourseState, createCourseStore } = runInNewContext(
  runtime.slice(0, boundary) + '\nreturn { normalizeCourseState, createCourseStore };\n})();',
  {},
  { timeout: 1000, filename: 'glp1-course-runtime-state.js' },
);

const KEY = 'aimt-glp1-course-v1';
const LEGACY_KEY = 'glp1-proto-p1';
const plain = value => JSON.parse(JSON.stringify(value));
const practices = Object.keys(data.practices);
const secondPractice = practices.find(id => id !== 'p1');
const single = Object.entries(data.activities).flatMap(([id, activity]) =>
  activity.questions.map((question, index) => ({ id, index, question })),
).find(item => !item.question.multi && item.question.opts.length >= 3);
const multiple = Object.entries(data.activities).flatMap(([id, activity]) =>
  activity.questions.map((question, index) => ({ id, index, question })),
).find(item => item.question.multi && item.question.opts.length >= 3);
assert.ok(practices.includes('p1') && secondPractice, 'Real course practices must be present.');
assert.ok(single && multiple, 'Real single- and multiple-selection activities must be present.');
const singleKey = `${single.id}:${single.index}`;
const multiKey = `${multiple.id}:${multiple.index}`;

function memoryStorage(initial = {}, options = {}) {
  const entries = new Map(Object.entries(initial));
  return {
    getItem(key) { return entries.has(key) ? entries.get(key) : null; },
    setItem(key, value) {
      if (options.failWrites) throw new Error('QuotaExceededError');
      entries.set(key, String(value));
    },
    removeItem(key) { entries.delete(key); },
  };
}

function assertFresh(state) {
  assert.equal(state.version, 1);
  assert.equal(state.current, '1');
  assert.deepEqual(plain(state.completed), []);
  assert.deepEqual(plain(state.drafts), {});
}

test('corrupt existing state recovers without resurrecting an older practice draft', () => {
  for (const raw of ['{broken', '', 'null', '[]', 'false']) {
    const storage = memoryStorage({ [KEY]: raw, [LEGACY_KEY]: 'Old draft that must stay retired' });
    const store = createCourseStore(() => storage, data);
    assertFresh(store.state);
    assert.equal(store.available(), true);
    assert.equal(store.save(), true);
    assert.equal(JSON.parse(storage.getItem(KEY)).version, 1);
  }
});

test('a foreign schema version resets progress and drafts rather than mixing versions', () => {
  const storage = memoryStorage({
    [KEY]: JSON.stringify({ version: 2, current: '4', completed: [1, 2, 3, 4], drafts: { p1: 'Future format' } }),
    [LEGACY_KEY]: 'Earlier format',
  });
  assertFresh(createCourseStore(() => storage, data).state);
});

test('restored locations and completed modules are limited to real course destinations', () => {
  for (const current of ['1', '2', '3', '4', 'complete', 'guide']) {
    assert.equal(normalizeCourseState({ version: 1, current }, data).current, current);
  }
  for (const current of ['0', '5', 'not-a-module', '../private', '', null]) {
    assert.equal(normalizeCourseState({ version: 1, current }, data).current, '1');
  }
  const state = normalizeCourseState({ version: 1, current: '3', completed: [4, 2, 4, 9, -1, '3', null] }, data);
  assert.deepEqual(plain(state.completed), [2, 4]);
  assert.equal(state.current, '3');
});

test('restoration rejects unknown questions and invalid answer indices while respecting selection limits', () => {
  const state = normalizeCourseState({
    version: 1,
    answers: {
      [singleKey]: { selected: [2, 2, 0, '1', -1, 9999], checked: true, explored: true },
      [multiKey]: { selected: [0, 2, 2, '1', -1, 9999], checked: true, explored: true },
      [`${single.id}:99999`]: { selected: [0], checked: true },
      'unknown-activity:0': { selected: [0], checked: true },
    },
  }, data);
  assert.equal(state.answers[singleKey].selected.length, 1);
  assert.ok(state.answers[singleKey].selected.every(index => Number.isInteger(index) && index >= 0 && index < single.question.opts.length));
  assert.deepEqual(plain(state.answers[multiKey].selected), [0, 2]);
  assert.equal(state.answers[multiKey].checked, true);
  assert.deepEqual(Object.keys(state.answers).sort(), [singleKey, multiKey].sort());

  const invalid = normalizeCourseState({
    version: 1,
    answers: {
      [singleKey]: { selected: [-1, 9999, '0'], checked: true },
      [multiKey]: { selected: '0,1', checked: true },
    },
  }, data);
  assert.deepEqual(plain(invalid.answers[singleKey].selected), []);
  assert.equal(invalid.answers[singleKey].checked, false);
  assert.equal(invalid.answers[multiKey], undefined);
});

test('only known practice fields, bounded draft text and valid activity positions are restored', () => {
  const state = normalizeCourseState({
    version: 1,
    drafts: { p1: 'x'.repeat(15000), [secondPractice]: { text: 'Not a string' }, unknown: 'Unrelated private note' },
    reveals: { p1: true, [secondPractice]: 'true', unknown: true },
    cursors: { [single.id]: 0, [multiple.id]: data.activities[multiple.id].questions.length, unknown: 0 },
  }, data);
  assert.equal(state.drafts.p1.length, 12000);
  assert.deepEqual(Object.keys(state.drafts), ['p1']);
  assert.deepEqual(plain(state.reveals), { p1: true });
  assert.equal(state.cursors.unknown, undefined);
  assert.equal(state.cursors[multiple.id], undefined);
  if (single.id !== multiple.id) assert.equal(state.cursors[single.id], 0);
});

test('the old Module 1 draft migrates only when the new course record is absent', () => {
  const storage = memoryStorage({ [LEGACY_KEY]: 'Legacy reflection' });
  const store = createCourseStore(() => storage, data);
  assert.equal(store.state.drafts.p1, 'Legacy reflection');
  assert.equal(store.save(), true);
  storage.setItem(LEGACY_KEY, 'Changed old value');
  assert.equal(createCourseStore(() => storage, data).state.drafts.p1, 'Legacy reflection');

  const existing = memoryStorage({
    [KEY]: JSON.stringify({ version: 1, current: '2', drafts: { p1: '' } }),
    [LEGACY_KEY]: 'Retired text',
  });
  const restored = createCourseStore(() => existing, data);
  assert.equal(restored.state.current, '2');
  assert.equal(restored.state.drafts.p1, '');
});

test('a denied localStorage getter leaves a usable in-memory course state', () => {
  const store = createCourseStore(() => { throw new Error('SecurityError'); }, data);
  assert.equal(store.available(), false);
  assertFresh(store.state);
  store.state.current = '3';
  store.state.drafts[secondPractice] = 'Still writing';
  assert.equal(store.save(), false);
  assert.equal(store.state.current, '3');
  assert.equal(store.state.drafts[secondPractice], 'Still writing');
  assert.doesNotThrow(() => store.clearLegacy());
});

test('a quota failure retains edits in memory and can recover when storage becomes writable', () => {
  const options = { failWrites: true };
  const storage = memoryStorage({}, options);
  const store = createCourseStore(() => storage, data);
  const sameState = store.state;
  store.state.current = '4';
  store.state.completed.push(1, 2);
  store.state.drafts[secondPractice] = 'Unsaved reflection';
  assert.equal(store.save(), false);
  assert.equal(store.available(), false);
  assert.equal(store.state, sameState);
  assert.equal(store.state.drafts[secondPractice], 'Unsaved reflection');
  assert.equal(storage.getItem(KEY), null);

  options.failWrites = false;
  assert.equal(store.save(), true);
  assert.equal(store.available(), true);
  const restored = createCourseStore(() => storage, data).state;
  assert.equal(restored.current, '4');
  assert.deepEqual(plain(restored.completed), [1, 2]);
  assert.equal(restored.drafts[secondPractice], 'Unsaved reflection');
});

test('roundtrip preserves multi-selection, checked feedback, progress, draft text and activity position', () => {
  const storage = memoryStorage();
  const store = createCourseStore(() => storage, data);
  const draft = 'My explanation: <do not treat this as markup> & a second line.\nRenée’s words matter.';
  store.state.current = 'guide';
  store.state.completed = [1, 2, 3, 4];
  store.state.drafts[secondPractice] = draft;
  store.state.reveals[secondPractice] = true;
  store.state.answers[multiKey] = { selected: [0, 2], checked: true, explored: true, revealed: false };
  store.state.cursors[multiple.id] = multiple.index;
  assert.equal(store.save(), true);
  const restored = createCourseStore(() => storage, data).state;
  assert.equal(restored.current, 'guide');
  assert.deepEqual(plain(restored.completed), [1, 2, 3, 4]);
  assert.equal(restored.drafts[secondPractice], draft);
  assert.equal(restored.reveals[secondPractice], true);
  assert.deepEqual(plain(restored.answers[multiKey]), { selected: [0, 2], checked: true, explored: true, revealed: false });
  assert.equal(restored.cursors[multiple.id], multiple.index);
});

test('clearing the legacy practice record prevents old text returning after the new state is removed', () => {
  const storage = memoryStorage({ [LEGACY_KEY]: 'Old private practice answer' });
  const store = createCourseStore(() => storage, data);
  assert.equal(store.state.drafts.p1, 'Old private practice answer');
  store.state.drafts.p1 = '';
  store.clearLegacy();
  assert.equal(store.save(), true);
  assert.equal(storage.getItem(LEGACY_KEY), null);
  assert.equal(createCourseStore(() => storage, data).state.drafts.p1, '');
  storage.removeItem(KEY);
  assert.equal(createCourseStore(() => storage, data).state.drafts.p1, undefined);
});
