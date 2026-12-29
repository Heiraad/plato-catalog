import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V376(unittest.TestCase):
 def test_name_bubble_higher_and_identity_default(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  html=(R/'index.html').read_text(encoding='utf-8')
  self.assertIn('#view-profile .pb2-name-row{margin-top:-.39cqw!important}',css)
  self.assertIn('-Math.round(W*0.007)',js)
  self.assertIn("-webkit-box-pack:center!important",css)  # bubble text centring preserved
  self.assertIn("let pbActiveTab='identity'",js)
  self.assertIn('data-pb-tab="identity" aria-selected="true" class="active"',html)
  self.assertIn('data-pb-tab="banner" aria-selected="false"',html)
  self.assertIn('data-pb-panel="identity">',html)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
