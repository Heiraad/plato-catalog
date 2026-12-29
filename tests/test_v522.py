import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V522Tests(unittest.TestCase):
 def test_transform_only_morph(self):
  js=read('assets/app-views.js')
  seg=js[js.index('function updatePbCompact'):js.index("addEventListener('scroll'",js.index('function updatePbCompact'))]
  self.assertIn('v522 smooth compact morph',seg)
  self.assertIn("querySelectorAll('.pb2-tabs [data-pb-tab]')",seg)
  self.assertIn('duration:280',seg)
  self.assertIn('scrollActivePbTab(true)',seg)
  self.assertNotIn('minHeight',seg);self.assertNotIn('maxHeight',seg)
  self.assertNotIn('opacity:tools',seg);self.assertNotIn('opacity:tools?.35',seg)
  self.assertIn("classList.add('pb-morphing')",seg)
  css=read('assets/styles-views.css')
  tail=css[css.index('/* v522 smooth compact morph'):]
  self.assertIn('backdrop-filter:none!important',tail)
  self.assertIn('clip-path:inset(-72px 0 -72px 0)',tail)
  self.assertIn('will-change:transform',tail)
 def test_reduced_motion_instant(self):
  js=read('assets/app-views.js')
  seg=js[js.index('function updatePbCompact'):js.index("addEventListener('scroll'",js.index('function updatePbCompact'))]
  self.assertIn("prefers-reduced-motion: reduce",seg)
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'))
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
  self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
