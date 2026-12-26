import pathlib, unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(rel):
 s=(R/rel).read_text(encoding="utf-8")
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s
class V448ProfileGapForcedScrollTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertIn("?v=548", read("index.html"))
        self.assertIn("VERSION='v548'", read("sw.js"))
        self.assertIn("SITE_VERSION='v548'", read("app.js"))
        for page in (R/"categories").glob("*.html"):
            self.assertIn("assets/social-preview.png?v=548", page.read_text(encoding="utf-8"))
    def test_no_empty_gap_no_forced_scroll(self):
        css=read("assets/styles-views.css"); views=read("assets/app-views.js")
        self.assertNotIn("pb-tabs-full-h,89px) - 56px", css)
        self.assertIn("v448: no compensation empty gap", css)
        self.assertIn("if(delta>0)return; /* v448: never force the page down", views)
        self.assertIn("v448: anchor compensation only", views)
        self.assertIn("const restoreY=null; /* v448:", views)
        self.assertIn("v448: Profile Builder empty gap", read("CHANGELOG.md"))
    def test_e2e_gap_all_tabs(self):
        e2e=read("tests/e2e_smoke.py")
        self.assertIn("pbGaps", e2e)
        self.assertIn("empty gap under tab bar", e2e)
        for tab in ("identity","banner","frame","bubble","badge","set"):
            self.assertIn(tab, e2e)
if __name__=="__main__": unittest.main()
