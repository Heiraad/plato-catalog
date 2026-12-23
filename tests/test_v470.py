import pathlib, unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(rel): return (R/rel).read_text(encoding="utf-8")
class V471EventsPillSpacingTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertIn("?v=471", read("index.html"))
        self.assertIn("VERSION='v471'", read("sw.js"))
        self.assertIn("SITE_VERSION='v471'", read("app.js"))
        for page in (R/"categories").glob("*.html"):
            self.assertIn("assets/social-preview.png?v=471", page.read_text(encoding="utf-8"))
    def test_pill_more_breathing_space(self):
        css=read("styles.css")
        block=css[css.index("/* v469/v470/v471"):]
        # owner v469 phone: still not enough; pill higher, gap 10px to 17px
        self.assertIn(".ev-hero .ev-kicker{margin-top:-12px}", block)
        self.assertIn(".ev-hero .ev-hero-title{margin-top:24px}", block)
        # single direction-agnostic rule: FA RTL and EN LTR get same spacing
        self.assertNotIn('[dir="rtl"] .ev-hero .ev-kicker', block)
        self.assertNotIn('[dir="rtl"] .ev-hero .ev-hero-title', block)
if __name__=="__main__": unittest.main()
