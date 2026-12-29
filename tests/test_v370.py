import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V370(unittest.TestCase):
 def test_fixed_plato_bubble_no_adaptive(self):
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertNotIn('pbBubbleMetrics',js);self.assertNotIn('sizePbBubble',js)
  self.assertIn('const bw=Math.round(W*0.88),bh2=Math.round(W*0.1852)',js)
  self.assertIn('#view-profile .pb2-bubble{height:18.52cqw!important;min-height:18.52cqw!important;max-height:18.52cqw!important;transition:none!important}',css)
  self.assertIn('#view-profile .pb2-bubble.has-art{background:transparent!important',css)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
