import pathlib
import unittest

R = pathlib.Path(__file__).resolve().parent.parent


def read(rel):
    return (R / rel).read_text(encoding="utf-8")


class V438BlackFlingTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertIn("?v=438", read("index.html"))
        self.assertIn("VERSION='v438'", read("sw.js"))
        self.assertIn("SITE_VERSION='v438'", read("app.js"))
        self.assertIn("assets/social-preview.png?v=438", read("README.md"))
        for page in (R / "categories").glob("*.html"):
            self.assertIn("assets/social-preview.png?v=438",
                          page.read_text(encoding="utf-8"))

    def test_spacers_outside_grid(self):
        html = read("index.html")
        self.assertIn('id="gridSpacerTop"', html)
        self.assertIn('id="gridSpacerBottom"', html)
        self.assertLess(html.index('id="gridSpacerTop"'), html.index('id="grid"'))
        self.assertLess(html.index('id="grid"'), html.index('id="gridSpacerBottom"'))
        app = read("app.js")
        # The huge unrendered height must not live as grid padding.
        self.assertNotIn("grid.style.paddingTop", app)
        self.assertNotIn("grid.style.paddingBottom", app)
        self.assertIn("function setGridSpacers(top,bottom)", app)
        self.assertIn(".grid-spacer{height:0", read("styles.css"))

    def test_synchronous_fast_fling_jump(self):
        app = read("app.js")
        self.assertIn("gridVelocity", app)
        self.assertIn("Math.abs(gridVelocity)>1800", app)
        self.assertIn("jumpGridWindow(gridVelocity>=0?1:-1)", app)
        self.assertIn("function jumpGridWindow(forceDir=0)", app)
        # Churn guards during the fling.
        self.assertIn("performance.now()<gridFastUntil", app)
        self.assertIn("i-startShown<24", app)

    def test_changelog(self):
        self.assertIn("v438: black fast-fling viewport fixed", read("CHANGELOG.md"))


if __name__ == "__main__":
    unittest.main()
