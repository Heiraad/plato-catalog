"""v302: pinch/pan on picker, 44px keyboard clearance."""
import pathlib, unittest
ROOT = pathlib.Path(__file__).resolve().parent.parent
CSS = ((ROOT/"assets/styles-profile.css").read_text(encoding="utf-8")+(ROOT/"assets/styles-views.css").read_text(encoding="utf-8"))
JS = ((ROOT/"assets/app-profile.js").read_text(encoding="utf-8")+(ROOT/"assets/app-views.js").read_text(encoding="utf-8"))

class TouchAction(unittest.TestCase):
    def test_picker_pinch_pan(self):
        block = CSS[CSS.rindex("v302: pinch zoom"):]
        for sel in ("#view-profile .pb2-results", "#view-profile .pb2-item",
                    "#pbColorPop", "#pbColorSearch", "#pbColors", "#pbStarSkinPop"):
            self.assertIn(sel, block)
        self.assertIn("touch-action:pan-x pan-y pinch-zoom", block)

    def test_chaining_kept(self):
        self.assertIn("overscroll-behavior:auto!important", CSS)

    def test_desktop_filter_opaque_kept(self):
        self.assertIn("#sidebar{background:#101014!important", CSS)

class Clearance(unittest.TestCase):
    def test_44px(self):
        # v303 superseded 44px frame with 22px pinned align
        self.assertIn("const padBot=22,padTop=12;", JS)
        self.assertNotIn("framePbField", JS)

if __name__ == "__main__":
    unittest.main()
