import re
import pathlib, unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(rel):
 s=(R/rel).read_text(encoding="utf-8")
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s
class V473HeroTitleUpTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}')
        self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
        self.assertIn('platodex-version',read("app.js"))
    def test_title_and_date_move_up_pill_stays_all_languages(self):
        # Final cascade in styles-views.css (loads last) wins everywhere.
        views=read("assets/styles-views.css")
        final=views[views.index("/* v473"):]
        # Pill position unchanged from v472.
        self.assertIn(".ev-hero .ev-kicker{margin-top:-6px}", final)
        # Title margin-top 24px -> 19px: title and the date line under it
        # (normal flow, directly after the title) move up 5px as a unit.
        self.assertIn(".ev-hero .ev-hero-title{margin-top:14px;", final)
        self.assertNotIn(".ev-hero .ev-hero-title{margin-top:24px}", final)
        # Ghost centering from v471/v472 preserved.
        self.assertIn('.ev-ico.big[data-kind="monster"] svg{transform:translateY(-2px)}', final)
        # No direction/language-specific margin overrides: same spacing
        # FA/AR (rtl) and EN/ES/FR (ltr).
        for css in (read("styles.css"), views):
            self.assertNotIn('[dir="rtl"] .ev-hero .ev-kicker{margin', css)
            self.assertNotIn('[dir="rtl"] .ev-hero .ev-hero-title{margin', css)
            self.assertNotIn('[dir="ltr"] .ev-hero .ev-kicker{margin', css)
            self.assertNotIn('[dir="ltr"] .ev-hero .ev-hero-title{margin', css)
        app=read("app.js")
        self.assertIn("fa:{dir:'rtl'", app); self.assertIn("ar:{dir:'rtl'", app)
        self.assertIn("en:{dir:'ltr'", app); self.assertIn("es:{dir:'ltr'", app); self.assertIn("fr:{dir:'ltr'", app)
        # Hero markup: pill, then title, then date paragraph in one column,
        # so reducing the title margin lifts title+date together.
        views_js=read("assets/app-views.js")
        hero=views_js[views_js.index('class="ev-hero"'):views_js.index('class="ev-count"')]
        self.assertLess(hero.index('class="ev-kicker"'), hero.index('class="ev-hero-title"'))
        self.assertLess(hero.index('class="ev-hero-title"'), hero.index("<time "))
    def test_title_one_line_scales_to_fit(self):
        views=read("assets/styles-views.css")
        final=views[views.index("/* v473"):]
        # One line, never wraps, no clipping/overflow of the card.
        self.assertIn("white-space:nowrap", final)
        self.assertIn("overflow:hidden", final)
        self.assertIn("text-overflow:ellipsis", final)
        self.assertIn(".ev-hero-top>div{min-width:0}", final)
        # Date sits under the one-line title (block flow) with balanced gap.
        self.assertIn("margin-bottom:6px", final)
        js=read("assets/app-views.js")
        # Font scales down to fit the column (floor lowered to 12px in v474,
        # canvas-measured), ellipsis only past that floor; refit on resize.
        self.assertIn("function fitEvHeroTitle", js)
        self.assertIn("Math.max(12", js)
        self.assertIn("fitEvHeroTitle(root)", js)
        self.assertIn("addEventListener('resize'", js[js.index("function fitEvHeroTitle"):js.index("function fitEvHeroTitle")+1600])
if __name__=="__main__": unittest.main()
