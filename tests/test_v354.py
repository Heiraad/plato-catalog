import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V354(unittest.TestCase):
 def test_plato_pfp_frame_and_username_gap(self):
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8')
  js=(R/'assets/app-views.js').read_text(encoding='utf-8')
  self.assertIn('width:37.33cqw!important;height:37.33cqw!important',css)
  self.assertIn('margin-top:-15.66cqw!important;margin-bottom:-1.67cqw!important',css)
  self.assertAlmostEqual(26.00*112/78,37.33,places=2)
  self.assertAlmostEqual(37.33*0.6965,26.00,places=2)
  # centre 41.51, avatar bottom 54.51, name text top 60.85: gap 6.34cqw
  self.assertAlmostEqual((38.5-15.66+37.33/2)+13.00,54.50,places=2)
  self.assertIn('W*0.3733',js);self.assertIn('W*0.2600',js);self.assertIn('W*0.0523',js)
 def test_version(self):
  self.assertIn('?v=356',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v356'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
