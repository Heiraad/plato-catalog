import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V335(unittest.TestCase):
 def test_setvalue_never_clips(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v335 Set value'):]
  self.assertIn('max-width:calc(100% - 20px)',tail)
  self.assertIn('overflow:visible',tail)
  self.assertIn('font-size:clamp(9.5px,2.9vw,12px)',tail)
  self.assertNotIn('max-width:58%',tail)
 def test_selected_ring_thin(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v335 selected'):css.index('/* v336 Star Skin')]
  self.assertIn('0 0 0 .5px rgba(238,214,136,.85)',tail)
  self.assertIn('0 0 14px rgba(201,162,39,.18)',tail)
  self.assertNotIn('0 0 0 2px',tail)
 def test_version(self):
  self.assertIn('?v=547',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v547'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
