import pathlib
import unittest

R = pathlib.Path(__file__).resolve().parent.parent


def read(rel):
    s=(R / rel).read_text(encoding="utf-8")
    return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s


class V435HideFiltersFinalizedTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertIn("?v=544", read("index.html"))
        self.assertIn("VERSION='v544'", read("sw.js"))
        self.assertIn("SITE_VERSION='v544'", read("app.js"))
        self.assertIn("assets/social-preview.png?v=544", read("README.md"))
        for page in (R / "categories").glob("*.html"):
            self.assertIn("assets/social-preview.png?v=544",
                          page.read_text(encoding="utf-8"))

    def test_finalized_not_experiment(self):
        views = read("assets/app-views.js")
        css = read("styles.css")
        self.assertIn("finalized v435", views)
        self.assertIn("finalized v435", css)
        self.assertNotIn("v427 experiment", views)
        self.assertNotIn("v427 experiment", css)
        self.assertIn("Hide/Show filters collapses", read("README.md"))
        self.assertIn("v435: desktop Hide/Show filters finalized",
                      read("CHANGELOG.md"))

    def test_behavior_preserved(self):
        views = read("assets/app-views.js")
        css = read("styles.css")
        # Remembered on device, same button shows again.
        self.assertIn("plato-desktop-filters-hidden", views)
        self.assertIn("desktopFiltersHidden=!desktopFiltersHidden", views)
        # Deterministic Opera-safe closing, desktop catalog only.
        self.assertIn(
            "const hideNow=desktopFiltersHidden&&innerWidth>860"
            "&&state.view==='catalog'", views)
        self.assertIn("layout.style.gridTemplateColumns='0px minmax(0,1fr)'",
                      views)
        # Mobile keeps the bottom sheet; toggle is desktop only.
        self.assertIn(".desktop-filter-toggle{display:none}", css)
        self.assertIn("@media(min-width:861px){", css)
        # Small red active-count corner badge stays.
        self.assertIn(".desktop-filter-count{position:absolute", css)
        self.assertIn("background:var(--red,#c8102e)", css)


if __name__ == "__main__":
    unittest.main()
