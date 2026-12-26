import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V373(unittest.TestCase):
 def test_bubble_text_optical_centre(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('-webkit-box-pack:center!important',css)
  self.assertIn('padding-block:0!important;padding-inline:9.5%!important;line-height:1.28!important',css)
  self.assertIn('text-wrap:balance!important',css)
  self.assertIn('actualBoundingBoxAscent',js)
  self.assertIn('const lineH=Math.round(bioPx*1.28)',js)
 def test_version(self):
  self.assertIn('?v=558',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v558'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
