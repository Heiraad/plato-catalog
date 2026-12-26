import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V383(unittest.TestCase):
 def test_sort_beside_close(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('.pb2-picker-tools.search-open .pb2-sort{display:block!important',css)
  self.assertIn('flex:0 0 min(var(--sort-w,88px),42vw)!important',css)
 def test_concept_a_adaptive_toolbar(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('Concept A adaptive toolbar',css)
  self.assertIn('.pb-bar:has(.pb2-picker-tools.search-open) .pb2-tabs{display:none!important}',css)
  self.assertIn('.pb2-picker-tools.search-open .pb2-search{flex:1 1 auto!important;width:0!important',css)
 def test_keyboard_back_keeps_scroll_and_dock(self):
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('const compactSearch=',js)
  self.assertIn('const restoreY=null; /* v448:',js)
  self.assertIn('const keepScroll=compactSearch||pbUserScrolledInKb',js)
  self.assertIn("inp.focus({preventScroll:true})",js)
  self.assertIn("document.addEventListener('blur',pbFocusOut,true)",js)
  self.assertIn('body.pb-compact:has(.pb-bar .pb2-picker-tools.search-open) #view-profile .pb-bar{position:sticky!important',css)
 def test_version(self):
  self.assertIn('?v=543',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v543'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
