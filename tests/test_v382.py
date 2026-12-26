import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V382(unittest.TestCase):
 def test_no_side_circles_previous_model(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('.pb2-picker-tools.search-open .pb2-search-toggle{display:none!important}',css)
  self.assertIn('.pb2-picker-tools.search-open .pb2-search-close{width:38px!important;height:38px!important',css)
  self.assertIn('border-radius:10px!important;aspect-ratio:auto!important}',css)
  self.assertIn('.pb2-picker-tools.search-open .pb2-search{flex:1 1 auto!important;width:0!important;min-width:0!important;border-radius:10px!important}',css)
 def test_dock_fix_kept(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('body.pb-keyboard.pb-compact:has(.pb-bar .pb2-picker-tools.search-open) #view-profile .pb-bar{position:sticky!important',css)
 def test_version(self):
  self.assertIn('?v=558',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v558'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
