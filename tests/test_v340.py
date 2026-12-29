import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V340(unittest.TestCase):
 def test_search_single_inner_ring(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v340'):]
  self.assertIn('outline:none!important',tail)
  self.assertIn('box-shadow:inset 0 0 0 1px rgba(201,162,39,.38)!important',tail)
  self.assertNotIn('0 0 0 3px',tail)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
