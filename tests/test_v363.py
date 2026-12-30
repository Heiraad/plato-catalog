import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V365(unittest.TestCase):
 def test_plato_bubble_size(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  for s in ['width:88%!important','canvas{width:100%!important;height:18.52cqw!important','font-size:4.59cqw!important']:
   self.assertIn(s,css)
  for s in ['88*u','18.52*u','maxW=bw*.81']:
   self.assertIn(s,js)
 def test_version(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('Roboto,"Roboto Light",Arial,sans-serif!important;font-weight:400!important',css)
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
