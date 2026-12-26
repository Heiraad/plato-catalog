import pathlib, unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(rel):
 s=(R/rel).read_text(encoding="utf-8")
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s
class V447IdentityKeyboardTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertIn("?v=541", read("index.html"))
        self.assertIn("VERSION='v541'", read("sw.js"))
        self.assertIn("SITE_VERSION='v541'", read("app.js"))
        for page in (R/"categories").glob("*.html"):
            self.assertIn("assets/social-preview.png?v=541", page.read_text(encoding="utf-8"))
    def test_identity_no_pad_no_pin_manual_wins(self):
        views=read("assets/app-views.js")
        self.assertIn("const pbIdentityField=", views)
        self.assertIn("if(pbIdentityField(el))pinBottom=false", views)
        # v465: pad removal now applies to every field, Identity included
        self.assertIn("document.documentElement.style.removeProperty('--pb-kb-pad');", views)
        self.assertIn("schedulePbAlign(ae,!pbIdentityField(ae),90)", views)
        self.assertIn("manual scroll survives Username/Bio switch", views)
        self.assertIn("panel.hidden=false", views)
        self.assertIn('<textarea rows="1" enterkeyhint="done" id="pbUsername"', read("index.html"))
        self.assertIn("v447: Identity keyboard", read("CHANGELOG.md"))
    def test_e2e_identity_keyboard_checks(self):
        e2e=read("tests/e2e_smoke.py")
        self.assertIn("idState", e2e)
        self.assertIn("identity manual scroll was forced down", e2e)
if __name__=="__main__": unittest.main()
