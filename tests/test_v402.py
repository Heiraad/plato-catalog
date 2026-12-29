import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V402(unittest.TestCase):
 def test_scroll_hide_immediate_no_reselect(self):
  app=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn("ae.matches('input,select,textarea,[contenteditable=\"true\"]')",app)
  self.assertNotIn("(ae&&ae.closest&&ae.closest('.pb-bar'))||",app)
  self.assertIn('pbBarAcc>18&&y>300',app)
  self.assertIn('pbBarAcc=0;pbBarLastY=Math.max(0,scrollY);revealPbBarInstant()',app)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
