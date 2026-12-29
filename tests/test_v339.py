import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V339(unittest.TestCase):
 def test_sort_ring_subtle_and_blur(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v339'):]
  self.assertIn('outline:1px solid rgba(201,162,39,.45)!important',tail)
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('else if(a&&document.activeElement===a)a.blur()',js)
 def test_toast_icon_name_one_line(self):
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn("pbSetSlot(slot,id)",js)
  self.assertIn("pbSetSlot(slot,'',false)",js)
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v339'):]
  self.assertIn('white-space:nowrap!important',tail)
 def test_compact_morph_class(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('.pb2-tabs.pb-morphing{\n height:auto!important;align-self:flex-start!important}',css)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
