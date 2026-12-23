import pathlib, unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(rel): return (R/rel).read_text(encoding="utf-8")
class V469EventsPillSpacingTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertIn("?v=472", read("index.html"))
        self.assertIn("VERSION='v472'", read("sw.js"))
        self.assertIn("SITE_VERSION='v472'", read("app.js"))
        for page in (R/"categories").glob("*.html"):
            self.assertIn("assets/social-preview.png?v=472", page.read_text(encoding="utf-8"))
    def test_pill_breathing_space(self):
        css=read("styles.css")
        block=css[css.index("/* v469/v470/v471"):]
        # pill sits higher, title gets clear gap below it (was 2px)
        self.assertIn(".ev-hero .ev-kicker{margin-top:-12px}", block)
        self.assertIn(".ev-hero .ev-hero-title{margin-top:24px}", block)
if __name__=="__main__": unittest.main()
