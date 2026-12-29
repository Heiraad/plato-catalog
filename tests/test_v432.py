import re
import pathlib, unittest

R = pathlib.Path(__file__).resolve().parent.parent


def read(rel):
    s=(R / rel).read_text(encoding="utf-8")
    return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s


class V432CloudflareAnalyticsTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}')
        self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
        self.assertRegex(read("README.md"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')
        for p in (R / "categories").glob("*.html"):
            self.assertRegex(p.read_text(encoding="utf-8"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')

    def test_beacon_and_csp_main_and_categories(self):
        token = "e7b8bef5a232473592138f79833aca75"
        pages = [read("index.html")] + [
            p.read_text(encoding="utf-8")
            for p in sorted((R / "categories").glob("*.html"))]
        self.assertEqual(len(pages), 34)
        for page in pages:
            self.assertIn("https://static.cloudflareinsights.com/beacon.min.js", page)
            self.assertIn(token, page)
            self.assertIn("script-src 'self' https://static.cloudflareinsights.com", page)
            self.assertIn("https://cloudflareinsights.com", page)
        # Generator keeps it on future refreshes.
        seo = read("build_seo.py")
        self.assertIn("cloudflareinsights.com/beacon.min.js", seo)
        self.assertIn(token, seo)


if __name__ == "__main__":
    unittest.main()
