import pathlib, unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(rel):
 s=(R/rel).read_text(encoding="utf-8")
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s
class V472AllLanguagesSpacingTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertIn("?v=547", read("index.html"))
        self.assertIn("VERSION='v547'", read("sw.js"))
        self.assertIn("SITE_VERSION='v547'", read("app.js"))
    def test_spacing_wins_cascade_all_languages(self):
        # styles-views.css loads after styles.css; its old title margin
        # shorthand must not override the title gap in any language.
        views=read("assets/styles-views.css")
        final=views[views.index("/* v473"):]
        self.assertIn(".ev-hero .ev-kicker{margin-top:-12px}", final)
        self.assertIn(".ev-hero .ev-hero-title{margin-top:19px;", final)
        self.assertIn('.ev-ico.big[data-kind="monster"] svg{transform:translateY(-2px)}', final)
        # no direction/language-specific margin or transform overrides
        for css in (read("styles.css"), views):
            self.assertNotIn('[dir="rtl"] .ev-hero .ev-kicker{margin', css)
            self.assertNotIn('[dir="rtl"] .ev-hero .ev-hero-title{margin', css)
            self.assertNotIn('[dir="ltr"] .ev-hero .ev-kicker{margin', css)
            self.assertNotIn('[dir="ltr"] .ev-hero .ev-hero-title{margin', css)
        app=read("app.js")
        # FA/AR rtl, EN/ES/FR ltr: same rules apply to all five
        self.assertIn("fa:{dir:'rtl'", app); self.assertIn("ar:{dir:'rtl'", app)
        self.assertIn("en:{dir:'ltr'", app); self.assertIn("es:{dir:'ltr'", app); self.assertIn("fr:{dir:'ltr'", app)
if __name__=="__main__": unittest.main()
