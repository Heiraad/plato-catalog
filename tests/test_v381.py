import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V381(unittest.TestCase):
 def test_exact_pre_v378_search_design(self):
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8')
  # v380 square-close/no-toggle override fully gone
  self.assertNotIn('v380 compact search revert',css)
  self.assertNotIn('.search-open .pb2-search-close{width:38px!important',css)
  # untouched pre-v378 geometry: 42px magnifier + close circles
  self.assertIn('body.pb-compact .pb-bar .pb2-picker-tools .pb2-search-toggle{\n  width:42px!important;height:42px!important',css)
  self.assertIn('body.pb-compact .pb-bar .pb2-picker-tools .pb2-search-close{\n  width:42px!important;height:42px!important',css)
 def test_compact_search_docks_fully(self):
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8')
  self.assertIn('body.pb-compact.pb-keyboard:has(#view-profile .pb-bar .pb2-picker-tools.search-open .pb2-search:focus) #view-profile .pb-bar{position:sticky!important;top:calc(8px + env(safe-area-inset-top))!important;z-index:60!important}',css)
  js=(R/'assets/app-views.js').read_text(encoding='utf-8')
  self.assertIn("el.closest('.pb-bar .pb2-picker-tools.search-open')&&visTop>=8&&visBot<=vh-12)return",js)
 def test_version(self):
  self.assertIn('?v=381',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v381'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
