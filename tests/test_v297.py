"""v297: ID color fixed search header, keyboard-close reveal."""
import pathlib, unittest
ROOT = pathlib.Path(__file__).resolve().parent.parent
CSS = ((ROOT/"assets/styles-profile.css").read_text(encoding="utf-8")+(ROOT/"assets/styles-views.css").read_text(encoding="utf-8"))
JS = ((ROOT/"assets/app-profile.js").read_text(encoding="utf-8")+(ROOT/"assets/app-views.js").read_text(encoding="utf-8"))

class ColorPop(unittest.TestCase):
    def test_only_colors_scroll_search_visible(self):
        # v298 superseded the v297 fixed header with a floating
        # Liquid Glass pill; invariants kept: search always visible,
        # only #pbColors scrolls, no corner bleed.
        block = CSS[CSS.rindex("v298: borderless color drawer"):]
        self.assertIn("#pbColorPop:not([hidden])", block)
        self.assertIn("overflow:hidden!important", block)
        self.assertIn("background:transparent!important", block)
        self.assertIn("#pbColorPop #pbColorSearch", block)
        self.assertIn("position:absolute!important", block)
        self.assertIn("#pbColorPop #pbColors", block)
        self.assertIn("overflow-y:auto!important", block)
        self.assertIn("mask-image:linear-gradient", block)

    def test_inner_scroll_reset_open_and_search(self):
        self.assertIn("pop.querySelector('#pbColors')", JS)
        self.assertIn("innerColors.scrollTop=0", JS)
        inp = JS[JS.index("$('#pbColorSearch')?.addEventListener('input'"):]
        self.assertIn("innerColors.scrollTop=0", inp[:300])

class KeyboardClose(unittest.TestCase):
    def test_no_180ms_pause(self):
        self.assertNotIn("setPbKeyboard(false)},180)", JS)
        self.assertIn("setPbKeyboard(false)},50)", JS)  # v300 grace
        self.assertIn("if(e.relatedTarget){setPbKeyboard(false);return}", JS)
        self.assertIn("e.relatedTarget!==e.target&&pbTextField(e.relatedTarget)", JS)

    def test_back_close_same_frame_and_reveal(self):
        self.assertIn("ae.blur();setPbKeyboard(false)", JS)
        self.assertIn("function revealFieldAfterKeyboard", JS)
        self.assertIn("pbLastField=e.target", JS)
        # v300: reveal runs in finishPbKeyboardClose after class removal
        self.assertIn("if(reveal&&!keepScroll)revealFieldAfterKeyboard();", JS)  # v331 manual scroll stays
        self.assertIn("stickyBottom+12", JS)

    def test_frame_margin(self):
        # v303: field bottom pinned 22px above keyboard
        self.assertIn("const padBot=22,padTop=12;", JS)

if __name__ == "__main__":
    unittest.main()
