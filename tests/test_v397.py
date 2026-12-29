import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V397(unittest.TestCase):
 def test_ghost_root_fix(self):
  views=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('function revealPbBarInstant()',views)
  self.assertIn('pb-bar-instant',views);self.assertIn('pb-bar-instant',css)
  self.assertIn('body.pb-compact.pb-bar-hide #view-profile .pb-bar{opacity:0!important}',css)
  self.assertIn('body.pb-keyboard #view-profile .pb-bar',css)
  self.assertIn("!['banner','frame','bubble','badge'].includes(pbActiveTab)",views)
 def test_manual_scroll_typing_stays(self):
  views=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('pbKbTouchMoveAt',views)
  self.assertIn('manual scroll to the card wins',views)
  self.assertIn('if(pbUserScrolledInKb)pbKbManualField=e.target',views)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
