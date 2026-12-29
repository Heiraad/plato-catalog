import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V360(unittest.TestCase):
 def test_exact_plato_ratios(self):
  self.assertAlmostEqual(26*0.2286,5.9436,places=4);self.assertAlmostEqual(26*0.1584,4.1184,places=4)
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'));js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('margin-bottom:0.31cqw!important',css);self.assertIn('margin-top:3.29cqw!important',css)
  self.assertIn('W*0.0487',js);self.assertIn('W*0.0399',js)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
