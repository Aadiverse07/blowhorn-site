import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('./nav.js', import.meta.url), 'utf8');

// Builds the header with `focusVisible.length` menu groups. focusVisible[i]()
// says whether keyboard focus is inside group i.
function setup({ focusVisible }) {
  const timers = [];
  let nextId = 1;

  const groups = focusVisible.map((inside) => {
    const attrs = { 'aria-expanded': 'false' };
    const listeners = { trigger: {}, li: {} };
    const trigger = {
      getAttribute: (k) => (k in attrs ? attrs[k] : null),
      setAttribute: (k, v) => { attrs[k] = String(v); },
      addEventListener: (t, fn) => { listeners.trigger[t] = fn; },
      focus() {},
    };
    const li = {
      classList: { toggle() {}, remove() {}, add() {} },
      querySelector: (sel) => {
        if (sel === '.mm-trigger') return trigger;
        if (sel === ':focus-visible') return inside() ? {} : null;
        return null;
      },
      contains: () => false,
      addEventListener: (t, fn) => { listeners.li[t] = fn; },
    };
    return { attrs, listeners, li };
  });

  const header = {
    classList: { add() {}, remove() {}, toggle() {} },
    style: { setProperty() {} },
    querySelector: (sel) => (sel === '.site-nav' ? {} : null),
    querySelectorAll: (sel) => (sel === '.mm-item' ? groups.map((g) => g.li) : []),
    contains: () => false,
    addEventListener() {},
  };
  const media = { matches: true, addEventListener() {} };

  runInNewContext(source, {
    window: { matchMedia: () => media, requestAnimationFrame() {}, addEventListener() {}, removeEventListener() {} },
    document: {
      querySelector: (sel) => (sel === '.site-header' ? header : null),
      addEventListener() {},
      activeElement: null,
    },
    setTimeout: (fn, ms) => { const id = nextId++; timers.push({ id, fn, ms }); return id; },
    clearTimeout: (id) => { const i = timers.findIndex((t) => t.id === id); if (i >= 0) timers.splice(i, 1); },
  });

  const mouse = { pointerType: 'mouse' };
  return {
    expanded: (i = 0) => groups[i].attrs['aria-expanded'],
    open: (i = 0) => groups[i].listeners.trigger.click(),
    enter: (i = 0) => groups[i].listeners.li.pointerenter(mouse),
    leave: (i = 0) => groups[i].listeners.li.pointerleave(mouse),
    focusOut: (i = 0) => groups[i].listeners.li.focusout({ relatedTarget: null }),
    runTimers: () => { while (timers.length) timers.shift().fn(); },
  };
}

test('a pointer leaving a group keeps it open while keyboard focus is inside', () => {
  const nav = setup({ focusVisible: [() => true] });
  nav.open();
  assert.equal(nav.expanded(), 'true');
  nav.enter();
  nav.leave();
  nav.runTimers();
  assert.equal(nav.expanded(), 'true');
});

test('keyboard focus leaving the group still closes it', () => {
  const nav = setup({ focusVisible: [() => true] });
  nav.open();
  nav.enter();
  nav.leave();
  nav.runTimers();
  nav.focusOut();
  assert.equal(nav.expanded(), 'false');
});

test('a pointer leaving a hover-opened group closes it when no keyboard focus is inside', () => {
  const nav = setup({ focusVisible: [() => false] });
  nav.enter();
  nav.runTimers();
  assert.equal(nav.expanded(), 'true');
  nav.leave();
  nav.runTimers();
  assert.equal(nav.expanded(), 'false');
});

test('hovering another menu keeps a group open while keyboard focus is inside it', () => {
  const nav = setup({ focusVisible: [() => true, () => false] });
  nav.open(0);
  nav.enter(1);
  nav.runTimers();
  assert.equal(nav.expanded(0), 'true');
  assert.equal(nav.expanded(1), 'false');
});

test('hovering another menu still switches to it when no keyboard focus is inside the open group', () => {
  const nav = setup({ focusVisible: [() => false, () => false] });
  nav.open(0);
  nav.enter(1);
  nav.runTimers();
  assert.equal(nav.expanded(0), 'false');
  assert.equal(nav.expanded(1), 'true');
});

test('clicking another menu trigger switches to it even while keyboard focus is inside the open group', () => {
  const nav = setup({ focusVisible: [() => true, () => false] });
  nav.open(0);
  nav.open(1);
  assert.equal(nav.expanded(0), 'false');
  assert.equal(nav.expanded(1), 'true');
});
