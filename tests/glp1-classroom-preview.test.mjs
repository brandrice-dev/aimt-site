import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Script, runInNewContext } from 'node:vm';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const source = await read('docs/free-courses/glp1-hair-loss/claude-combined/prototype/glp1-course-prototype.html');
const candidate = await read('glp1-hair-shift.html');
const script = (html, id) => html.match(new RegExp(`<script\\b[^>]*\\bid="${id}"[^>]*>([\\s\\S]*?)<\\/script>`, 'i'))?.[1];
const renderedMarkup = candidate.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');

test('the design preview keeps the accepted lessons, activity data and scientific references verbatim', () => {
  const start = '<section class="module-view" id="module-1"';
  const end = '<section class="completion-view"';
  for (const html of [source, candidate]) {
    assert.ok(html.includes(start));
    assert.ok(html.includes(end));
  }
  assert.equal(candidate.slice(candidate.indexOf(start), candidate.indexOf(end)), source.slice(source.indexOf(start), source.indexOf(end)));
  assert.equal(script(candidate, 'course-data'), script(source, 'course-data'));
});

test('presentation changes retain the complete course runtime and its one existing saved-state model', () => {
  const sourceRuntime = script(source, 'course-runtime');
  const candidateRuntime = script(candidate, 'course-runtime');
  assert.ok(sourceRuntime);
  assert.ok(candidateRuntime);
  // The public release already guards the author-only checkbox it removes.
  assert.equal(candidateRuntime, sourceRuntime.replace("idBox.addEventListener('change',", "if (idBox) idBox.addEventListener('change',"));
  assert.doesNotThrow(() => new Script(candidateRuntime));
  const runtimeStart = candidate.indexOf('<script id="course-runtime">');
  const runtimeEnd = candidate.indexOf('</script>', runtimeStart);
  const adapterStart = candidate.indexOf('<script src="/assets/js/aimt-course-classroom-preview.js"></script>');
  assert.ok(adapterStart > runtimeEnd, 'The desktop adapter must register after the original route listener.');
});

test('the downloadable guide retains its accepted content and canonical return link', () => {
  const sourceGuide = script(source, 'guide-document');
  const candidateGuide = script(candidate, 'guide-document');
  assert.ok(sourceGuide);
  assert.equal(candidateGuide, sourceGuide.replace(
    'href="https://docs-glp1-course-authoring.aimt-site.pages.dev/glp1-design-preview"',
    'href="https://aimtrichology.com/glp1-hair-shift"',
  ));
  assert.match(candidate, /href="\/assets\/downloads\/free-courses\/glp1-client-conversation-guide\.pdf" download/);
});

test('desktop and mobile share one native course outline and unique accessible destinations', () => {
  const ids = Array.from(renderedMarkup.matchAll(/\bid="([^"]+)"/g), match => match[1]);
  assert.equal(new Set(ids).size, ids.length, 'Rendered DOM IDs must be unique; script text is not DOM.');
  assert.equal((renderedMarkup.match(/\bclass="[^"]*\bcourse-outline\b[^"]*"/g) || []).length, 1);
  assert.equal((renderedMarkup.match(/<details\b[^>]*\bid="course-menu"/g) || []).length, 1);
  for (const id of ['lesson', 'module-1', 'module-2', 'module-3', 'module-4', 'course-complete', 'conversation-guide', 'course-position', 'course-storage-status']) {
    assert.ok(ids.includes(id), `Existing destination ${id} must remain available.`);
  }
  const outline = renderedMarkup.match(/<details\b[^>]*\bid="course-menu"[\s\S]*?<\/details>/)?.[0];
  assert.ok(outline);
  const links = Array.from(outline.matchAll(/<a\b([^>]*\bdata-module-link="([^"]+)"[^>]*)>([\s\S]*?)<\/a>/g));
  for (const n of ['1', '2', '3', '4']) {
    const matching = links.filter(link => link[2] === n);
    assert.equal(matching.length, 1, `Module ${n} must have one shared outline control.`);
    assert.match(matching[0][1], new RegExp(`href="#module-${n}"`));
  }
  for (const link of links) assert.match(link[3], /\bclass="[^"]*\boutline-state\b/, 'Every runtime-managed link needs its state label.');
});

