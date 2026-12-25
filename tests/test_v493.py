import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p): return (R/p).read_text(encoding='utf-8')
class V493Tests(unittest.TestCase):
 def test_version(self):
  self.assertIn('?v=523',read('index.html'));self.assertIn("VERSION='v523'",read('sw.js'));self.assertIn("SITE_VERSION='v523'",read('app.js'))
 def test_desktop_old_price_only(self):
  css=read('assets/styles-views.css')
  self.assertIn('@media(min-width:861px){.card .old-price{font-size:.96em;text-decoration-thickness:1px}}',css)
  # mobile/base + percent + current + heights unchanged
  self.assertIn('.old-price{color:var(--muted,#a3a3ad);text-decoration:line-through;text-decoration-thickness:1.5px;font-weight:600;font-size:.86em',css)
  self.assertIn('.discount-pct{color:#4ade80;font-weight:800;font-size:.86em',css)
  self.assertIn('.card .price-now{font-size:inherit;font-weight:800;color:inherit',css)
  self.assertIn('height:52px;min-height:52px',css)
if __name__=='__main__':unittest.main()
