import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V351(unittest.TestCase):
 def test_pfp_frame_four_percent_smaller_same_ratio_centre(self):
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8')
  js=(R/'assets/app-views.js').read_text(encoding='utf-8')
  self.assertIn('width:37.33cqw!important;height:37.33cqw!important',css)
  self.assertIn('margin-top:-15.66cqw!important;margin-bottom:-1.67cqw!important',css)
  self.assertAlmostEqual(39.80*0.96,38.21,places=2)
  self.assertAlmostEqual(27.72*0.96,26.61,places=2)
  self.assertAlmostEqual(26.61*112/78,38.21,places=2)
  self.assertIn('W*0.3733',js);self.assertIn('W*0.2600',js);self.assertIn('W*0.1566',js)
 def test_version(self):
  self.assertIn('?v=356',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v356'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
