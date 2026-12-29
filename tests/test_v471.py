import re
import pathlib, unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(rel):
 s=(R/rel).read_text(encoding="utf-8")
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s
class V472EventsPillSpacingTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}')
        self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
        self.assertIn('platodex-version',read("app.js"))
        for page in (R/"categories").glob("*.html"):
            self.assertRegex(page.read_text(encoding="utf-8"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')
    def test_pill_more_breathing_space(self):
        css=read("assets/styles-views.css")  # v587: live winners are in views
        block=css[css.index("/* v475"):]
        # owner v470 phone: still a bit higher; gap now 19px (v473 title up)
        self.assertIn(".ev-hero .ev-kicker{margin-top:-6px}", block)
        self.assertIn(".ev-hero .ev-hero-title{margin-top:14px;margin-bottom:6px}", block)
        self.assertNotIn('[dir="rtl"] .ev-hero .ev-kicker', block)
        self.assertNotIn('[dir="rtl"] .ev-hero .ev-hero-title', block)
    def test_ghost_icon_optical_center(self):
        self.assertIn('data-kind="${kind}"', read("assets/app-views.js"))
        css=read("assets/styles-views.css")  # v587: live winners are in views
        self.assertIn(".ev-ico svg{display:block}", css)
        self.assertIn('.ev-ico.big[data-kind="monster"] svg{transform:translateY(-2px)}', css)
if __name__=="__main__": unittest.main()
