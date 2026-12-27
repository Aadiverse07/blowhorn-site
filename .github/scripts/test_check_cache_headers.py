import unittest

import check_cache_headers as check


class ParseMaxAgeTest(unittest.TestCase):
    def test_plain(self):
        self.assertEqual(check.parse_max_age("max-age=600"), 600)

    def test_among_directives(self):
        self.assertEqual(
            check.parse_max_age("public, max-age=31536000, immutable"),
            31536000,
        )

    def test_case_and_spacing(self):
        self.assertEqual(check.parse_max_age("Public, Max-Age=60"), 60)
        self.assertEqual(check.parse_max_age("public, max-age=60 "), 60)

    def test_missing(self):
        self.assertIsNone(check.parse_max_age(None))
        self.assertIsNone(check.parse_max_age(""))
        self.assertIsNone(check.parse_max_age("no-store"))

    def test_malformed(self):
        self.assertIsNone(check.parse_max_age("max-age=soon"))


class EvaluateTest(unittest.TestCase):
    def test_asset_with_long_lifetime_passes(self):
        self.assertIsNone(
            check.evaluate(
                "/assets/video/battalion-thunder.webm",
                "public, max-age=31536000, immutable",
            )
        )

    def test_asset_with_pages_lifetime_fails(self):
        failure = check.evaluate(
            "/assets/video/battalion-thunder.webm", "max-age=600"
        )
        self.assertIn("not in effect", failure)

    def test_asset_without_header_fails(self):
        self.assertIsNotNone(
            check.evaluate("/assets/video/battalion-thunder.mp4", None)
        )

    def test_html_with_origin_lifetime_passes(self):
        self.assertIsNone(check.evaluate("/", "max-age=600"))

    def test_html_with_long_lifetime_fails(self):
        failure = check.evaluate("/", "public, max-age=31536000")
        self.assertIn("deploys propagate", failure)

    def test_html_without_header_fails(self):
        self.assertIsNotNone(check.evaluate("/", None))


if __name__ == "__main__":
    unittest.main()
