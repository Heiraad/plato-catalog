import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V507Tests(unittest.TestCase):
 def test_v506_hype_effect_removed(self):
  blob=read('app.js')+read('assets/app-views.js')+read('index.html')+read('assets/styles-views.css')
  for x in ['pbHypePicker','pbHypeFx','pbHypePill','hypeEffect','pb-hype-fx','profile.hype']:
   self.assertNotIn(x,blob)
 def test_pips_before_coins_no_slash_breathing(self):
  app=read('app.js');css=read('assets/styles-views.css')
  self.assertIn("context==='card'||context==='drawer')?[...rawPs].sort((a,b)=>b.cur-a.cur)",app)
  self.assertIn("join(context==='card'&&ps.length>1?'':",app)
  self.assertIn('.card .price-now.dual{flex-direction:column;align-items:flex-start;gap:6px',css)
  self.assertIn('.new-week.is-compact .card .price-now.dual{gap:4px}',css)
  self.assertIn('height:52px;min-height:52px',css)
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'));self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
