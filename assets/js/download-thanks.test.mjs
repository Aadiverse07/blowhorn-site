import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// download-thanks.js is a classic script, so each test runs it in a fake page.
// The page holds a #download-fallback link and a fake
// performance.getEntriesByType; the navigation type decides whether the timer
// (and so the download) starts.
const source = readFileSync(new URL("./download-thanks.js", import.meta.url), "utf8");

// The URL the download navigates to.
const LINK = "https://github.com/blowhorn-ai/blowhorn-site/releases/download/v3.0.4/Blowhorn-3.0.4-mac-universal.dmg";

function loadPage({ navType = "navigate", hasLink = true, hasPerformance = true } = {}) {
  let timerFn = null;
  let timerMs = null;
  let href = null;

  const link = hasLink ? { id: "download-fallback", href: LINK } : null;

  const location = {
    get href() {
      return href;
    },
    set href(value) {
      href = value;
    },
  };

  const window = {
    location,
    setTimeout(fn, ms) {
      timerFn = fn;
      timerMs = ms;
    },
  };

  let performance = null;
  if (hasPerformance) {
    performance = {
      getEntriesByType(type) {
        if (type === "navigation") {
          return [{ type: navType }];
        }
        return [];
      },
    };
    window.performance = performance;
  }

  const document = {
    getElementById(id) {
      return id === "download-fallback" ? link : null;
    },
  };

  const context = vm.createContext({ window, document, performance });
  vm.runInContext(source, context);

  return {
    timer: timerFn ? { fn: timerFn, ms: timerMs } : null,
    href() {
      return href;
    },
    runTimer() {
      if (timerFn) timerFn();
    },
  };
}

test("navigate starts the download timer", () => {
  const { timer, runTimer, href } = loadPage({ navType: "navigate" });
  assert.ok(timer, "a timer is scheduled for a new visit");
  assert.equal(timer.ms, 400);
  runTimer();
  assert.equal(href(), LINK, "window.location.href becomes the link href");
});

test("reload does not start the download", () => {
  const { timer, href } = loadPage({ navType: "reload" });
  assert.equal(timer, null, "no timer is scheduled on reload");
  assert.equal(href(), null, "window.location.href does not change");
});

test("back_forward does not start the download", () => {
  const { timer, href } = loadPage({ navType: "back_forward" });
  assert.equal(timer, null, "no timer is scheduled on back/forward");
  assert.equal(href(), null, "window.location.href does not change");
});

test("an unrecognized navigation type does not start the download", () => {
  const { timer, href } = loadPage({ navType: "unknown" });
  assert.equal(timer, null, "no timer is scheduled for an unrecognized navigation type");
  assert.equal(href(), null, "window.location.href does not change");
});

test("without the performance API the download starts", () => {
  const { timer, runTimer, href } = loadPage({ hasPerformance: false });
  assert.ok(timer, "a timer is scheduled when nav is missing");
  runTimer();
  assert.equal(href(), LINK, "window.location.href becomes the link href");
});

test("without #download-fallback nothing happens", () => {
  const { timer, href } = loadPage({ hasLink: false });
  assert.equal(timer, null, "no timer is scheduled without the fallback link");
  assert.equal(href(), null, "window.location.href does not change");
});
