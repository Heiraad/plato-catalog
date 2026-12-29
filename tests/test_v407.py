import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V407(unittest.TestCase):
 def test_star_skin_clear_is_same_circle(self):
  css=(R/'styles.css').read_text(encoding='utf-8')
  # Star Skin X shares the exact clear-slot circle rules, not a
  # default grey rectangular button (owner screenshot 2026-12-21).
  self.assertIn('.pb2-clear-slot,.pb2-clear-skin{width:28px;height:28px;border-radius:50%',css)
  self.assertIn('.pb2-summary-row .pb2-clear-slot,.pb2-summary-row .pb2-clear-skin{width:34px;height:34px;min-width:34px;min-height:34px;padding:0;border-radius:50%;display:grid;place-items:center;align-self:center;justify-self:end;flex:none}',css)
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn("'pb2-clear-skin'",js)  # v559 row builder passes clear class
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
