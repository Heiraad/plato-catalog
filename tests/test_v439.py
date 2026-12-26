import pathlib
import unittest

R = pathlib.Path(__file__).resolve().parent.parent


def read(rel):
    s=(R / rel).read_text(encoding="utf-8")
    return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s


class V439BoundedWindowTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertIn("?v=553", read("index.html"))
        self.assertIn("VERSION='v553'", read("sw.js"))
        self.assertIn("SITE_VERSION='v553'", read("app.js"))
        self.assertIn("assets/social-preview.png?v=553", read("README.md"))
        for page in (R / "categories").glob("*.html"):
            self.assertIn("assets/social-preview.png?v=553",
                          page.read_text(encoding="utf-8"))

    def test_no_huge_spacer_architecture(self):
        app = read("app.js")
        # v436/v438 exact-spacer + jump rebuild caused black fling
        # on owner Brave phone; v435 incremental window did not.
        self.assertNotIn("function jumpGridWindow", app)
        self.assertNotIn("remainingRows*m.pitch", app)
        # v443 superseded v439 bounded spacer/runway (still black
        # on owner phone): pure v435 window, no spacer machinery.
        self.assertNotIn("GRID_TOP_SPACER_CAP", app)
        self.assertNotIn("function recycleGridSpacer()", app)
        self.assertNotIn("function fillGridToScroll()", app)

    def test_rendered_runway(self):
        app = read("app.js")
        self.assertIn("innerHeight+900)renderMore()", app)
        self.assertIn("first.getBoundingClientRect().top>innerHeight+600", app)
        self.assertNotIn("innerHeight+6000", app)
        # No synchronous window rebuild in the scroll event.
        self.assertNotIn("jumpGridWindow(gridVelocity", app)

    def test_changelog(self):
        self.assertIn("v439: bounded-height catalog window", read("CHANGELOG.md"))


if __name__ == "__main__":
    unittest.main()
