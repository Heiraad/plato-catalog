import re
import pathlib
import unittest

R = pathlib.Path(__file__).resolve().parent.parent


def read(rel):
    s=(R / rel).read_text(encoding="utf-8")
    return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s


class V444PreloadExperimentTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}')
        self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
        self.assertIn('platodex-version',read("app.js"))
        self.assertRegex(read("README.md"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')
        for page in (R / "categories").glob("*.html"):
            self.assertRegex(page.read_text(encoding="utf-8"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')

    def test_preload_caps(self):
        app = read("app.js")
        self.assertIn(
            "const PDX_PRELOAD_ROWS=3,PDX_PRELOAD_MAX=12,PDX_PRELOAD_CONCURRENCY=2;",
            app)
        self.assertIn("Math.min(PDX_PRELOAD_MAX,cols*PDX_PRELOAD_ROWS)", app)
        self.assertIn("pdxPreloadActive<PDX_PRELOAD_CONCURRENCY", app)
        self.assertIn("im.fetchPriority='low'", app)
        self.assertIn("if(!it||it[8])continue;", app)  # static only
        self.assertNotIn("prefetchGridImages", app)

    def test_pause_and_cancellation(self):
        app = read("app.js")
        self.assertIn("if(performance.now()<gridFastUntil){scheduleCatalogPreload(240);return}", app)
        self.assertIn("cancelCatalogPreload();if(typeof cancelPickerPreload==='function')cancelPickerPreload()} /* defer fit/anim churn + stop preload during fling */", app)
        self.assertIn("cancelCatalogPreload(); /* filter/search change cancels stale preload */", app)
        self.assertIn("saveData()", app)
        views = read("assets/app-views.js")
        self.assertIn("cancelCatalogPreload(); /* v444 experiment: tab change cancels preload */", views)

    def test_v443_baseline_invariants_kept(self):
        app = read("app.js")
        self.assertIn(
            "const thumbUrl=(it,w=360)=>hypeIcon(it)||(it[8]?weservAnim(imgUrl(it),w):weserv(imgUrl(it),w));",
            app)
        self.assertIn("rootMargin:'200px 0px'", app)
        self.assertNotIn("rootMargin:'900px 0px'", app)
        self.assertIn("card(filtered[j],startShown===0&&j<prioN)", app)
        self.assertIn("grid.getBoundingClientRect().bottom<innerHeight+900)renderMore()", app)
        self.assertIn(
            "document.body.classList.toggle('catalog-not-end',shown<filtered.length)",
            app)
        for gone in ("jumpGridWindow", "syncGridSpacer", "WESERV_TYPES"):
            self.assertNotIn(gone, app)

    def test_changelog_experimental(self):
        self.assertIn("v444: EXPERIMENTAL conservative catalog image preload",
                      read("CHANGELOG.md"))


if __name__ == "__main__":
    unittest.main()