// A narrow DOM fixture for the real presentation adapter. The course runtime
// remains separately tested and unchanged. These checks exercise the boundary:
// it may restore the desktop disclosure and paint progress, but must not own
// route focus, module completion, browser storage or answers.
function classroomFixture(adapter, { desktop = false } = {}) {
  const documentListeners = new Map();
  const observers = [];
  const document = { activeElement: null };
  class Element {
    constructor(id, parent = null) {
      this.id = id;
      this.parentElement = parent;
      this.style = {};
      this.dataset = {};
      this.attributes = new Map();
      this.listeners = new Map();
      this.open = false;
      this.textContent = '';
    }
    addEventListener(type, callback) {
      if (!this.listeners.has(type)) this.listeners.set(type, []);
      this.listeners.get(type).push(callback);
    }
    contains(target) {
      for (let node = target; node; node = node.parentElement) if (node === this) return true;
      return false;
    }
    focus() { document.activeElement = this; }
    getAttribute(name) { return this.attributes.get(name) ?? null; }
    setAttribute(name, value) { this.attributes.set(name, String(value)); }
    hasAttribute(name) { return this.attributes.has(name); }
    closest(selector) {
      if (selector === '.course-menu' || selector === '#course-menu') return menu.contains(this) ? menu : null;
      if (selector === '[data-module-link]' || selector === 'a[href^="#"]') return links.find(link => link.contains(this)) || null;
      return null;
    }
    querySelector(selector) {
      if (this === menu && selector === 'summary') return summary;
      if (this === menu && selector.includes('[data-module-link]') && selector.includes('[aria-current]')) return links.find(link => link.hasAttribute('aria-current')) || null;
      if (this === menu && selector === '[data-module-link]') return links[0];
      if (selector === '.outline-state') return this.marker || null;
      return null;
    }
    querySelectorAll(selector) {
      if (this === menu && selector === '[data-module-link]') return links;
      if (this === menu && (selector === '.outline-state' || selector === '[data-module-link] .outline-state')) return links.map(link => link.marker);
      return [];
    }
  }
  const body = new Element('body');
  body.classList = { contains: name => name === 'aimt-classroom' };
  const menu = new Element('course-menu', body);
  const summary = new Element('course-menu-summary', menu);
  const progress = new Element('classroom-progress', body);
  const lessonTitle = new Element('lesson-title', body);
  const links = ['1', '2', '3', '4'].map(n => {
    const link = new Element(`module-link-${n}`, menu);
    link.dataset.moduleLink = n;
    link.setAttribute('data-module-link', n);
    link.marker = new Element(`module-state-${n}`, link);
    link.marker.textContent = n === '3' ? 'Current' : 'Open';
    if (n === '3') link.setAttribute('aria-current', 'step');
    return link;
  });
  const elements = new Map([body, menu, summary, progress, lessonTitle].map(element => [element.id, element]));
  document.body = body;
  document.activeElement = body;
  document.getElementById = id => elements.get(id) || null;
  document.querySelector = selector => selector === '.aimt-classroom' ? body : menu.querySelector(selector);
  document.querySelectorAll = selector => menu.querySelectorAll(selector);
  document.addEventListener = (type, callback) => {
    if (!documentListeners.has(type)) documentListeners.set(type, []);
    documentListeners.get(type).push(callback);
  };
  const mediaListeners = [];
  const media = {
    matches: desktop,
    addEventListener(type, callback) { if (type === 'change') mediaListeners.push(callback); },
    addListener(callback) { mediaListeners.push(callback); },
  };
  class MutationObserver {
    constructor(callback) { this.callback = callback; observers.push(this); }
    observe(target, options) { this.target = target; this.options = options; }
  }
  const window = { matchMedia: () => media, MutationObserver };
  runInNewContext(adapter, { document, window, MutationObserver }, { timeout: 1000, filename: 'aimt-course-classroom-preview.js' });
  return {
    document, menu, summary, progress, lessonTitle, links, media, observers,
    click(target) {
      for (const callback of documentListeners.get('click') || []) callback({ target });
    },
    escape(target) {
      const event = { target, key: 'Escape', prevented: false, preventDefault() { this.prevented = true; } };
      for (let node = target; node; node = node.parentElement) {
        for (const callback of node.listeners.get('keydown') || []) callback(event);
      }
      for (const callback of documentListeners.get('keydown') || []) callback(event);
      return event;
    },
    toggle() {
      for (const callback of menu.listeners.get('toggle') || []) callback({ target: menu });
    },
    resize(isDesktop) {
      media.matches = isDesktop;
      for (const callback of mediaListeners) callback(media);
    },
    repaint() {
      for (const observer of observers) observer.callback([]);
    },
  };
}

