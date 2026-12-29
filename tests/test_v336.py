import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V336(unittest.TestCase):
 def test_identity_pop_height_animation(self):
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  fn=js[js.index('function pbAnimatePop'):js.index('/* v348 Platopedia-style')]
  self.assertIn("classList.add('is-open')",fn)
  self.assertIn("classList.add('is-open')",fn)
  self.assertIn('250',fn)
  self.assertNotIn('opacity',fn)
  self.assertIn('openAnim.finished.then',js)
 def test_chevron_and_color_transition(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v336 Star Skin'):]
  self.assertIn('transition:transform .34s',tail)
  self.assertIn('#pbColorPop .pb2-color{',tail)
  self.assertIn('box-shadow .28s ease',tail)
  self.assertIn('transform:scale(1.18)',tail)
 def test_tab_dot_inline_centred(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v336 profile tab item dot'):]
  self.assertIn('display:inline-flex;align-items:center;justify-content:center;gap:5px',tail)
  self.assertIn('white-space:nowrap',tail)
  self.assertIn('flex:0 0 6px',tail)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
