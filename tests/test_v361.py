import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V361(unittest.TestCase):
 def test_full_plato_ratios(self):
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8');js=(R/'assets/app-views.js').read_text(encoding='utf-8')
  for s in ['height:31.10cqw!important','width:37.52cqw!important;height:37.52cqw!important;margin-top:-18.76cqw!important;margin-bottom:0.31cqw!important','width:77.30%!important;height:12.50cqw!important']:self.assertIn(s,css)
  for s in ['W*0.311','W*0.3752','W*0.2613','maxW=78.53','bm.h/100']:self.assertIn(s,js)
 def test_version(self):
  self.assertIn('?v=369',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v369'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
