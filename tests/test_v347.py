import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V347(unittest.TestCase):
 def test_frame_previous_size_position(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v347 owner revert'):css.index('/* v354 Plato screenshot proportions')]
  self.assertIn('width:33cqw!important;height:33cqw!important',tail)
  self.assertIn('margin-top:-13.5cqw!important',tail)
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('W*0.3752',js);self.assertIn('W*0.1876',js)
 def test_version(self):
  self.assertIn('?v=552',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v552'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
