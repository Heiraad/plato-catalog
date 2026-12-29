import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V374(unittest.TestCase):
 def test_name_and_bubble_closer_to_pfp(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('#view-profile .pb2-name-row{margin-top:-.39cqw!important}',css)
  self.assertIn('-Math.round(W*0.01)',js)
  # v373 bubble text centring preserved untouched
  self.assertIn('-webkit-box-pack:center!important',css)
  self.assertIn('padding-inline:9.5%!important;line-height:1.28!important',css)
  self.assertIn('actualBoundingBoxAscent',js)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
