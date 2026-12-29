import re
import pathlib, unittest

R = pathlib.Path(__file__).resolve().parent.parent


def read(rel):
    s=(R / rel).read_text(encoding="utf-8")
    return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s


class V428DesktopFilterBadgeTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}')
        self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
        self.assertRegex(read("README.md"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')
        for p in (R / "categories").glob("*.html"):
            self.assertRegex(p.read_text(encoding="utf-8"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')

    def test_count_is_real_element_not_pseudo(self):
        html = read("index.html")
        self.assertIn('class="desktop-filter-label"', html)
        self.assertIn('class="desktop-filter-count"', html)
        css = read("styles.css")
        # The old pseudo badge collided with .ghost.small::after
        # (48px hit area, inset:-6px 0 in styles-views.css, loaded
        # later at equal specificity) and stretched into a red bar.
        self.assertNotIn(".desktop-filter-toggle.has-filters::after", css)
        self.assertIn(".desktop-filter-count{position:absolute;top:-6px;"
                      "inset-inline-end:-6px;min-width:18px;height:18px", css)
        self.assertIn(".desktop-filter-count[hidden]{display:none}", css)
        self.assertIn(".ghost.small::after{content:\"\";position:absolute;"
                      "inset:-6px 0}", read("assets/styles-views.css"))

    def test_count_updated_and_accessible(self):
        app = read("app.js")
        self.assertIn("dt.querySelector('.desktop-filter-count')", app)
        self.assertIn("dc.hidden=!bits.length", app)
        views = read("assets/app-views.js")
        self.assertIn("btn.querySelector('.desktop-filter-label')", views)
        self.assertNotIn("btn.querySelector('span')", views)


if __name__ == "__main__":
    unittest.main()
