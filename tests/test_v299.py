"""v299: exact pre-keyboard scroll restore + scroll chaining."""
import pathlib, unittest
ROOT = pathlib.Path(__file__).resolve().parent.parent
CSS = ((ROOT/"assets/styles-profile.css").read_text(encoding="utf-8")+(ROOT/"assets/styles-views.css").read_text(encoding="utf-8"))
JS = ((ROOT/"assets/app-profile.js").read_text(encoding="utf-8")+(ROOT/"assets/app-views.js").read_text(encoding="utf-8"))
BLOCK = CSS[CSS.rindex("v299: allow scroll chaining"):]

class ScrollRestore(unittest.TestCase):
    def test_save_on_open_transition_only(self):
        # setPbKeyboard early-returns when state unchanged, so a
        # direct Username to Bio switch never overwrites the save.
        self.assertIn("if(on===pbKeyboard)return;", JS)
        self.assertIn("if(pbPreKbScrollY===null)pbPreKbScrollY=scrollY;", JS)

    def test_restore_exact_pixel_unless_user_scrolled(self):
        self.assertIn(
            "const restoreY=null; /* v448:",
            JS)
        # v304: instant restore, smooth glide ghosted doubled text
        self.assertIn("scrollTo(0,restoreY);finishPbKeyboardClose(false,false);", JS)

    def test_user_scrolled_keeps_v297_reveal(self):
        self.assertIn("if(reveal&&!keepScroll)revealFieldAfterKeyboard();", JS)  # v331 manual scroll stays

    def test_touch_threshold_and_list_exclusion(self):
        self.assertIn("Math.abs(e.touches[0].clientY-pbKbTouchY)>(pbKbTouchStartAt<pbFocusAt+400?24:8)", JS)
        self.assertIn("e.target.closest('#pbColors,#pbStarSkinPop')", JS)
        self.assertIn("addEventListener('wheel'", JS)

    def test_restore_cancelled_by_touch_and_rotation(self):
        # v300: touch during close glide settles it at once
        self.assertIn("if(pbKbClosing)finishPbKeyboardClose(false);", JS)
        self.assertIn("pbPreKbScrollY=null;pbUserScrolledInKb=true;", JS)

class ScrollChaining(unittest.TestCase):
    def test_overscroll_auto(self):
        self.assertIn("overscroll-behavior:auto!important", BLOCK)
        self.assertIn("overscroll-behavior-y:auto!important", BLOCK)
        self.assertIn("#pbColorPop #pbColors,#pbStarSkinPop", BLOCK)

    def test_pop_clip_and_pan_y(self):
        self.assertIn("overflow:clip!important", BLOCK)
        self.assertIn("#pbColorPop #pbColorSearch{touch-action:pan-y}", BLOCK)

if __name__ == "__main__":
    unittest.main()
