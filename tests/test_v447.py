import re
import pathlib, unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(rel):
 s=(R/rel).read_text(encoding="utf-8")
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s
class V447IdentityKeyboardTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}')
        self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
        self.assertIn('platodex-version',read("app.js"))
        for page in (R/"categories").glob("*.html"):
            self.assertRegex(page.read_text(encoding="utf-8"),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')
    def test_identity_no_pad_no_pin_manual_wins(self):
        views=read("assets/app-views.js")
        self.assertIn("const pbIdentityField=", views)
        self.assertIn("if(pbIdentityField(el)){", views)
        # v465: pad removal now applies to every field, Identity included
        self.assertIn("document.documentElement.style.removeProperty('--pb-kb-pad');", views)
        self.assertIn("schedulePbAlign(ae,true,90)", views)
        self.assertIn("manual scroll survives Username/Bio switch", views)
        self.assertIn("panel.hidden=false", views)
        self.assertIn('<textarea rows="1" enterkeyhint="done" id="pbUsername"', read("index.html"))
        self.assertIn("v447: Identity keyboard", read("CHANGELOG.md"))
    def test_e2e_identity_keyboard_checks(self):
        e2e=read("tests/e2e_smoke.py")
        self.assertIn("idState", e2e)
        self.assertIn("identity manual scroll was forced down", e2e)
if __name__=="__main__": unittest.main()
