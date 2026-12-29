import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V337(unittest.TestCase):
 def test_total_row_balanced(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v337 Your set Total'):]
  self.assertIn('padding:9px 2px!important;min-height:38px!important',tail)
  self.assertIn('.pb2-total-value{',tail)
  self.assertIn('gap:7px',tail)
  self.assertIn('.pb2-total-part{display:inline-flex;align-items:center;gap:5px',tail)
  self.assertIn('.pb2-total-dot{',tail)
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('class="pb2-total-value"',js)
  self.assertIn('class="pb2-total-dot"',js)
 def test_transition_specificity(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('body #view-profile .pb2-panel #pbColorToggle .chev',css)
  self.assertIn('body #view-profile .pb2-panel #pbColorPop .pb2-color{',css)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
