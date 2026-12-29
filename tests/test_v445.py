import re
import pathlib
import unittest

R = pathlib.Path(__file__).resolve().parent.parent


def read(rel):
    s=(R / rel).read_text(encoding="utf-8")
    return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s


class V445PickerPreloadExperimentTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}')
        self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
        self.assertIn('platodex-version',read("app.js"))
        self.assertRegex(read("README.md"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')
        for page in (R / "categories").glob("*.html"):
            self.assertRegex(page.read_text(encoding="utf-8"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')

    def test_picker_preload_caps(self):
        views = read("assets/app-views.js")
        self.assertIn(
            "const PB_PRELOAD_ROWS=3,PB_PRELOAD_MAX=12,PB_PRELOAD_CONCURRENCY=2;",
            views)
        self.assertIn("Math.min(PB_PRELOAD_MAX,cols*PB_PRELOAD_ROWS)", views)
        self.assertIn("pbPreloadActive<PB_PRELOAD_CONCURRENCY", views)
        self.assertIn("im.fetchPriority='low'", views)
        self.assertIn("if(it[8]||pbThumbAnimated(thumb))continue;", views)
        self.assertIn("const url=weserv(thumb,360);", views)
        self.assertIn('loading="lazy"', views)

    def test_pause_and_cancellation(self):
        views = read("assets/app-views.js")
        app = read("app.js")
        self.assertIn("if(performance.now()<gridFastUntil){schedulePickerPreload(slot,240);return}", views)
        self.assertIn("cancelPickerPreload(); /* v446 preload: picker search cancels preload */", views)
        self.assertIn("cancelPickerPreload(); /* v446 preload: picker sort cancels preload */", views)
        self.assertIn("cancelPickerPreload(); /* v446 preload: picker tab change cancels preload */", views)
        self.assertIn("cancelPickerPreload(); /* v446 preload: view change cancels picker preload */", views)
        self.assertIn("if(typeof cancelPickerPreload==='function')cancelPickerPreload()", app)
        self.assertIn("schedulePickerPreload(pbOpenSlot,300)", app)
        self.assertIn("saveData()", views)

    def test_catalog_experiment_kept(self):
        app = read("app.js")
        self.assertIn(
            "const PDX_PRELOAD_ROWS=3,PDX_PRELOAD_MAX=12,PDX_PRELOAD_CONCURRENCY=2;",
            app)
        self.assertIn("v445: EXPERIMENTAL conservative Profile Builder picker image preload",
                      read("CHANGELOG.md"))


if __name__ == "__main__":
    unittest.main()
