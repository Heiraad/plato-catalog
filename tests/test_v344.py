import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V344(unittest.TestCase):
 def test_download_png_dark_liquid(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v344 Download PNG'):]
  self.assertIn('rgba(18,18,22,.92)',tail)
  self.assertIn('rgba(10,10,13,.96)',tail)
  self.assertIn('inset 0 1px 0 rgba(255,255,255,.10)',tail)
  self.assertNotIn('#1b1f29',tail)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
