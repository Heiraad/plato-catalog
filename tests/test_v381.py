import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V381(unittest.TestCase):
 def test_dock_kept_design_superseded_by_v382(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('v382 owner-confirmed previous compact search model',css)
  self.assertIn('.search-open .pb2-search-close{width:38px!important',css)
 def test_compact_search_docks_fully(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('body.pb-keyboard.pb-compact:has(.pb-bar .pb2-picker-tools.search-open) #view-profile .pb-bar{position:sticky!important;top:calc(8px + env(safe-area-inset-top))!important;z-index:60!important}',css)
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn("el.closest('.pb-bar .pb2-picker-tools.search-open'))return;",js)  # v405: never align/drop compact search
 def test_version(self):
  self.assertIn('?v=556',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v556'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
