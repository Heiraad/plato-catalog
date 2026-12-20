import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V368(unittest.TestCase):
 def test_balanced_bubble(self):
  js=(R/'assets/app-views.js').read_text(encoding='utf-8')
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8')
  self.assertIn('two-plus lines: Plato width, never narrowed',js)
  self.assertNotIn('for(let cand=48',js)
  self.assertIn('*1.08; /* fallback-font safety */',js)
  self.assertIn('text-wrap:balance',css)
  self.assertIn('-webkit-line-clamp:unset!important',css)
 def test_version(self):
  self.assertIn('?v=368',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v368'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
