"""v303: debounced absolute keyboard align, no double scroll."""
import pathlib, unittest
ROOT = pathlib.Path(__file__).resolve().parent.parent
JS = ((ROOT/"assets/app-profile.js").read_text(encoding="utf-8")+(ROOT/"assets/app-views.js").read_text(encoding="utf-8"))
CSS = ((ROOT/"assets/styles-profile.css").read_text(encoding="utf-8")+(ROOT/"assets/styles-views.css").read_text(encoding="utf-8"))

class Align(unittest.TestCase):
    def test_pin_22_offset_top_absolute(self):
        self.assertIn("function alignPbField(el,pinBottom)", JS)
        self.assertIn("const padBot=22,padTop=12;", JS)
        self.assertIn("const visTop=r.top-vOff,visBot=r.bottom-vOff;", JS)
        self.assertIn("const targetY=Math.max(0,Math.round(scrollY+delta));", JS)
        self.assertIn("scrollTo({top:targetY,behavior:'auto'});", JS)  # v304 instant, anti-ghost
        self.assertNotIn("framePbField", JS)

    def test_input_only_when_clipped(self):
        self.assertIn("const needFix=pinBottom||(visBot>vh-padBot+4)||(visTop<padTop);", JS)
        self.assertNotIn("schedulePbAlign(e.target,false,50);", JS)  # v318 typing never re-aligns

    def test_debounce_and_touch_cancel(self):
        self.assertIn("if(!pbIdentityField(ae))schedulePbAlign(ae,true,90)", JS)  # v552
        self.assertIn("if(alreadyOpen&&!pbIdentityField(e.target))schedulePbAlign(e.target,true,70);", JS)  # v552
        self.assertIn("function cancelPbAlign()", JS)
        touch = JS[JS.index("addEventListener('touchstart'"):]
        self.assertIn("cancelPbAlign();", touch[:200])

    def test_restore_and_user_scroll_kept(self):
        self.assertNotIn("restoreY", JS)  # v552
        self.assertIn("Math.abs(e.touches[0].clientY-pbKbTouchY)>8", JS)

    def test_desktop_filter_and_pinch_kept(self):
        self.assertIn("#sidebar{background:#101014!important", CSS)
        self.assertIn("touch-action:pan-x pan-y pinch-zoom", CSS)

if __name__ == "__main__":
    unittest.main()
