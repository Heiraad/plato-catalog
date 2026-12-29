import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V353(unittest.TestCase):
 def test_username_label_matches_bio_muted_colour(self):
  html=(R/'index.html').read_text(encoding='utf-8')
  css=(R/'styles.css').read_text(encoding='utf-8')
  self.assertIn('<h3 class="pb2-username-label" data-i18n="username">',html)
  self.assertIn('.pb2-label{display:grid;gap:8px;color:#9a9aa3',css)
  self.assertIn('.pb2-id-section h3.pb2-username-label{color:#9a9aa3}',css)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
