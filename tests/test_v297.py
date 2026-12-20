"""v297: ID color fixed search header, keyboard-close reveal."""
import pathlib, unittest
ROOT = pathlib.Path(__file__).resolve().parent.parent
CSS = (ROOT / "assets/styles-views.css").read_text(encoding="utf-8")
JS = (ROOT / "assets/app-views.js").read_text(encoding="utf-8")

class ColorPop(unittest.TestCase):
    def test_flex_column_only_colors_scroll(self):
        block = CSS[CSS.rindex("v297: ID color pop"):]
        self.assertIn("#pbColorPop:not([hidden])", block)
        self.assertIn("flex-direction:column!important", block)
        self.assertIn("overflow:hidden!important", block)
        self.assertIn("#pbColorPop #pbColorSearch", block)
        self.assertIn("position:static!important", block)
        self.assertIn("box-shadow:none!important", block)
        self.assertIn("#pbColorPop #pbColors", block)
        self.assertIn("overflow-y:auto!important", block)
        self.assertIn("min-height:0!important", block)
        self.assertIn("border-top:1px solid", block)
        # gold focus ring preserved
        self.assertIn("#pbColorSearch:focus{border-color:var(--gold)", block)

    def test_inner_scroll_reset_open_and_search(self):
        self.assertIn("pop.querySelector('#pbColors')", JS)
        self.assertIn("innerColors.scrollTop=0", JS)
        inp = JS[JS.index("$('#pbColorSearch')?.addEventListener('input'"):]
        self.assertIn("innerColors.scrollTop=0", inp[:300])

class KeyboardClose(unittest.TestCase):
    def test_no_180ms_pause(self):
        self.assertNotIn("setPbKeyboard(false)},180)", JS)
        self.assertIn("setPbKeyboard(false)},40)", JS)
        self.assertIn("if(e.relatedTarget){setPbKeyboard(false);return}", JS)
        self.assertIn("if(pbTextField(e.relatedTarget))return", JS)

    def test_back_close_same_frame_and_reveal(self):
        self.assertIn("ae.blur();setPbKeyboard(false)", JS)
        self.assertIn("function revealFieldAfterKeyboard", JS)
        self.assertIn("pbLastField=e.target", JS)
        self.assertIn("updatePbCompact();revealFieldAfterKeyboard()", JS)
        self.assertIn("stickyBottom+12", JS)

    def test_frame_margin_44(self):
        self.assertIn("r.bottom>vh-44", JS)

if __name__ == "__main__":
    unittest.main()
