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
