import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
JS=(R/'assets/app-views.js').read_text(encoding='utf-8')
class V318(unittest.TestCase):
 def test_manual_scroll_disables_align(self):
  self.assertIn('pbKbManualField=document.activeElement;cancelPbAlign();',JS)
  self.assertIn('pbKbManualField===el',JS)
  self.assertIn("addEventListener('wheel'",JS)
 def test_typing_never_realigns(self):
  block=JS[JS.index("document.addEventListener('input'"):JS.index("document.addEventListener('click'")]
  self.assertNotIn('schedulePbAlign',block)
  self.assertIn('cancelPbAlign()',block)
 def test_new_tap_one_align_and_restore(self):
  self.assertIn('tapping the already focused field',JS)  # v331 no re-align on tap
  self.assertIn('const restoreY=(!compactSearch&&!pbUserScrolledInKb&&pbPreKbScrollY!==null)?pbPreKbScrollY:null;',JS)
 def test_version(self):
  self.assertIn('?v=390',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v390'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
