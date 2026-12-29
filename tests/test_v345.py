import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V345(unittest.TestCase):
 def test_frame_contained_platopedia_scale(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v345 frame scale'):]
  self.assertIn('width:37.52cqw!important;height:37.52cqw!important',tail)
  self.assertIn('margin-top:-13.64cqw!important',tail)
  self.assertIn('object-fit:contain!important',tail)
  self.assertIn('#view-profile .pb2-card{overflow:hidden}',tail)
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('W*0.3752',js);self.assertIn('W*0.1876',js)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
