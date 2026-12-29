import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V349(unittest.TestCase):
 def test_grid_rows_waapi_opaque(self):
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  seg=js[js.index('function pbAnimatePop'):js.index('/* v348 Platopedia-style')]
  self.assertIn("height:from+'px'",seg)
  self.assertIn("height:to+'px'",seg)
  self.assertIn('duration:250',seg)
  self.assertNotIn('opacity',seg);self.assertNotIn('transform',seg)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
