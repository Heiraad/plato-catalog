import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V343(unittest.TestCase):
 def test_quick_cart_reverts_to_v323(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v343 owner revert'):]
  self.assertIn('background:rgba(201,162,39,.9)!important',tail)
  self.assertIn('color:#1a1305!important',tail)
  self.assertIn('border:1px solid rgba(255,232,170,.75)!important',tail)
  self.assertIn('font-size:15px!important',tail)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