const adapter = await read('assets/js/aimt-course-classroom-preview.js');

test('the desktop rail survives runtime navigation without stealing lesson focus', () => {
  const fixture = classroomFixture(adapter, { desktop: true });
  assert.equal(fixture.menu.open, true);
  // The existing runtime closes the menu and focuses the lesson before the
  // adapter's later click listener runs.
  fixture.menu.open = false;
  fixture.lessonTitle.focus();
  fixture.click(fixture.links[1]);
  assert.equal(fixture.menu.open, true);
  assert.equal(fixture.document.activeElement, fixture.lessonTitle);
  fixture.menu.open = false;
  fixture.toggle();
  assert.equal(fixture.menu.open, true);
});

test('mobile contents close with Escape and return focus only when focus was inside', () => {
  const fixture = classroomFixture(adapter);
  assert.equal(fixture.menu.open, false);
  fixture.menu.open = true;
  fixture.links[1].focus();
  fixture.escape(fixture.links[1]);
  assert.equal(fixture.menu.open, false);
  assert.equal(fixture.document.activeElement, fixture.summary);
  fixture.menu.open = true;
  fixture.lessonTitle.focus();
  fixture.escape(fixture.lessonTitle);
  assert.equal(fixture.document.activeElement, fixture.lessonTitle);
  // A normal mobile module navigation stays closed and keeps route()'s focus.
  fixture.menu.open = false;
  fixture.click(fixture.links[1]);
  assert.equal(fixture.menu.open, false);
  assert.equal(fixture.document.activeElement, fixture.lessonTitle);
});

test('viewport changes keep keyboard focus in visible navigation controls', () => {
  const fixture = classroomFixture(adapter, { desktop: true });
  fixture.links[2].focus();
  fixture.resize(false);
  assert.equal(fixture.menu.open, false);
  assert.equal(fixture.document.activeElement, fixture.summary);
  fixture.resize(true);
  assert.equal(fixture.menu.open, true);
  assert.equal(fixture.document.activeElement, fixture.links[2]);
  fixture.lessonTitle.focus();
  fixture.resize(false);
  assert.equal(fixture.document.activeElement, fixture.lessonTitle);
});

test('visual progress follows existing completion labels without a second state record', () => {
  const fixture = classroomFixture(adapter);
  assert.equal(fixture.progress.style.width, '0%');
  fixture.links[0].marker.textContent = 'Complete';
  fixture.links[3].marker.textContent = 'Complete';
  fixture.repaint();
  assert.equal(fixture.progress.style.width, '50%');
  for (const link of fixture.links) link.marker.textContent = 'Complete';
  fixture.repaint();
  assert.equal(fixture.progress.style.width, '100%');
  // Observation must not include the attributes written by its own paint.
  assert.ok(fixture.observers.length > 0);
  for (const observer of fixture.observers) {
    assert.equal(observer.target, fixture.menu);
    assert.equal(observer.options.attributes, undefined);
  }
});

