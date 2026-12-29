import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V330(unittest.TestCase):
 def test_pill_slide_mobile_transform_only(self):
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('movePbPill(false)',js)
  self.assertNotIn('movePbPill(pbTabRapid||innerWidth<=860)',js)
  pill=js[js.index('function movePbPill'):js.index("addEventListener('resize'",js.index('function movePbPill'))]
  self.assertNotIn('innerWidth<=860',pill)
  self.assertIn('DOMMatrixReadOnly',pill)  # rapid retarget from live position
  self.assertIn('opacity:1',pill)
  self.assertNotIn('opacity:0',pill)
 def test_content_slide_no_ghost(self):
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  seg=js[js.index('v330 content transition'):js.index('v330 content transition')+700]
  self.assertIn('translate3d(${pbTabDir*18}px,0,0)',seg)
  self.assertIn('opacity:1',seg)
  self.assertNotIn('opacity:0',seg)
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertNotIn('transform:none!important;isolation:isolate',css)
 def test_equal_cells_total_copy(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v330 profile tab layout'):]
  self.assertIn('display:flex!important;flex-wrap:nowrap;grid-template-columns:none!important',tail)
  self.assertIn('flex:0 0 auto!important;width:auto!important;min-width:92px!important',tail)
  self.assertIn('justify-content:space-between!important',tail)
  self.assertIn('padding:10px 4px!important',tail)
  self.assertIn('#shareProfile{height:46px!important',tail)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
