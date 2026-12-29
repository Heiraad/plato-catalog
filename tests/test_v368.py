import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V368(unittest.TestCase):
 def test_balanced_fixed_bubble(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('text-wrap:balance',css)
  self.assertIn('-webkit-line-clamp:2!important',css)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
