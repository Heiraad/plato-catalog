import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p): return (R/p).read_text(encoding='utf-8')
class V489Tests(unittest.TestCase):
 def test_version(self):
  self.assertIn('?v=514',read('index.html'));self.assertIn("VERSION='v514'",read('sw.js'));self.assertIn("SITE_VERSION='v514'",read('app.js'))
 def test_discount_under_price_text_with_gap(self):
  css=read('assets/styles-views.css')
  self.assertIn('.card .discount-line{margin-inline-start:28px}',css)
  self.assertIn('.new-week.is-compact .discount-line{margin-inline-start:21px}',css)
  self.assertIn('.card .price{flex-direction:column;align-items:flex-start;justify-content:center;height:52px;min-height:52px;gap:4px',css)
  self.assertIn('.new-week.is-compact .card .price{height:38px;min-height:38px;gap:3px}',css)
if __name__=='__main__':unittest.main()
