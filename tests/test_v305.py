"""v305: native scroll margin + two-stage align + restore watch."""
import pathlib, unittest
ROOT = pathlib.Path(__file__).resolve().parent.parent
JS = (ROOT / "assets/app-views.js").read_text(encoding="utf-8")
CSS = (ROOT / "assets/styles-views.css").read_text(encoding="utf-8")
class Native(unittest.TestCase):
    def test_margin(self):
        self.assertIn("scroll-margin-top:var(--pb-kb-top,394px)!important", CSS)
        self.assertIn("body.pb-keyboard.pb-compact #pbColorSearch", CSS)
        self.assertIn("scroll-margin-top:180px!important", CSS)
        self.assertIn("function pbSetKbTop()", JS)
    def test_two_stage_and_guard(self):
        self.assertIn("pbAlignTimer2=setTimeout", JS)
        self.assertIn("performance.now()-pbFocusAt>700", JS)
        self.assertIn("schedulePbAlign(ae,true,90)", JS)
    def test_restore_watch(self):
        self.assertIn("pbKbRestoring=true;pbPendingRestoreY=restoreY;", JS)
        self.assertIn("performance.now()-t0>550", JS)
        self.assertIn("if(pbKeyboard||pbKbClosing||pbKbRestoring)return;", JS)
        self.assertIn("pbPreKbScrollY=pbPendingRestoreY;", JS)
    def test_ghost_kept(self):
        self.assertIn("scrollTo({top:targetY,behavior:'auto'});", JS)
        self.assertIn("classList.add('pb-kb-settle')", JS)
        self.assertIn("const padBot=22,padTop=12;", JS)
if __name__ == "__main__":
    unittest.main()
