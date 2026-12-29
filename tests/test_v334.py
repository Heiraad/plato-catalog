import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V334(unittest.TestCase):
 def test_en_pill_liquid_glass_family(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v334 EN pill'):]
  for sel in ('.topbar #langBtn','.topbar .topbar-cart','.topbar #filterBtn','.topbar #search','.topbar .tabs'):
   self.assertIn(sel,tail)
  self.assertIn('rgba(255,255,255,.18)',tail)
  self.assertIn('blur(var(--glass-blur-2xl,24px)) saturate(1.6)',tail)
  self.assertIn('inset 0 1px 0 rgba(255,255,255,.30)',tail)
  self.assertIn('prefers-reduced-transparency',tail)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
