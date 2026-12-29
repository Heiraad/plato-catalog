import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V338(unittest.TestCase):
 def test_compact_bar_height_morph(self):
  # v523 supersedes the v338 height morph (layout thrash/ghost):
  # transform-only FLIP, no min/max-height keyframes.
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  fn=js[js.index('function updatePbCompact'):js.index("addEventListener('scroll'")]
  self.assertNotIn('barOldH',fn)
  self.assertNotIn('morphProp',fn)
  self.assertIn('duration:280',fn)
 def test_e2e_samples_both_ways(self):
  e=(R/'tests/e2e_smoke.py').read_text(encoding='utf-8')
  self.assertIn('compactIn',e);self.assertIn('compactOut',e)
  self.assertIn('bar_morph',e)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
