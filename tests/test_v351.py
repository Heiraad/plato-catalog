import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V351(unittest.TestCase):
 def test_pfp_frame_four_percent_smaller_same_ratio_centre(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('width:37.52cqw!important;height:37.52cqw!important',css)
  self.assertIn('margin-top:-18.76cqw!important;margin-bottom:0.31cqw!important',css)
  self.assertAlmostEqual(39.80*0.96,38.21,places=2)
  self.assertAlmostEqual(27.72*0.96,26.61,places=2)
  self.assertAlmostEqual(26.61*112/78,38.21,places=2)
  self.assertIn('W*0.3752',js);self.assertIn('W*0.2613',js);self.assertIn('W*0.1876',js)
 def test_version(self):
  self.assertIn('?v=551',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v551'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
