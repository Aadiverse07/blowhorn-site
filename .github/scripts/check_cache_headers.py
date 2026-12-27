#!/usr/bin/env python3
"""Check live cache lifetimes for blowhorn.ai (issue #1068).

GitHub Pages serves every file with ``cache-control: max-age=600`` and
offers no way to change it, so long lifetimes for static assets come
from the Cloudflare cache rule documented in docs/deploy.md. This
script is the post-change verification for that rule: it HEADs the
home page and the hero video assets and fails unless the assets carry
a long lifetime while HTML stays short, so deploys keep propagating.

It reads the live site, so it is a manual / post-deploy check
(``make check-cache-headers``), not part of ``make site-check``.
"""

import argparse
import sys
import urllib.request

# One year, the browser TTL the Cloudflare rule sets for /assets/.
ASSET_MIN_MAX_AGE = 31_536_000
# HTML must stay at or below the origin's 600s so a deploy propagates.
HTML_MAX_MAX_AGE = 600

ASSET_PATHS = (
    "/assets/video/battalion-thunder.webm",
    "/assets/video/battalion-thunder.mp4",
    "/assets/video/battalion-thunder-poster-megaphone-1008.webp",
)
HTML_PATHS = ("/",)


def parse_max_age(cache_control):
    """Return the max-age seconds in a Cache-Control value, or None."""
    if not cache_control:
        return None
    for directive in cache_control.split(","):
        directive = directive.strip().lower()
        if directive.startswith("max-age="):
            try:
                return int(directive.removeprefix("max-age="))
            except ValueError:
                return None
    return None


def evaluate(path, cache_control):
    """Return a failure message for one path, or None when it passes."""
    max_age = parse_max_age(cache_control)
    if path in HTML_PATHS:
        if max_age is None or max_age > HTML_MAX_MAX_AGE:
            return (
                f"{path}: HTML max-age is {max_age}, want at most "
                f"{HTML_MAX_MAX_AGE} so deploys propagate"
            )
        return None
    if max_age is None or max_age < ASSET_MIN_MAX_AGE:
        return (
            f"{path}: asset max-age is {max_age}, want at least "
            f"{ASSET_MIN_MAX_AGE} (the /assets/ cache rule in "
            "docs/deploy.md is not in effect)"
        )
    return None


def head_cache_control(url):
    request = urllib.request.Request(url, method="HEAD")
    with urllib.request.urlopen(request, timeout=30) as response:
        return response.headers.get("Cache-Control")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--base-url",
        default="https://blowhorn.ai",
        help="site origin to check (default: %(default)s)",
    )
    args = parser.parse_args(argv)
    base = args.base_url.rstrip("/")

    failures = []
    for path in HTML_PATHS + ASSET_PATHS:
        try:
            cache_control = head_cache_control(base + path)
        except Exception as error:  # network, TLS, HTTP status
            failures.append(f"{path}: HEAD failed: {error}")
            continue
        print(f"{path}: cache-control: {cache_control}")
        failure = evaluate(path, cache_control)
        if failure:
            failures.append(failure)

    if failures:
        for failure in failures:
            print(f"FAIL: {failure}", file=sys.stderr)
        return 1
    print("cache lifetimes match the policy in docs/deploy.md")
    return 0


if __name__ == "__main__":
    sys.exit(main())
