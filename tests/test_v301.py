"""v301: desktop filter opaque, mobile sheet keeps Liquid Glass."""
import pathlib, unittest
ROOT = pathlib.Path(__file__).resolve().parent.parent
CSS = ((ROOT/"assets/styles-profile.css").read_text(encoding="utf-8")+(ROOT/"assets/styles-views.css").read_text(encoding="utf-8"))

class DesktopFilterOpaque(unittest.TestCase):
    def test_desktop_block_restores_opaque(self):
        block = CSS[CSS.rindex("v301 owner order"):]
        self.assertIn("@media(min-width:861px)", block)
        self.assertIn("#sidebar{background:#101014!important;-webkit-backdrop-filter:none;backdrop-filter:none", block)
        self.assertIn("#sidebar .side-head{background:#101014!important", block)
        self.assertIn("#sidebar select,#sidebar .seg,#sidebar .price-row input{background:var(--bg2)!important", block)
        self.assertIn("#typeList .type-sec{background:#1b1b20!important", block)

    def test_mobile_liquid_kept(self):
        # v283 liquid sheet rules still present and not width-limited away
        self.assertIn("backdrop-filter:blur(var(--glass-blur-hero,28px)) saturate(175%)", CSS)
        self.assertIn("@media(max-width:860px)", CSS)

if __name__ == "__main__":
    unittest.main()
