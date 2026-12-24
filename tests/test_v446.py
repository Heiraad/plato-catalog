import pathlib, unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(rel): return (R/rel).read_text(encoding="utf-8")
class V446PreviewPriorityTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertIn("?v=508", read("index.html"))
        self.assertIn("VERSION='v508'", read("sw.js"))
        self.assertIn("SITE_VERSION='v508'", read("app.js"))
        for page in (R/"categories").glob("*.html"):
            self.assertIn("assets/social-preview.png?v=508", page.read_text(encoding="utf-8"))
    def test_selection_cancels_preload_before_render(self):
        views=read("assets/app-views.js")
        self.assertIn("cancelPickerPreload(); /* v446: preview apply wins, preload never blocks selection */", views)
        self.assertLess(views.index("preview apply wins"), views.index("renderProfile();\n}\nfunction pbParams"))
    def test_animated_banner_poster_first_kept(self):
        views=read("assets/app-views.js")
        self.assertIn('data-prio="1" data-poster="1" fetchpriority="high"', views)
        self.assertIn("v446: Profile Builder preview apply priority", read("CHANGELOG.md"))
if __name__=="__main__": unittest.main()
