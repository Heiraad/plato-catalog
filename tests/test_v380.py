import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V380(unittest.TestCase):
 def test_compact_search_revert(self):
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8')
  self.assertIn('.pb2-picker-tools.search-open .pb2-search-toggle{display:none!important}',css)
  self.assertIn('.pb2-picker-tools.search-open .pb2-search-close{width:38px!important;height:38px!important',css)
  self.assertIn('border-radius:10px!important;aspect-ratio:auto!important}',css)
 def test_version(self):
  self.assertIn('?v=380',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v380'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
