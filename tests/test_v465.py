import re
import pathlib, unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(rel):
 s=(R/rel).read_text(encoding="utf-8")
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s
class V465PickerKeyboardEmptySpaceTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}')
        self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
        self.assertIn('platodex-version',read("app.js"))
        for page in (R/"categories").glob("*.html"):
            self.assertRegex(page.read_text(encoding="utf-8"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')
    def test_no_keyboard_pad_any_field(self):
        views=read("assets/app-views.js"); css=read("assets/styles-views.css")
        # owner v465: Banner search "Gold", two cards, then giant empty
        # black area to the keyboard (full keyboard-height pad)
        self.assertNotIn("setProperty('--pb-kb-pad'", views)
        self.assertNotIn("padding-bottom:var(--pb-kb-pad", css)
        self.assertIn("v465: no keyboard pad for any field", views)
        # manual scroll / no forcedown (v448) and compact search hold stay
        self.assertIn("if(delta>0)return; /* v448: never force the page down", views)
        self.assertIn("pbHoldCompactSearch(); /* v405:", views)
        self.assertIn("v465: picker search keyboard empty space", read("CHANGELOG.md"))
    def test_e2e_geometry_gap(self):
        e2e=read("tests/e2e_smoke.py")
        self.assertIn("kbGap", e2e)
        self.assertIn("picker search keyboard empty space below results", e2e)
if __name__=="__main__": unittest.main()
