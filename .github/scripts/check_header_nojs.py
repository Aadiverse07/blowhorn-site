#!/usr/bin/env python3
"""Fail if the site header stays over the page on a small screen without JavaScript.

Without assets/js/nav.js the header lists every menu group open, so it is far
taller than the screen and must scroll away with the page (issue #1500). This
check opens the built home page in headless Chrome, in a frame that runs no
scripts, scrolls past the header and fails if any of it is still in view.

Chrome is found and run as check_docs_layout.py does it.

Usage: check_header_nojs.py [BUILD_DIR]

Exit status: 0 when the header scrolls away, 1 when it stays, 2 when the check
cannot run (no build, no Chrome, no header, or a page too short to scroll).
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from check_docs_layout import RESULT_PATH, find_chrome, measure

HOME = "/index.html"
# A phone, and a tablet just under the header's 1080px breakpoint.
VIEWPORTS = ((390, 844), (1024, 900))

HARNESS = """<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>header without scripts</title></head>
<body style="margin:0">
<script>
(async () => {
  const post = (data) => fetch("__RESULT__", { method: "POST", body: JSON.stringify(data) });
  try {
    const results = [];
    for (const [width, height] of __VIEWPORTS__) {
      const f = document.createElement("iframe");
      // Same origin so this page can measure it, and no allow-scripts.
      f.sandbox = "allow-same-origin";
      f.style.cssText = `display:block;border:0;width:${width}px;height:${height}px`;
      const loaded = new Promise((resolve) => { f.onload = resolve; });
      f.src = "__HOME__";
      document.body.appendChild(f);
      await loaded;
      const win = f.contentWindow;
      const header = f.contentDocument.querySelector(".site-header");
      if (!header) throw new Error("the home page has no site header");
      const target = Math.ceil(header.getBoundingClientRect().bottom + win.scrollY) + 1;
      win.scrollTo({ top: target, behavior: "instant" });
      if (win.scrollY < target - 1) throw new Error(`the page cannot scroll past the header at ${width}px`);
      results.push({ width, visible: Math.round(header.getBoundingClientRect().bottom) });
      f.remove();
    }
    await post({ results });
  } catch (err) {
    await post({ error: String((err && err.message) || err) });
  }
})();
</script>
</body></html>
"""


def harness_html() -> bytes:
    return (
        HARNESS.replace("__VIEWPORTS__", json.dumps([list(v) for v in VIEWPORTS]))
        .replace("__HOME__", HOME)
        .replace("__RESULT__", RESULT_PATH)
        .encode("utf-8")
    )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("build_dir", nargs="?", default="public")
    args = parser.parse_args(argv)
    build_dir = Path(args.build_dir).resolve()
    try:
        if not (build_dir / HOME.lstrip("/")).is_file():
            raise FileNotFoundError(f"{build_dir}{HOME} does not exist: build the site first")
        results = measure(build_dir, [HOME], find_chrome(), harness=harness_html())
    except (FileNotFoundError, RuntimeError) as err:
        print(f"check-header-nojs: {err}", file=sys.stderr)
        return 2
    problems = [f"{r['width']}px: {r['visible']}px of the header stays in view" for r in results if r["visible"] > 0]
    if problems:
        print("\n".join(problems), file=sys.stderr)
        return 1
    print(f"check-header-nojs: the header scrolls away without scripts at {', '.join(str(w) for w, _ in VIEWPORTS)}px")
    return 0


if __name__ == "__main__":
    sys.exit(main())
