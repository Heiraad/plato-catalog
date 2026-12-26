import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V346(unittest.TestCase):
 def test_grid_accordion_opaque_no_ghost(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v346 Star Skin'):]
  self.assertIn('grid-template-rows:0fr!important',tail)
  self.assertIn('grid-template-rows:1fr!important',tail)
  self.assertIn('min-height:0!important;overflow:hidden!important',tail)
  self.assertIn('background:#0a0a0c!important;opacity:1!important;transform:none!important',tail)
  self.assertIn('transition:grid-template-rows .25s',tail)
  self.assertIn('padding:12px',tail)
 def test_version(self):
  self.assertIn('?v=539',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v539'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
