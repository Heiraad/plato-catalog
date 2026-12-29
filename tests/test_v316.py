import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class Ux316(unittest.TestCase):
 def test_features(self):
  html,app,views,css=read('index.html'),read('app.js'),read('assets/app-views.js'),read('assets/styles-views.css')
  for x in ['langBtn','langMenu','semantic-badges','hueSelected','pbUsernameCount','pbBioCount','pbUndo','pbRedo','pbAddSetCart','backTop']: self.assertIn(x,html)
  self.assertNotIn('confirm(t(',views)
  for x in ['darkConfirm','audio-player','cartImportTotals','pendingCartImport']: self.assertIn(x,app)
  for x in ['pbRedoStack','pb2-summary-thumb','pb2-clear-skin','cardTap','syncHueSelected','initUx316','defaultWhite']: self.assertIn(x,views)
  for x in ['semantic-badges','.cart-totals,.cart-actions{position:sticky','.hue.active::after','.lang-menu']: self.assertIn(x,css)
  self.assertRegex(html,r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  self.assertNotIn('pb-live-a',html+views+css)
if __name__=='__main__':unittest.main()
