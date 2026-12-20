import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V336(unittest.TestCase):
 def test_identity_pop_height_animation(self):
  js=(R/'assets/app-views.js').read_text(encoding='utf-8')
  fn=js[js.index('function pbAnimatePop'):js.index('function pbCloseIdentityPop')]
  self.assertIn("height:fromH+'px'",fn)
  self.assertIn("height:toH+'px'",fn)
  self.assertIn('opacity:opening?1:0',fn)
  self.assertIn('translate3d(0,',fn)
  self.assertIn('duration:opening?340:260',fn)
  self.assertIn('openAnim.finished.then',js)
 def test_chevron_and_color_transition(self):
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8')
  tail=css[css.index('/* v336 Star Skin'):]
  self.assertIn('transition:transform .34s',tail)
  self.assertIn('#pbColorPop .pb2-color{',tail)
  self.assertIn('box-shadow .28s ease',tail)
  self.assertIn('transform:scale(1.18)',tail)
 def test_tab_dot_inline_centred(self):
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8')
  tail=css[css.index('/* v336 profile tab item dot'):]
  self.assertIn('display:inline-flex;align-items:center;justify-content:center;gap:5px',tail)
  self.assertIn('white-space:nowrap',tail)
  self.assertIn('flex:0 0 6px',tail)
 def test_version(self):
  self.assertIn('?v=339',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v339'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
