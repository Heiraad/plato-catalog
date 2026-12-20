import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V357(unittest.TestCase):
 def test_plato_profile_proportions(self):
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8')
  js=(R/'assets/app-views.js').read_text(encoding='utf-8')
  self.assertIn('margin-bottom:-2.07cqw!important',css)
  self.assertIn('height:15.61cqw!important;min-height:15.61cqw!important;max-height:15.61cqw!important;margin-top:3.72cqw!important',css)
  self.assertIn('W*0.2600',js);self.assertIn('W*0.0483',js);self.assertIn('W*0.0512',js);self.assertIn('W*0.1561',js)
 def test_version(self):
  self.assertIn('?v=360',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v360'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
