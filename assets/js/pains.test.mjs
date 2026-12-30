import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// pains.js is a classic script. With no document it only publishes its pure
// helpers, which is all this test needs.
const source = readFileSync(new URL("./pains.js", import.meta.url), "utf8");
const sandbox = {};
sandbox.globalThis = sandbox;
vm.runInNewContext(source, sandbox);
const { nextIndex, shouldAutoplay, DWELL_MS } = sandbox.BlowhornPains;

function createRuntime() {
  class Element {
    constructor() {
      this.attributes = new Map();
      this.listeners = new Map();
      this.textContent = "";
      this.hidden = true;
      this.innerHTMLWrites = 0;
      this._innerHTML = "";
      this.classList = {
        values: new Set(),
        toggle(name, force) {
          const add = force === undefined ? !this.values.has(name) : force;
          if (add) this.values.add(name); else this.values.delete(name);
          return add;
        },
        add(name) { this.values.add(name); },
        remove(name) { this.values.delete(name); },
      };
    }
    set innerHTML(value) { this._innerHTML = value; this.innerHTMLWrites += 1; }
    get innerHTML() { return this._innerHTML; }
    setAttribute(name, value) { this.attributes.set(name, String(value)); }
    getAttribute(name) { return this.attributes.get(name) ?? null; }
    hasAttribute(name) { return this.attributes.has(name); }
    removeAttribute(name) { this.attributes.delete(name); }
    addEventListener(name, listener) {
      const listeners = this.listeners.get(name) ?? [];
      listeners.push(listener);
      this.listeners.set(name, listeners);
    }
    dispatch(name, event = {}) {
      for (const listener of this.listeners.get(name) ?? []) {
        listener({ type: name, target: this, key: "", preventDefault() {}, ...event });
      }
    }
    get offsetWidth() { return 100; }
  }

  const stage = new Element();
  const dock = new Element();
  const pauseBtn = new Element();
  const status = new Element();
  const rows = Array.from({ length: 3 }, () => new Element());
  const tabs = Array.from({ length: 3 }, (_, i) => {
    const tab = new Element();
    tab.setAttribute("title", `Pain ${i + 1}`);
    return tab;
  });
  stage.querySelectorAll = (selector) => selector === "[data-pain-row]" ? rows : tabs;
  stage.querySelector = (selector) => ({
    "[data-pains-dock]": dock,
    "[data-pains-pause]": pauseBtn,
    "[data-pains-status]": status,
  })[selector] ?? null;
  const document = {
    hidden: false,
    querySelector: () => stage,
    addEventListener() {},
  };
  const window = { matchMedia: () => ({ matches: false, addEventListener() {} }) };
  let intersectionCallback;
  class IntersectionObserver {
    constructor(callback) { intersectionCallback = callback; }
    observe() {}
  }
  window.IntersectionObserver = IntersectionObserver;
  const runtime = { globalThis: null, document, window, IntersectionObserver, setTimeout: () => 1, clearTimeout() {} };
  runtime.globalThis = runtime;
  vm.runInNewContext(source, runtime);
  return {
    stage, dock, pauseBtn, rows, tabs,
    enterView() { intersectionCallback([{ intersectionRatio: 0.5 }]); },
  };
}

test("nextIndex walks the pains and wraps", () => {
  assert.equal(nextIndex(0, 5), 1);
  assert.equal(nextIndex(4, 5), 0);
  assert.equal(nextIndex(0, 0), 0);
});

test("autoplay needs the stage in view and nobody on it", () => {
  const playing = { inView: true, tabHidden: false, hovered: false, focused: false, held: false, stopped: false };
  assert.equal(shouldAutoplay(playing), true);
  for (const key of ["tabHidden", "hovered", "focused", "held", "stopped"]) {
    assert.equal(shouldAutoplay({ ...playing, [key]: true }), false, key);
  }
  assert.equal(shouldAutoplay({ ...playing, inView: false }), false);
});

test("each pain stays long enough to read both sides", () => {
  assert.ok(DWELL_MS >= 5000);
});

test("hover and focus changes do not replace the Play button icon", () => {
  const { stage, pauseBtn } = createRuntime();
  const initialWrites = pauseBtn.innerHTMLWrites;

  stage.dispatch("pointerenter");
  stage.dispatch("pointerleave");
  stage.dispatch("focusin");
  stage.dispatch("focusout");
  assert.equal(pauseBtn.innerHTMLWrites, initialWrites);

  pauseBtn.dispatch("click");
  assert.equal(pauseBtn.getAttribute("aria-label"), "Play motion");
  assert.equal(pauseBtn.innerHTMLWrites, initialWrites + 1);
  assert.equal(pauseBtn.classList.values.has("is-paused"), true);
  assert.equal(pauseBtn.getAttribute("aria-pressed"), null);
});

test("Play clears current pointer and focus holds, then later holds and tile picks pause", () => {
  const runtime = createRuntime();
  runtime.enterView();
  runtime.stage.dispatch("pointerenter");
  runtime.stage.dispatch("focusin");
  runtime.tabs[1].dispatch("click");
  assert.equal(runtime.stage.hasAttribute("data-playing"), false);

  runtime.pauseBtn.dispatch("click");
  assert.equal(runtime.stage.hasAttribute("data-playing"), true);

  runtime.stage.dispatch("pointerleave");
  runtime.stage.dispatch("pointerenter");
  assert.equal(runtime.stage.hasAttribute("data-playing"), false);
  runtime.stage.dispatch("pointerleave");
  runtime.stage.dispatch("focusin");
  assert.equal(runtime.stage.hasAttribute("data-playing"), false);
  runtime.stage.dispatch("focusout");
  assert.equal(runtime.stage.hasAttribute("data-playing"), true);

  runtime.tabs[2].dispatch("click");
  assert.equal(runtime.stage.hasAttribute("data-playing"), false);
});

test("pause buttons that change their label do not also set aria-pressed", () => {
  const read = (path) => readFileSync(new URL(`../../layouts/_partials/${path}`, import.meta.url), "utf8");
  for (const [path, hook] of [
    ["home/pains.html", "data-pains-pause"],
    ["home/platform-deck.html", "data-plat-deck-pause"],
    ["integrations/platform-views.html", "data-constellation-pause"],
    ["hero-video.html", 'data-film="pause"'],
  ]) {
    const tag = read(path).match(new RegExp(`<button[^>]*${hook}[^>]*>`));
    assert.ok(tag, path);
    assert.doesNotMatch(tag[0], /aria-pressed/, path);
  }
  for (const file of ["pains.js", "platform-deck.js", "home-signal.js", "hero-video.js"]) {
    const script = readFileSync(new URL(`./${file}`, import.meta.url), "utf8");
    assert.doesNotMatch(script, /\b(pauseBtn|pause)\.setAttribute\(['"]aria-pressed/, file);
  }
});
