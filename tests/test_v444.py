import pathlib
import unittest

R = pathlib.Path(__file__).resolve().parent.parent


def read(rel):
    s=(R / rel).read_text(encoding="utf-8")
    return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s


class V444PreloadExperimentTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertIn("?v=560", read("index.html"))
        self.assertIn("VERSION='v560'", read("sw.js"))
        self.assertIn("SITE_VERSION='v560'", read("app.js"))
        self.assertIn("assets/social-preview.png?v=560", read("README.md"))
        for page in (R / "categories").glob("*.html"):
            self.assertIn("assets/social-preview.png?v=560",
                          page.read_text(encoding="utf-8"))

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
