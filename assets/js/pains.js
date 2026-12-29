// The "Sound familiar?" stage (layouts/_partials/home/pains.html). The
// server renders every pain as a list; with motion allowed this script
// marks the stage live (data-live), and the CSS then shows one pain at a
// time, its picture changing from the pain to the relief. The script only
// moves is-on, the dock's pressed state and inert on the hidden rows.
// It plays through the pains while about half the stage is in view, the
// tab is visible, and neither the pointer nor the focus is on it; the
// first pick stops it for good, until the reader presses Play motion.
// Under prefers-reduced-motion the list stays as served, with every pain
// readable. It follows the setting live, in both directions.
(function () {
  var DWELL_MS = 7000;

  function nextIndex(i, n) {
    return n > 0 ? (((i + 1) % n) + n) % n : 0;
  }

  function shouldAutoplay(state) {
    return !!(state.inView && !state.tabHidden && !state.hovered && !state.focused && !state.held && !state.stopped);
  }

  if (typeof globalThis !== "undefined") {
    globalThis.BlowhornPains = { nextIndex: nextIndex, shouldAutoplay: shouldAutoplay, DWELL_MS: DWELL_MS };
  }

  if (typeof document === "undefined") return;
  var stage = document.querySelector("[data-pains]");
  if (!stage) return;
  var rows = Array.prototype.slice.call(stage.querySelectorAll("[data-pain-row]"));
  var tabs = Array.prototype.slice.call(stage.querySelectorAll("[data-pain-tab]"));
  var dock = stage.querySelector("[data-pains-dock]");
  var pauseBtn = stage.querySelector("[data-pains-pause]");
  var status = stage.querySelector("[data-pains-status]");
  var n = rows.length;
  if (!dock || n < 2 || tabs.length !== n) return;

  var PAUSE_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
  var PLAY_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
  var lastPaused = null;

  var motionQuery = null;
  try { motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)"); } catch (e) {}

  var state = { inView: false, tabHidden: !!document.hidden, hovered: false, focused: false, held: false, stopped: false };
  var live = false;
  var current = 0;
  var timer = 0;
  var seen = false;

  function render(announce) {
    rows.forEach(function (row, i) {
      var on = i === current;
      row.classList.toggle("is-on", on);
      if (live && !on) row.setAttribute("inert", ""); else row.removeAttribute("inert");
    });
    tabs.forEach(function (tab, i) {
      var on = i === current;
      tab.classList.toggle("is-on", on);
      tab.setAttribute("aria-pressed", on ? "true" : "false");
    });
    if (announce && status) status.textContent = tabs[current].getAttribute("title") || "";
  }

  function syncPause() {
    if (!pauseBtn) return;
    var paused = state.held || state.stopped;
    if (lastPaused !== paused) {
      lastPaused = paused;
      pauseBtn.setAttribute("aria-pressed", paused ? "true" : "false");
      pauseBtn.setAttribute("aria-label", paused ? "Play motion" : "Pause motion");
      pauseBtn.innerHTML = paused ? PLAY_ICON : PAUSE_ICON;
    }
    if (shouldAutoplay(state)) stage.setAttribute("data-playing", ""); else stage.removeAttribute("data-playing");
  }

  function schedule() {
    clearTimeout(timer);
    timer = 0;
    syncPause();
    if (!live || !shouldAutoplay(state)) return;
    timer = setTimeout(function () {
      timer = 0;
      if (!live || !shouldAutoplay(state)) return;
      current = nextIndex(current, n);
      render(false);
      schedule();
    }, DWELL_MS);
  }

  // Plays the shown pain's picture from the start: the animation restarts
  // when is-on comes back after a reflow.
  function replay() {
    var row = rows[current];
    row.classList.remove("is-on");
    void row.offsetWidth;
    row.classList.add("is-on");
  }

  function pick(i) {
    state.stopped = true;
    // Picking the pain already shown plays its picture again.
    if (i === current) replay();
    current = i;
    render(true);
    schedule();
  }

  function setLive(on) {
    live = on;
    if (on) {
      stage.setAttribute("data-live", "");
      dock.hidden = false;
    } else {
      stage.removeAttribute("data-live");
      stage.removeAttribute("data-playing");
      dock.hidden = true;
    }
    render(false);
    schedule();
  }

  tabs.forEach(function (tab, i) {
    tab.addEventListener("click", function () { pick(i); });
  });
  dock.addEventListener("keydown", function (event) {
    var step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step || tabs.indexOf(event.target) < 0) return;
    event.preventDefault();
    var i = (tabs.indexOf(event.target) + step + n) % n;
    tabs[i].focus();
    pick(i);
  });
  if (pauseBtn) {
    pauseBtn.addEventListener("click", function () {
      var paused = state.held || state.stopped;
      state.held = !paused;
      state.stopped = false;
      if (paused) {
        state.hovered = false;
        state.focused = false;
      }
      schedule();
    });
  }
  stage.addEventListener("pointerenter", function () { state.hovered = true; schedule(); });
  stage.addEventListener("pointerleave", function () { state.hovered = false; schedule(); });
  stage.addEventListener("focusin", function () { state.focused = true; schedule(); });
  stage.addEventListener("focusout", function () { state.focused = false; schedule(); });
  document.addEventListener("visibilitychange", function () { state.tabHidden = !!document.hidden; schedule(); });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      state.inView = entries[entries.length - 1].intersectionRatio >= 0.5;
      // The first pain starts its story when the stage is first seen, not
      // at page load.
      if (state.inView && !seen && live) { seen = true; replay(); }
      schedule();
    }, { threshold: [0, 0.5, 1] }).observe(stage);
  }

  function followMotion() { setLive(!(motionQuery && motionQuery.matches)); }
  if (motionQuery) {
    if (motionQuery.addEventListener) motionQuery.addEventListener("change", followMotion);
    else if (motionQuery.addListener) motionQuery.addListener(followMotion);
  }
  followMotion();
})();
