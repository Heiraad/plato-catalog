"""v300 keyboard glide; v552: resizes-content (visual left black band)."""
import pathlib, unittest
ROOT = pathlib.Path(__file__).resolve().parent.parent
INDEX = (ROOT / "index.html").read_text(encoding="utf-8")
CSS = ((ROOT/"assets/styles-profile.css").read_text(encoding="utf-8")+(ROOT/"assets/styles-views.css").read_text(encoding="utf-8"))
JS = ((ROOT/"assets/app-profile.js").read_text(encoding="utf-8")+(ROOT/"assets/app-views.js").read_text(encoding="utf-8"))

class Viewport(unittest.TestCase):
    def test_resizes_content_not_visual(self):  # v552 supersedes v300
        self.assertIn("interactive-widget=resizes-content", INDEX)
        self.assertNotIn("interactive-widget=resizes-visual", INDEX)

    def test_desktop_mode_filter_uses_visual_viewport(self):
        # dm-touch sheet height comes from visualViewport.height,
        # independent of the interactive-widget mode
        self.assertIn("style.setProperty('--dm-vvh',(vv?vv.height:innerHeight)+'px')", INDEX)
        self.assertIn("visualViewport.addEventListener('resize',dmQueue,{passive:true})", INDEX)
        self.assertIn("html.dm-touch aside{max-height:calc(var(--dm-vvh,100dvh) - 99px)}", CSS)
        self.assertIn("html.dm-touch .topbar #search", CSS)

class KeyboardPad(unittest.TestCase):
    def test_pad_css(self):
        # v465 superseded the pad: it only painted empty space below
        # short picker results once v448 removed forcedown.
        self.assertNotIn("padding-bottom:var(--pb-kb-pad", CSS)

    def test_pad_set_from_shrink_and_removed_on_finish(self):
        self.assertNotIn("setProperty('--pb-kb-pad'", JS)
        self.assertIn("removeProperty('--pb-kb-pad')", JS)
        self.assertIn("classList.remove('pb-keyboard')", JS)

class SmoothGlide(unittest.TestCase):
    def test_frame_smooth_visual_coords(self):
        self.assertIn("const vh=vv?vv.height:innerHeight,vOff=vv?vv.offsetTop:0;", JS)
        self.assertIn("scrollTo({top:targetY,behavior:'auto'});", JS)  # v304 anti-ghost

    def test_first_tap_defers_to_resize(self):
        self.assertIn("const alreadyOpen=pbKeyboard&&pbKbSeenOpen;", JS)
        self.assertIn("if(alreadyOpen&&!pbIdentityField(e.target))schedulePbAlign(e.target,true,70);", JS)  # v552 Identity never aligns
        # setPbKeyboard(true) itself must not scroll
        on_block = JS[JS.index("if(on){\n    pbBaseVH=pbFullVH();"):JS.index("pbKeyboard=false;pbKbSeenOpen=false;")]
        self.assertNotIn("alignPbField", on_block)
        self.assertNotIn("scrollBy", on_block)
        self.assertNotIn("scrollTo", on_block)

    def test_close_glide_then_settle(self):
        # v552: no restore scroll at all, settle class only
        self.assertNotIn("scrollTo(0,restoreY)", JS)
        self.assertIn("finishPbKeyboardClose(false,keepScroll);", JS)
        self.assertIn("classList.add('pb-kb-settle')", JS)

    def test_reduced_motion_instant(self):
        self.assertNotIn("scrollTo(0,restoreY)", JS)

    def test_back_close_guard_250ms(self):
        self.assertIn("performance.now()-pbFocusAt>250", JS)
        self.assertIn("ae.blur();setPbKeyboard(false)", JS)

    def test_retap_during_close(self):
        self.assertIn("if(on&&pbKbClosing)", JS)

    def test_exact_restore_kept(self):
        self.assertNotIn("restoreY", JS)  # v552 dead restore removed
        self.assertIn("Math.abs(e.touches[0].clientY-pbKbTouchY)>8", JS)

if __name__ == "__main__":
    unittest.main()
