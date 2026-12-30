import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V508Tests(unittest.TestCase):
 def test_dual_price_exact_normal_size(self):
  app=read('app.js')
  self.assertIn("if(dual)return{write:()=>{el.style.fontSize=''}}",app)
 def test_hype_default_order_ascending(self):
  app=read('app.js')
  self.assertIn("==='Hype'?1-i/last",app)  # v641 transitive ascending
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'));self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
