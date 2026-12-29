import re
import pathlib
import unittest

R = pathlib.Path(__file__).resolve().parent.parent


def read(rel):
    s=(R / rel).read_text(encoding="utf-8")
    return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s


class V439BoundedWindowTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}')
        self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
        self.assertIn('platodex-version',read("app.js"))
        self.assertRegex(read("README.md"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')
        for page in (R / "categories").glob("*.html"):
            self.assertRegex(page.read_text(encoding="utf-8"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')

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
