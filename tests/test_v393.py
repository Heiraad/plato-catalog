import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V393(unittest.TestCase):
 def test_compact_bar_scroll_direction(self):
  views=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('v393/v396: compact toolbar only hides',views)
  self.assertIn('pbBarAcc>18',views);self.assertIn('pbBarAcc<-12',views)
  self.assertIn("document.querySelector('.pb-bar .search-open,.sort-menu')",views)
  self.assertIn('body.pb-compact.pb-bar-hide #view-profile .pb-bar',css)
  self.assertIn('translate3d(0,calc(-100% - 16px),0)',css)
  self.assertNotIn('search-closing',views)
  self.assertIn('padding-inline:15px 34px!important',css)
  self.assertIn('background-position:right 15px center!important',css)
  self.assertIn('width:88px!important',css)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
