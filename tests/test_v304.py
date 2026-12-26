"""v304: ghost-free keyboard transitions."""
import pathlib, unittest
ROOT = pathlib.Path(__file__).resolve().parent.parent
JS = ((ROOT/"assets/app-profile.js").read_text(encoding="utf-8")+(ROOT/"assets/app-views.js").read_text(encoding="utf-8"))
CSS = ((ROOT/"assets/styles-profile.css").read_text(encoding="utf-8")+(ROOT/"assets/styles-views.css").read_text(encoding="utf-8"))
class Ghost(unittest.TestCase):
    def test_instant_align_and_restore(self):
        self.assertIn("scrollTo({top:targetY,behavior:'auto'});", JS)
        self.assertIn("scrollTo(0,restoreY);finishPbKeyboardClose(false,false);", JS)
        kb = JS[JS.index("function alignPbField"):JS.index("addEventListener('touchstart'")]
        self.assertNotIn("'smooth'", kb)
    def test_settle_class(self):
        self.assertIn("classList.add('pb-kb-settle')", JS)
        self.assertIn("body.pb-kb-settle #view-profile .pb2-preview-wrap", CSS)
        self.assertIn("body.pb-keyboard #pbUsername", CSS)
    def test_preserved(self):
        self.assertIn("const padBot=22,padTop=12;", JS)
        self.assertIn("touch-action:pan-x pan-y pinch-zoom", CSS)
        self.assertIn("#sidebar{background:#101014!important", CSS)
if __name__ == "__main__":
    unittest.main()
