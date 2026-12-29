import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V408(unittest.TestCase):
 def test_closed_bar_black_glass_no_card_bleed(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.rindex('v408 Banner scroll ghost'):]
  self.assertIn('rgba(5,6,10,.88)',tail)
  self.assertIn('rgba(7,8,13,.80)',tail)
  self.assertIn('backdrop-filter:blur(var(--glass-blur-lg,18px)) saturate(115%)!important',tail)
  self.assertNotIn('saturate(165%)',tail)
  self.assertIn('pb-bar-hide',tail)  # hidden state stays opaque, no ghost
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
