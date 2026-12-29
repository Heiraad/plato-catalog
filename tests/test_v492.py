import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V492Tests(unittest.TestCase):
 def test_version(self):
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertIn('platodex-version',read('app.js'))
 def test_fit_price_ignores_discount_line(self):
  js=read('app.js')
  # fit must measure current price only, not old+percent (v491 shrank whole price)
  self.assertIn("querySelector('.price-now,.price-status')",js)
  self.assertIn("discount-line",js.split('function fitPrice')[1].split('function fitBadges')[0])
 def test_current_price_matches_normal(self):
  css=read('assets/styles-views.css')
  self.assertIn('.card .price-now{font-size:inherit;font-weight:800;color:inherit',css)
  self.assertIn('.card .price-now img.curIcon{align-self:center',css)
  # two-line fixed heights + cart reserve preserved
  self.assertIn('height:52px;min-height:52px',css)
  self.assertIn('.new-week.is-compact .card .price{height:38px;min-height:38px',css)
  self.assertIn('.discount-line{display:inline-flex',css)
if __name__=='__main__':unittest.main()
