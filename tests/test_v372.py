import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V372(unittest.TestCase):
 def test_plato_profile_proportions(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('#view-profile .pb2-banner{height:36cqw!important}',css)
  self.assertIn('#view-profile .pb2-bubble{width:88%!important;}',css)
  self.assertIn('drawCover(ims.banner,0,0,W,36*u)',js)
  self.assertIn('fy=22.36*u',js)
  self.assertIn('const bw=88*u',js)
  self.assertIn('by=69.76*u',js)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
