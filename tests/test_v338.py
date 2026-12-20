import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V338(unittest.TestCase):
 def test_compact_bar_height_morph(self):
  js=(R/'assets/app-views.js').read_text(encoding='utf-8')
  fn=js[js.index('function updatePbCompact'):js.index("addEventListener('scroll'")]
  self.assertIn('barOldH',fn)
  self.assertIn("{minHeight:barOldH+'px',opacity:1}",fn)
  self.assertIn("{minHeight:barNewH+'px',opacity:1}",fn)
  self.assertIn('duration:340',fn)
 def test_e2e_samples_both_ways(self):
  e=(R/'tests/e2e_smoke.py').read_text(encoding='utf-8')
  self.assertIn('compactIn',e);self.assertIn('compactOut',e)
  self.assertIn('bar_morph',e)
 def test_version(self):
  self.assertIn('?v=341',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v341'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
