"""v298: Liquid Glass color search pill, borderless drawer."""
import pathlib, unittest
ROOT = pathlib.Path(__file__).resolve().parent.parent
CSS = ((ROOT/"assets/styles-profile.css").read_text(encoding="utf-8")+(ROOT/"assets/styles-views.css").read_text(encoding="utf-8"))
JS = ((ROOT/"assets/app-profile.js").read_text(encoding="utf-8")+(ROOT/"assets/app-views.js").read_text(encoding="utf-8"))
BLOCK = CSS[CSS.rindex("v298: borderless color drawer"):]

class GlassPill(unittest.TestCase):
    def test_glass_blur_saturate(self):
        self.assertIn("backdrop-filter:blur(22px) saturate(175%)!important", BLOCK)
        self.assertIn("inset-inline:2px!important", BLOCK)
        self.assertIn("width:calc(100% - 4px)!important", BLOCK)
        self.assertIn("top:6px!important", BLOCK)

    def test_magnifier_ltr_rtl(self):
        self.assertIn("background-position:left 14px center,0 0,0 0!important", BLOCK)
        self.assertIn('[dir="rtl"] #pbColorPop #pbColorSearch', BLOCK)
        self.assertIn("background-position:right 14px center,0 0,0 0!important", BLOCK)
        self.assertIn("padding-inline-start:38px!important", BLOCK)

    def test_placeholder_and_focus_readable(self):
        self.assertIn("#pbColorSearch::placeholder", BLOCK)
        self.assertIn("rgba(236,236,244,.78)", BLOCK)
        self.assertIn("#pbColorSearch:focus", BLOCK)
        self.assertIn("rgba(201,162,39,.28)", BLOCK)

    def test_soft_mask_and_scrollbox(self):
        self.assertIn("transparent 0,#000 18px", BLOCK)
        self.assertIn("padding:60px 2px 16px!important", BLOCK)
        self.assertIn("overscroll-behavior:contain", BLOCK)

    def test_fallbacks_opaque(self):
        self.assertIn("@supports not ((backdrop-filter:blur(1px))", BLOCK)
        self.assertIn("prefers-reduced-transparency:reduce", BLOCK)
        self.assertIn('html[data-saver="on"] #pbColorPop #pbColorSearch', BLOCK)
        self.assertIn("forced-colors:active", BLOCK)
        self.assertIn("background:Canvas!important", BLOCK)

    def test_avail_more_generous(self):
        self.assertIn("const avail=Math.max(210,Math.floor(vh-stickyBottom-tr0.height-20))", JS)

if __name__ == "__main__":
    unittest.main()
