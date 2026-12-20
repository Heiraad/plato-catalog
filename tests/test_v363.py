import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V365(unittest.TestCase):
 def test_plato_bubble_size(self):
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8')
  js=(R/'assets/app-views.js').read_text(encoding='utf-8')
  for s in ['width:78.53%!important;height:18.52cqw!important','canvas{width:100%!important;height:18.52cqw!important','font-size:5.00cqw!important;line-height:1.22!important;padding-inline:8.50cqw!important']:
   self.assertIn(s,css)
  for s in ['maxW=78.53','bm.w/100','bm.h/100','bw*0.784']:
   self.assertIn(s,js)
 def test_version(self):
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8')
  self.assertIn('Roboto,"Roboto Light",Arial,sans-serif!important;font-weight:400!important',css)
  self.assertIn('?v=369',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v369'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
