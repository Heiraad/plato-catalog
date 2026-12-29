import re
import pathlib
import unittest

R = pathlib.Path(__file__).resolve().parent.parent


def read(rel):
    s=(R / rel).read_text(encoding="utf-8")
    return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s


class V433ReportCenterTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}')
        self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
        self.assertIn('platodex-version',read("app.js"))
        self.assertRegex(read("README.md"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')
        for page in (R / "categories").glob("*.html"):
            self.assertRegex(page.read_text(encoding="utf-8"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')

    def test_modal_markup_and_entry(self):
        html = read("index.html")
        for needle in ('id="reportOpen"', 'id="reportCenter"',
                       'role="dialog"', 'aria-modal="true"',
                       'id="reportText"', 'maxlength="2000"',
                       'id="reportId"', 'id="reportPreview"',
                       'id="reportCopy"', 'id="reportGithub"',
                       'id="reportClear"'):
            self.assertIn(needle, html)

    def test_automatic_capture_is_bounded_and_local(self):
        js = read("app.js")
        for needle in ("platodex-debug-v1", "sessionStorage",
                       "slice(-20)", "unhandledrejection",
                       "nativeConsoleError", "debugError('resource'",
                       "debugAction(name)"):
            self.assertIn(needle, js)
        # No automatic network send for debug data.
        self.assertNotIn("sendBeacon", js)

    def test_report_url_is_sanitised(self):
        js = read("app.js")
        self.assertIn("function reportSafeUrl()", js)
        self.assertIn("return base+'#profile'", js)
        self.assertIn("return base+'#cart'", js)
        self.assertIn("template:'bug_report.yml'", js)
        self.assertIn("issues/new?", js)

    def test_all_languages_have_report_strings(self):
        js = read("app.js")
        for lang in ("en", "fa", "es", "fr", "ar"):
            self.assertIn(f"I18N.{lang},{{reportBug:", js)

    def test_modal_guards(self):
        app = read("app.js")
        views = read("assets/app-views.js")
        self.assertIn("!$('#reportCenter')?.hidden", app)
        self.assertGreaterEqual(views.count("!$('#reportCenter')?.hidden"), 3)
        self.assertIn("textarea,summary", views)


if __name__ == "__main__":
    unittest.main()
