import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V367(unittest.TestCase):
 def test_adaptive_bubble_removed(self):
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertNotIn('function pbBubbleMetrics',js)
  self.assertNotIn('sizePbBubble',js)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
