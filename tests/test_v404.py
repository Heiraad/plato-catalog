import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V404(unittest.TestCase):
 def test_search_keyboard_opaque_no_ghost(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.rindex('v404 search/keyboard ghost'):]
  self.assertIn('background:#07080c!important',tail)
  self.assertIn('backdrop-filter:none!important',tail)
  self.assertIn('pb-keyboard #view-profile .pb-bar',tail)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
