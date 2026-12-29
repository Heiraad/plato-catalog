import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V405(unittest.TestCase):
 def test_search_bar_dark_liquid_glass(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.rindex('v405 expanded search bar'):]
  self.assertIn('rgba(5,6,10,.88)',tail)
  self.assertNotIn('backdrop-filter:blur(var(--glass-blur-lg,18px)) saturate(150%)!important',tail)
  self.assertIn('background:#0f1015!important',tail)
  self.assertIn('pb-bar-instant',tail)  # first frame opaque, no ghost
 def test_search_tap_stays_in_place(self):
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('function pbHoldCompactSearch()',js)
  self.assertIn('pbArmSearchHold();tools.classList.add',js)
  # align never pinBottom-drops compact search
  self.assertIn("el.closest('.pb-bar .pb2-picker-tools.search-open'))return;",js)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
