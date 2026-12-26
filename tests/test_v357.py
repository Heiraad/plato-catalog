import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V357(unittest.TestCase):
 def test_plato_profile_proportions(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('margin-bottom:0.31cqw!important',css)
  self.assertIn('height:12.50cqw!important;min-height:12.50cqw!important;max-height:12.50cqw!important;margin-top:3.73cqw!important',css)
  self.assertIn('W*0.2613',js);self.assertIn('W*0.0487',js);self.assertIn('W*0.0399',js);self.assertIn('W*0.1852',js)
 def test_version(self):
  self.assertIn('?v=546',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v546'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
