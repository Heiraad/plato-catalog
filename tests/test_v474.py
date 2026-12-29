import re
import pathlib, subprocess, unittest
R = pathlib.Path(__file__).resolve().parent.parent
def read(rel):
 s=(R/rel).read_text(encoding="utf-8")
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if rel=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if rel=='assets/styles-views.css' else s

class V474HeroTitleFitTests(unittest.TestCase):
    def test_version_everywhere(self):
        self.assertRegex(read("index.html"),r'\?h=[0-9a-f]{16}')
        self.assertRegex(read("sw.js"),r"VERSION='v\d+'")
        self.assertIn('platodex-version',read("app.js"))

    def test_exact_title_fits_384_no_ellipsis(self):
        # Owner v473 phone (384px): "New Winter Match Mons..." truncated.
        # Column at 384px = 384 - 26 layout padding - 34 hero padding
        # - 54 icon - 12 gap - 2 border = 256px. Inter bold 24px text
        # measures ~311px raw, ~300px incl. -.02em letter-spacing, so it must shrink
        # to ~20.4px. Simulate the failure mode: scrollWidth reports the
        # ellipsized box (== clientWidth) / pre-font-swap width, so the old
        # scrollWidth-only fit saw no overflow and never shrank.
        js = read("assets/app-views.js")
        fn = js[js.index("function fitEvHeroTitle"):js.index("let evFitResizeT")]
        harness = """
const document={createElement:()=>({getContext:()=>ctx})};
const ctx={font:'',measureText:t=>({width:300})};
const getComputedStyle=()=>({fontSize:'24px',fontStyle:'normal',fontWeight:'700',fontFamily:'Inter',letterSpacing:'-0.48px'});
""" + fn + """
function run(avail,scroll,measure){
  ctx.measureText=()=>({width:measure});
  const el={clientWidth:avail,scrollWidth:scroll,textContent:'New Winter Match Monster',style:{}};
  fitEvHeroTitle({querySelector:()=>el});
  return el.style.fontSize;
}
console.log(JSON.stringify([run(256,256,311),run(256,256,900),run(600,300,300)]));
"""
        out = subprocess.run(["node", "-e", harness], capture_output=True, text=True)
        self.assertEqual(out.returncode, 0, out.stderr)
        import json
        exact, extreme, desktop = json.loads(out.stdout.strip())
        size = float(exact[:-2])
        self.assertLessEqual(size, 20.5)
        # Predicted rendered width at the chosen size fits the column.
        self.assertLessEqual(300 * size / 24, 256)
        self.assertEqual(extreme, "12px")   # floor lowered 15 -> 12
        self.assertEqual(desktop, "")       # no shrink when it fits

    def test_refit_after_fonts_load_all_languages(self):
        js = read("assets/app-views.js")
        # Font swap (Inter/Vazirmatn/Noto) can widen the title after the
        # first fit; refit once fonts are ready, same rule every language.
        seg = js[js.index("fitEvHeroTitle(root);"):js.index("fitEvHeroTitle(root);") + 300]
        self.assertIn("document.fonts.ready", seg)
        self.assertIn("fitEvHeroTitle(root)", seg)
        app = read("app.js")
        for lang, d in [("fa", "rtl"), ("ar", "rtl"), ("en", "ltr"), ("es", "ltr"), ("fr", "ltr")]:
            self.assertIn(f"{lang}:{{dir:'{d}'", app)
        # No direction-specific title sizing overrides.
        for css in (read("styles.css"), read("assets/styles-views.css")):
            self.assertNotIn('[dir="rtl"] .ev-hero .ev-hero-title{font-size', css)
            self.assertNotIn('[dir="ltr"] .ev-hero .ev-hero-title{font-size', css)

if __name__ == "__main__":
    unittest.main()
