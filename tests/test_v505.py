import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V505Tests(unittest.TestCase):
 def test_dual_card_price_stacks_before_cart(self):
  app=read('app.js');css=read('assets/styles-views.css')
  self.assertIn("context==='card'&&ps.length>1?' dual'",app)
  self.assertIn('<span class="price-alt">',app)
  self.assertIn('.card .price-now.dual{flex-direction:column;align-items:flex-start',css)
  self.assertIn('.card .price-now.dual .price-or{display:none}',css)
  self.assertIn("const dual=!!el.querySelector('.price-now.dual')",app)
  self.assertIn('const icons=dual?1:',app)
  self.assertNotIn('+(dual?14:0)',app)  # v508: no slash to reserve
  self.assertIn("if(dual)return{write:()=>{el.style.fontSize=''}}",app)  # v508 exact normal size
  self.assertIn('height:52px;min-height:52px',css)
  self.assertIn('.new-week.is-compact .card .price{height:38px;min-height:38px',css)
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'));self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
