import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V525Tests(unittest.TestCase):
 def test_search_cls_flip(self):
  js=read('app.js')
  # capture resultbar top before the rail toggles, slide siblings on
  # transform only after rebuild (layout-shift never counts transform)
  self.assertIn("const rbTopBefore=(!firstFilter&&!fromCurrency&&state.view==='catalog'&&rbEl)?rbEl.getBoundingClientRect().top:null",js)
  self.assertIn("el.animate([{transform:'translateY('+dy+'px)'},{transform:'translateY(0)'}],{duration:300,easing:'cubic-bezier(.22,1,.36,1)'})",js)
  self.assertIn("prefers-reduced-motion: reduce",js[js.index('rbTopBefore!==null'):js.index('rbTopBefore!==null')+200])
  # no reserved blank gap: rail still fully hides on search
  self.assertIn("sec.hidden=true;sec.classList.add('nw-none')",js)
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'))
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
  self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  self.assertIn('v525: search CLS',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
