import re
import pathlib
import unittest

R = pathlib.Path(__file__).resolve().parent.parent


def read(rel):
    s=(R / rel).read_text(encoding="utf-8")
    return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s


class V438BlackFlingTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}')
        self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
        self.assertIn('platodex-version',read("app.js"))
        self.assertRegex(read("README.md"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')
        for page in (R / "categories").glob("*.html"):
            self.assertRegex(page.read_text(encoding="utf-8"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')

    def test_spacers_outside_grid(self):
        # v443 superseded v438 (REJECTED on owner phone): spacer
        # elements removed, v435 grid paddingTop window restored.
        html = read("index.html")
        self.assertNotIn('id="gridSpacerTop"', html)
        self.assertNotIn('id="gridSpacerBottom"', html)
        app = read("app.js")
        self.assertIn("grid.style.paddingTop", app)
        self.assertNotIn("function setGridSpacers(top,bottom)", app)
        self.assertNotIn(".grid-spacer{height:0", read("styles.css"))

    def test_synchronous_fast_fling_jump(self):
        app = read("app.js")
        self.assertIn("gridVelocity", app)
        self.assertIn("Math.abs(gridVelocity)>1800", app)
        self.assertNotIn("jumpGridWindow", app)
        self.assertNotIn("function recycleGridSpacer()", app)
        # Churn guards during the fling kept; eager batch reverted.
        self.assertIn("performance.now()<gridFastUntil", app)
        self.assertNotIn("i-startShown<24", app)

    def test_changelog(self):
        self.assertIn("v438: black fast-fling viewport fixed", read("CHANGELOG.md"))


if __name__ == "__main__":
    unittest.main()
