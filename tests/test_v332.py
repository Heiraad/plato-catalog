import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V332(unittest.TestCase):
 def test_pop_animation_chevron_color(self):
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('function pbAnimatePop(pop,opening)',js)
  self.assertIn('function pbCloseIdentityPop(popId,toggleId)',js)
  self.assertIn('pbAnimatePop(pop,true)',js)
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v332 chevron'):]
  self.assertIn('[aria-expanded="true"] .chev{transform:rotate(180deg)}',tail)
  self.assertIn('#pbColorPop .pb2-color.active .pb2-color-dot{\n transform:scale(1.18);',tail)
 def test_compact_flip_no_loop_ghost(self):
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  fn=js[js.index('function updatePbCompact()'):js.index("addEventListener('scroll'",js.index('function updatePbCompact()'))]
  self.assertIn('pbCompactLockUntil=performance.now()+360',fn)
  self.assertIn('flipEls',fn)
  self.assertIn("duration:280",fn)
  self.assertIn('opacity:1',fn)
  self.assertNotIn('opacity:0',fn)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
