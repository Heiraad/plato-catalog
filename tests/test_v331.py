import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V331(unittest.TestCase):
 def test_manual_scroll_stays(self):
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('pbAligningUntil=performance.now()+160',js)
  self.assertIn('momentum scroll after the finger lifts',js)
  inp=js[js.index("document.addEventListener('input'"):js.index("document.addEventListener('click'")]
  self.assertIn('cancelPbAlign()',inp);self.assertNotIn('schedulePbAlign',inp)
  click=js[js.index("document.addEventListener('click'"):js.index("document.addEventListener('focusout'")]
  self.assertNotIn('schedulePbAlign',click)
  self.assertIn('if(pbKbManualField===ae||pbUserScrolledInKb){cancelPbAlign();return}',js)
 def test_compact_disabled_keyboard_and_close(self):
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  fn=js[js.index('function updatePbCompact()'):js.index('function updatePbCompact()')+200]
  self.assertIn("if(pbKeyboard||pbKbClosing||document.body.classList.contains('pb-kb-settle'))return",fn)
  self.assertIn('pbCompactAfterSettle=!keepScroll;settlePbKeyboardLayout()',js)
  self.assertIn('finishPbKeyboardClose(reveal,keepScroll)',js)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
