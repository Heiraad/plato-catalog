import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V321(unittest.TestCase):
 def test_language_pill_geometry(self):
  html=(R/'index.html').read_text(encoding='utf-8')
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('<span class="lang-code">EN</span><svg class="lang-chevron"',html)
  self.assertIn('.topbar #langBtn{display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:7px!important;padding-inline:0!important;background-image:none!important',css)
  self.assertIn("querySelector('.lang-code')",js)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
