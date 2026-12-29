import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V399(unittest.TestCase):
 def test_search_opens_in_place_no_jump(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.rindex('v399 compact toolbar'):]
  self.assertIn('top:var(--pb-preview-h,340px)!important',tail)
  self.assertIn('position:sticky!important;top:0!important',tail)
 def test_search_tap_instant_opaque_frame(self):
  app=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('function pbSearchInstant()',app)
  self.assertIn("pbSearchInstant();pbArmSearchHold();tools.classList.add('search-open')",app)  # v406 capture before dock
  self.assertIn("pbSearchInstant();pbSearchHoldY=null;tools.classList.remove('search-open')",app)
 def test_liquid_glass_resting_only(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.rindex('v399 compact toolbar'):]
  self.assertIn('backdrop-filter:blur(var(--glass-blur-md,16px)) saturate(165%)!important',tail)
  self.assertIn('pb-bar-hide #view-profile .pb-bar',tail)
  self.assertIn('prefers-reduced-transparency:reduce',tail)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
