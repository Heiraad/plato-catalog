import pathlib
import unittest

R = pathlib.Path(__file__).resolve().parent.parent


def read(rel):
    s=(R / rel).read_text(encoding="utf-8")
    return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s


class V434ReportNoAccountTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertIn("?v=552", read("index.html"))
        self.assertIn("VERSION='v552'", read("sw.js"))
        self.assertIn("SITE_VERSION='v552'", read("app.js"))
        self.assertIn("assets/social-preview.png?v=552", read("README.md"))
        for page in (R / "categories").glob("*.html"):
            self.assertIn("assets/social-preview.png?v=552",
                          page.read_text(encoding="utf-8"))

    def test_share_is_main_path_github_labelled(self):
        html = read("index.html")
        for needle in ('id="reportShare"', 'data-i18n="reportShare"',
                       'id="reportActions"',
                       'data-i18n="reportGithubNote"',
                       "needs a GitHub account",
                       "No GitHub account needed"):
            self.assertIn(needle, html)
        # Share comes before GitHub in the action order.
        self.assertLess(html.index('id="reportShare"'),
                        html.index('id="reportGithub"'))
        self.assertLess(html.index('id="reportCopy"'),
                        html.index('id="reportGithub"'))

    def test_share_logic_and_fallback(self):
        js = read("app.js")
        for needle in ("navigator.share", "AbortError",
                       "typeof navigator.share==='function'",
                       "no-share", "reportErrorOne", "reportActionOne",
                       "pointer:fine"):
            self.assertIn(needle, js)
        # Still nothing auto-sent.
        self.assertNotIn("sendBeacon", js)

    def test_all_languages_have_share_strings(self):
        js = read("app.js")
        self.assertEqual(js.count("reportShare:"), 5)
        self.assertEqual(js.count("reportGithubNote:"), 5)
        self.assertEqual(js.count("reportErrorOne:"), 5)

    def test_button_hierarchy_css(self):
        css = read("assets/styles-views.css")
        for needle in (".report-actions{display:grid",
                       "#reportGithub small", ".report-clear{",
                       ".report-head{position:sticky",
                       "#reportShare[hidden]"):
            self.assertIn(needle, css)


if __name__ == "__main__":
    unittest.main()
