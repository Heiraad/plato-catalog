import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p): return (R/p).read_text(encoding='utf-8')
class V492Tests(unittest.TestCase):
 def test_version(self):
  self.assertIn('?v=523',read('index.html'));self.assertIn("VERSION='v523'",read('sw.js'));self.assertIn("SITE_VERSION='v523'",read('app.js'))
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
