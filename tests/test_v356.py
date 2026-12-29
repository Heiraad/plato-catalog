import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V356(unittest.TestCase):
 def test_cart_opaque_slide_out_no_fade(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v356 cart close ghost fix'):css.index('/* v356 cart close ghost fix')+1400]  # v538 split
  self.assertIn('#cartDrawer .drawer-panel{background:#131318!important;opacity:1!important',tail)
  self.assertIn('#cartDrawer.closing .drawer-panel{opacity:1!important;transform:translate3d(100%,0,0)!important',tail)
  self.assertIn('backdrop-filter:none!important',tail)
  self.assertNotIn('opacity:0',tail)
  app=(R/'app.js').read_text(encoding='utf-8')
  self.assertIn("top.classList.add('topbar-moving')",app)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
