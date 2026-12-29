import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V400(unittest.TestCase):
 def test_expanded_search_liquid_glass(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.rindex('v400 expanded compact search'):]
  self.assertIn('.pb-bar:has(.pb2-picker-tools.search-open)',tail)
  self.assertIn('backdrop-filter:blur(var(--glass-blur-md,16px)) saturate(165%)!important',tail)
  self.assertIn('.search-open .pb2-search-close',tail)
  self.assertIn('pb-bar-instant #view-profile .pb-bar:has(.pb2-picker-tools.search-open)',tail)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
