import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V387(unittest.TestCase):
 def test_redesign_reverted_to_v383(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  html=(R/'index.html').read_text(encoding='utf-8')
  self.assertNotIn('Obsidian Gold',css)
  self.assertNotIn('Signature Gold',css)
  self.assertNotIn('pbSaveStatus',html)
  self.assertNotIn('display-prefs',html)
  self.assertIn('Concept A adaptive toolbar',css)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
