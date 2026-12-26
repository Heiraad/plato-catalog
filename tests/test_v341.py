import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V341(unittest.TestCase):
 def test_quick_cart_thin_ring_black_centre(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('background:#08080a!important')-300:css.index('background:#08080a!important')+300]  # v538: marker comment moved with profile rule, quick-cart rule stayed eager
  self.assertIn('background:#08080a!important',tail)
  self.assertIn('border:1px solid rgba(201,162,39,.55)!important',tail)
  self.assertIn('box-shadow:none!important',tail)
  self.assertNotIn('linear-gradient',tail)
 def test_focus_specificity(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v341'):]
  self.assertIn('body .pb2-picker-tools .pb2-sort:focus',tail)
  self.assertIn('body #view-profile .pb2-picker-tools .pb2-search:focus',tail)
  self.assertIn('align-self:flex-start!important',tail)
 def test_version(self):
  self.assertIn('?v=541',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v541'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
