import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V390(unittest.TestCase):
 def test_search_animation_and_bar_hide(self):
  v=(R/'assets/app-views.js').read_text(encoding='utf-8')
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8')
  self.assertIn('pb-bar-hide',v);self.assertIn('pbBarAcc>28',v);self.assertIn('pbBarAcc<-14',v)
  self.assertIn('search-closing',v);self.assertIn('@keyframes pbSearchIn',css);self.assertIn('@keyframes pbSearchOut',css)
  self.assertIn('body.pb-compact.pb-bar-hide #view-profile .pb-bar',css)
 def test_version(self):
  self.assertIn('?v=391',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v391'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
