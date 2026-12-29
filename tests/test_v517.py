import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V517Tests(unittest.TestCase):
 def test_rtl_old_price_aligns_current_number(self):
  css=read('assets/styles-views.css')
  # Classic: 21 icon + 3 margin + 4 gap = 28; compact: 14+3+4=21.
  # Logical margin mirrors in RTL, putting old-price right edge exactly
  # under current-number right edge; percent remains beside old price.
  self.assertIn('.card .discount-line{margin-inline-start:28px}',css)
  self.assertIn('.new-week.is-compact .discount-line{margin-inline-start:21px}',css)
  self.assertNotIn('body:dir(rtl) .card .discount-line{margin-inline-start:',css)
  self.assertIn('.discount-line{display:inline-flex;align-items:center;gap:5px',css)
  self.assertIn('height:52px;min-height:52px',css)
  self.assertIn('height:38px;min-height:38px',css)
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'));self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
