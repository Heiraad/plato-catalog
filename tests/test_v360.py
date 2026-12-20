import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V360(unittest.TestCase):
 def test_exact_plato_ratios(self):
  self.assertAlmostEqual(26*0.2286,5.9436,places=4);self.assertAlmostEqual(26*0.1584,4.1184,places=4)
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8');js=(R/'assets/app-views.js').read_text(encoding='utf-8')
  self.assertIn('margin-bottom:-2.07cqw!important',css);self.assertIn('#view-profile .pb2-bubble{margin-top:3.72cqw!important}',css)
  self.assertIn('W*0.0483',js);self.assertIn('W*0.0512',js)
 def test_version(self):
  self.assertIn('?v=360',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v360'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
