import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V403(unittest.TestCase):
 def test_darker_black_liquid_glass(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.rindex('v403 darker black Liquid Glass'):]
  self.assertIn('rgba(6,7,11,.78)',tail)
  self.assertIn('rgba(0,0,0,.34)',tail)
  self.assertIn('.pb-bar:has(.pb2-picker-tools.search-open)',tail)
  self.assertNotIn('rgba(255,255,255,.14),rgba(255,255,255,.045)',tail)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
