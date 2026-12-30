#!/usr/bin/env python3
"""Tests for check-site-contract.py's redirect and Markdown export checks.

Run with `make test-scripts` (CI runs it too).
"""

import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).with_name("check-site-contract.py")
spec = importlib.util.spec_from_file_location("check_site_contract", SCRIPT)
contract = importlib.util.module_from_spec(spec)
spec.loader.exec_module(contract)


def alias(target):
    return (
        "<!DOCTYPE html><html lang=\"en\"><head>"
        f"<title>{target}</title><link rel=\"canonical\" href=\"{target}\">"
        f"<meta charset=\"utf-8\"><meta http-equiv=\"refresh\" content=\"0; url={target}\">"
        "</head><body></body></html>"
    )


class RedirectCheckTest(unittest.TestCase):
    def check(self, files):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for name, text in files.items():
                path = root / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(text, encoding="utf-8")
            return contract.check_redirects(root)

    def test_alias_pages_pass(self):
        self.assertEqual(self.check({page: alias(target) for page, target in contract.REDIRECTS.items()}), [])

    def test_missing_alias_fails(self):
        problems = self.check({})
        self.assertEqual(len(problems), len(contract.REDIRECTS))
        self.assertIn("is not published", problems[0])

    def test_wrong_target_fails(self):
        files = {page: alias(target) for page, target in contract.REDIRECTS.items()}
        files["privacy.html"] = alias("https://blowhorn.ai/")
        problems = self.check(files)
        self.assertEqual(len(problems), 2)
        self.assertTrue(all(p.startswith("/privacy.html") for p in problems))

    def test_old_legal_urls_are_listed(self):
        self.assertEqual(contract.REDIRECTS["privacy.html"], "https://blowhorn.ai/legal/privacy/")
        self.assertEqual(contract.REDIRECTS["terms.html"], "https://blowhorn.ai/legal/terms/")



    def test_action_matrix_url_is_a_contract(self):
        """HelpTips deep-link to /integrations/actions/ and its group and action anchors."""
        page = "integrations/actions/index.html"
        self.assertIn(page, contract.PAGES)
        ids = contract.PAGES[page]
        self.assertIn("main", ids)
        self.assertIn("matrix-title", ids)
        root = Path(__file__).resolve().parents[2]
        registry = json.loads((root / "data/routes.json").read_text(encoding="utf-8"))
        for group in registry["groups"]:
            self.assertIn(f"group-{group['id']}", ids)
        # Reply folded into Comment or reply; links already out there still land.
        for anchor in ("action-comment", "action-reply"):
            self.assertIn(anchor, ids)


class UnpublishedCheckTest(unittest.TestCase):
    def check(self, names):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for name in names:
                path = root / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text("x", encoding="utf-8")
            return contract.check_unpublished(root)

    def test_thanks_page_alone_passes(self):
        self.assertEqual(self.check(["coming-soon/thanks/index.html", "coming-soon/thanks/index.md"]), [])

    def test_coming_soon_section_page_fails(self):
        self.assertEqual(
            self.check(["coming-soon/index.html", "coming-soon/index.md"]),
            ["/coming-soon/index.html must not be published", "/coming-soon/index.md must not be published"],
        )


class ScrollTableCheckTest(unittest.TestCase):
    good = '<section class="compare-scroll card-plain" aria-label="A table" tabindex="0"></section>'

    def check(self, html):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "compare").mkdir()
            (root / "compare/index.html").write_text(html, encoding="utf-8")
            return contract.check_scroll_tables(root)

    def test_focusable_named_region_passes(self):
        self.assertEqual(self.check(self.good), [])

    def test_div_with_region_role_passes(self):
        self.assertEqual(self.check(self.good.replace("section", "div").replace("<div ", '<div role="region" ')), [])

    def test_plain_div_fails(self):
        self.assertEqual(len(self.check(self.good.replace("section", "div"))), 1)

    def test_missing_attribute_fails(self):
        for attribute in (' aria-label="A table"', ' tabindex="0"'):
            with self.subTest(attribute=attribute):
                problems = self.check(self.good.replace(attribute, ""))
                self.assertEqual(len(problems), 1)
                self.assertIn("/compare/index.html", problems[0])


class LlmsContentCheckTest(unittest.TestCase):
    url = "https://blowhorn.ai/integrations/actions/index.md"
    markdown = "# All actions\n\n| Action | Platform |\n| --- | --- |\n| Post | LinkedIn |\n"

    def record(self, url, body):
        separator = "-" * 80
        return f"{separator}\ntitle: Actions\nurl: {url}\n{separator}\n{body}\n"

    def check(self, full, markdown=None, index=None, base_url=""):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "llms-full.txt").write_text(full, encoding="utf-8")
            (root / "llms.txt").write_text(
                index if index is not None else f"- [Actions]({self.url})\n",
                encoding="utf-8",
            )
            if markdown is not None:
                page = root / "integrations/actions/index.md"
                page.parent.mkdir(parents=True)
                page.write_text(markdown, encoding="utf-8")
            return contract.check_llms_content(root, base_url)

    def test_matching_markdown_passes(self):
        self.assertEqual(self.check(self.record(self.url, self.markdown), self.markdown), [])

    def test_empty_or_raw_content_fails(self):
        for body in ("", '{{< supported-actions "linkedin" >}}'):
            with self.subTest(body=body):
                self.assertIn("content differs", self.check(self.record(self.url, body), self.markdown)[0])

    def test_missing_markdown_file_fails(self):
        self.assertIn("references missing Markdown", self.check(self.record(self.url, self.markdown))[0])

    def test_missing_export_entry_fails(self):
        full = self.record("https://blowhorn.ai/tags/", "")
        self.assertIn("omits Markdown listed", self.check(full, self.markdown)[0])

    def test_non_markdown_entries_are_allowed(self):
        full = self.record(self.url, self.markdown) + self.record("https://blowhorn.ai/tags/", "")
        self.assertEqual(self.check(full, self.markdown), [])

    def test_deployment_below_a_path(self):
        base = "https://example.com/preview/"
        url = base + "integrations/actions/index.md"
        self.assertEqual(self.check(self.record(url, self.markdown), self.markdown,
                                    f"- [Actions]({url})\n", base), [])


if __name__ == "__main__":
    unittest.main()
