import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V401(unittest.TestCase):
 def test_bubble_lower_centring_untouched(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.rindex('v401 bubble'):]
  self.assertIn('.pb2-bubble{margin-top:3.29cqw!important}',tail)
  app=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('W*0.0399',app)
 def test_keyboard_search_same_geometry(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.rindex('v401 bubble'):]
  self.assertIn('body.pb-keyboard.pb-compact:has(.pb-bar .pb2-picker-tools.search-open) #view-profile .pb-bar',tail)
  self.assertIn('top:var(--pb-preview-h,340px)!important',tail)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
