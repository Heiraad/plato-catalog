import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V489Tests(unittest.TestCase):
 def test_version(self):
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertIn('platodex-version',read('app.js'))
 def test_discount_under_price_text_with_gap(self):
  css=read('assets/styles-views.css')
  self.assertIn('.card .discount-line{margin-inline-start:28px}',css)
  self.assertIn('.new-week.is-compact .discount-line{margin-inline-start:21px}',css)
  self.assertIn('.card .price{flex-direction:column;align-items:flex-start;justify-content:center;height:52px;min-height:52px;gap:4px',css)
  self.assertIn('.new-week.is-compact .card .price{height:38px;min-height:38px;gap:3px}',css)
if __name__=='__main__':unittest.main()
