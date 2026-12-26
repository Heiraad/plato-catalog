"""v296: keyboard unstick + caret guard, Identity dropdown anchoring."""
import pathlib, re, unittest
ROOT = pathlib.Path(__file__).resolve().parent.parent
CSS = ((ROOT/"assets/styles-profile.css").read_text(encoding="utf-8")+(ROOT/"assets/styles-views.css").read_text(encoding="utf-8"))
JS = ((ROOT/"assets/app-profile.js").read_text(encoding="utf-8")+(ROOT/"assets/app-views.js").read_text(encoding="utf-8"))

class KeyboardUnstick(unittest.TestCase):
    def test_last_block_unsticks_all_incl_compact(self):
        block = CSS[CSS.rindex("v296: keyboard open"):]
        for sel in [".pb2-preview-wrap", ".pb-bar", ".pb2-tabs", ".pb2-picker-tools"]:
            self.assertIn(sel, block)
        self.assertIn("body.pb-keyboard.pb-compact", block)
        self.assertIn("position:static!important", block)
        self.assertIn("backdrop-filter:none!important", block)
        # new block comes after the old compact-sticky rule
        self.assertGreater(CSS.rindex("v296: keyboard open"),
                           CSS.index("body.pb-keyboard.pb-compact #view-profile .pb2-preview-wrap{position:sticky"))

    def test_back_close_blur_and_caret_guard(self):
        self.assertIn("pbKbSeenOpen", JS)
        self.assertIn("vh<fullH-120", JS)
        self.assertIn("vh>=fullH-60", JS)
        self.assertIn("ae.blur()", JS)
        self.assertIn("pbCaretTick", JS)
        self.assertIn("coverBottom+4", JS)

    def test_frame_field_and_direct_switch(self):
        self.assertIn("function alignPbField", JS)
        self.assertIn("schedulePbAlign(e.target,!pbIdentityField(e.target),70)", JS)

class IdentityPops(unittest.TestCase):
    def test_anchor_scope_profile_only(self):
        self.assertIn('body[data-view="profile"] *{overflow-anchor:none}', CSS)
        self.assertNotIn('body[data-view="catalog"] *{overflow-anchor:none}', CSS)

    def test_pop_max_and_contain(self):
        self.assertIn("--pb-pop-max", CSS)
        self.assertIn("overscroll-behavior:contain", CSS)

    def test_toggle_closes_other_first_resets_scroll(self):
        fn = JS[JS.index("function pbToggleIdentityPop"):]
        fn = fn[:fn.index("$('#pbStarSkinToggle')")]
        self.assertLess(fn.index("pbCloseIdentityPop(otherPopId,otherToggleId)"), fn.index("pop.hidden=false"))  # v332 animated close, other first
        self.assertIn("pop.scrollTop=0", fn)
        self.assertIn("aria-expanded", fn)
        self.assertIn("--pb-pop-max", fn)

if __name__ == "__main__":
    unittest.main()
