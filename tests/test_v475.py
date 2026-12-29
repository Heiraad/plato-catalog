import re
import pathlib, unittest
R = pathlib.Path(__file__).resolve().parent.parent
def read(rel):
 s=(R/rel).read_text(encoding="utf-8")
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s

class V475HeroBalanceTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}')
        self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
        self.assertIn('platodex-version',read("app.js"))

    def test_whole_hero_spacing_balanced_all_languages(self):
        # Owner v474: title a few px higher + optimize/balance the rest.
        # One final spacing system, same rule FA/AR RTL and EN/ES/FR LTR:
        # card padding 20px desktop / 18px mobile, pill optically aligned
        # with icon top, title 14px under pill (was 19px), date 6px under
        # title, starts-in label 18px under hero top, 8px above boxes,
        # equal countdown gaps/padding.
        views = read("assets/styles-views.css")
        tail = views[views.rindex("/* v475"):views.index("/* v477")]
        for rule in [
            ".ev-hero{padding:20px}",
            ".ev-hero-top{align-items:flex-start;gap:14px}",
            ".ev-hero .ev-kicker{margin-top:-6px}",
            ".ev-hero .ev-hero-title{margin-top:14px;margin-bottom:6px}",
            ".ev-hero p{line-height:1.45}",
            ".ev-count-label{margin:18px 0 8px}",
            ".ev-count{gap:10px}",
            ".ev-unit{padding:12px 6px}",
            ".ev-unit span{margin-top:5px}",
            "@media(max-width:560px){.ev-hero{padding:18px}.ev-hero-top{gap:12px}.ev-count{gap:8px}.ev-unit{padding:11px 4px}}",
        ]:
            self.assertIn(rule, tail)
        # No direction-specific spacing overrides in the final block.
        self.assertNotIn('[dir="rtl"]', tail)
        self.assertNotIn('[dir="ltr"]', tail)
        app = read("app.js")
        for lang, d in [("fa", "rtl"), ("ar", "rtl"), ("en", "ltr"), ("es", "ltr"), ("fr", "ltr")]:
            self.assertIn(f"{lang}:{{dir:'{d}'", app)

if __name__ == "__main__":
    unittest.main()
