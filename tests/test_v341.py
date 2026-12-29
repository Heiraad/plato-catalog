import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V341(unittest.TestCase):
 def test_quick_cart_thin_ring_black_centre(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  # v583 consolidation: v341 black-centre values were provably dead;
  # live winner is the v343 gold in-cart disc
  tail=css[css.index('/* v343 owner revert'):css.index('/* v343 owner revert')+460]
  self.assertIn('background:rgba(201,162,39,.9)!important',tail)
  self.assertIn('border:1px solid rgba(255,232,170,.75)!important',tail)
  self.assertIn('box-shadow:inset 0 1px 0 rgba(255,255,255,.45),0 6px 16px rgba(0,0,0,.30)!important',tail)
  self.assertNotIn('linear-gradient',tail)
 def test_focus_specificity(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v341'):]
  self.assertIn('body .pb2-picker-tools .pb2-sort:focus',tail)
  self.assertIn('body #view-profile .pb2-picker-tools .pb2-search:focus',tail)
  self.assertIn('align-self:flex-start!important',tail)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
