import pathlib
import unittest

R = pathlib.Path(__file__).resolve().parent.parent


def read(rel):
    s=(R / rel).read_text(encoding="utf-8")
    return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s


class V438BlackFlingTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertIn("?v=544", read("index.html"))
        self.assertIn("VERSION='v544'", read("sw.js"))
        self.assertIn("SITE_VERSION='v544'", read("app.js"))
        self.assertIn("assets/social-preview.png?v=544", read("README.md"))
        for page in (R / "categories").glob("*.html"):
            self.assertIn("assets/social-preview.png?v=544",
                          page.read_text(encoding="utf-8"))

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
