import pathlib,unittest
ROOT=pathlib.Path(__file__).resolve().parent.parent
class V308(unittest.TestCase):
 def read(self,p):
  s=(ROOT/p).read_text(encoding='utf-8')
  return (ROOT/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (ROOT/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
 def test_specificity_all_states(self):
  css=self.read('assets/styles-views.css')
  for state in ('view-switching','pb-animating','pb-keyboard','pb-kb-settle'):
   self.assertIn(state,css)
  tail=css[css.rindex('v308 specificity'):]
  for state in ('pb-animating','pb-keyboard','pb-kb-settle'):
   self.assertIn(f'body.{state}[data-view]',tail)
   self.assertIn(f'body.pb-compact.{state}[data-view] .pb-bar',tail)
  self.assertIn('backdrop-filter:none!important',tail)
 def test_v167_topbar_gone(self):
  css=self.read('assets/styles-views.css')
  self.assertNotIn('body[data-view="profile"] .topbar{background:#0a0a0c',css)
 def test_desktop_keyboard_guard(self):
  js=self.read('assets/app-views.js')
  self.assertIn('if(on&&innerWidth>1100)return',js)
  align=js[js.index('function alignPbField'):js.index('function alignPbField')+200]
  self.assertIn('if(innerWidth>1100)return',align)
  self.assertIn('const padBot=22,padTop=12;',js)
 def test_morph_band(self):
  css=self.read('assets/styles-views.css')
  self.assertIn('@media(min-width:561px) and (max-width:860px)',css)
  self.assertIn('minmax(0,420px) 58px 40px!important',css[css.rindex('v308 header morph'):])
 def test_events_pbswap(self):
  js=self.read('assets/app-views.js')
  self.assertIn('const dayFmt=',js);self.assertIn('tickEls',js)
  self.assertIn('weservStatic(u)',js)
if __name__=='__main__':unittest.main()
