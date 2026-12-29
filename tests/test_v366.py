import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V366(unittest.TestCase):
 def test_pfp_banner_overlap(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  # centre 5.12cqw below banner edge; overlap=(13.065-5.12)/26.13=30.4%
  self.assertIn('#view-profile .pb2-frame{margin-top:-13.64cqw!important}',css)
  self.assertIn('W*0.36-W*0.1876+W*0.0512',js)
  self.assertAlmostEqual((13.065-5.12)/26.13,0.304,places=3)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
