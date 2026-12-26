import pathlib, unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(rel):
 s=(R/rel).read_text(encoding="utf-8")
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s
class V468EventsHeroTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertIn("?v=538", read("index.html"))
        self.assertIn("VERSION='v538'", read("sw.js"))
        self.assertIn("SITE_VERSION='v538'", read("app.js"))
        for page in (R/"categories").glob("*.html"):
            self.assertIn("assets/social-preview.png?v=538", page.read_text(encoding="utf-8"))
    def test_three_ideas_only(self):
        views=read("assets/app-views.js"); css=read("styles.css")
        # status pill markup on every event card (upcoming + past)
        self.assertIn('class="ev-rel ev-pill"', views)
        # hero card + boxed countdown already present, now gold identity
        self.assertIn('class="ev-hero"', views)
        self.assertIn('class="ev-count"', views)
        self.assertIn(".ev-pill{", css)
        self.assertIn("border-radius:999px", css[css.index(".ev-pill{"):css.index(".ev-pill{")+300])
        hero=css[css.index("/* v468"):]
        self.assertIn(".ev-hero{", hero)
        self.assertIn(".ev-unit{", hero)
        self.assertIn("tabular-nums", hero)
        # no purple hero identity, no calendar/reminder/bell/bottom-nav/search added
        self.assertNotIn("#a78bfa", hero)
        for banned in ("Add to Calendar","Remind","ev-bell","bottom-nav","Search events"):
            self.assertNotIn(banned, views[views.index("function evCard"):views.index("const viewScroll")])
    def test_fa_note_exact(self):
        self.assertIn("همه ساعت‌ها به وقت تهران نمایش داده میشوند. پلاتو فقط تاریخ انتشار را اعلام میکند. بنابراین، شمارش معکوس تقریبی است و بر اساس ساعت معمول انتشار ({time} به وقت تهران) محاسبه میشود.", read("app.js"))
if __name__=="__main__": unittest.main()
