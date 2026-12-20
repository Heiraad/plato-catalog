import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V349(unittest.TestCase):
 def test_grid_rows_waapi_opaque(self):
  js=(R/'assets/app-views.js').read_text(encoding='utf-8')
  seg=js[js.index('function pbAnimatePop'):js.index('function pbCloseIdentityPop')]
  self.assertIn("gridTemplateRows:opening?'0fr':'1fr'",seg)
  self.assertIn("gridTemplateRows:opening?'1fr':'0fr'",seg)
  self.assertIn('duration:250',seg)
  self.assertNotIn('opacity',seg);self.assertNotIn('transform',seg)
 def test_version(self):
  self.assertIn('?v=349',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v349'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
