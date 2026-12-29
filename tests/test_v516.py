import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V516Tests(unittest.TestCase):
 def test_rtl_discount_row_aligned(self):
  css=read('assets/styles-views.css')
  # v520 supersedes the v516 6px shift: no RTL margin override, so the
  # struck old price aligns with the current number column (28/21).
  self.assertNotIn('body:dir(rtl) .card .discount-line{margin-inline-start:22px}',css)
  self.assertNotIn('body:dir(rtl) .new-week.is-compact .discount-line{margin-inline-start:15px}',css)
  self.assertIn('.card .discount-line{margin-inline-start:28px}',css)
  self.assertIn('.new-week.is-compact .discount-line{margin-inline-start:21px}',css)
 def test_rtl_old_price_readability(self):
  css=read('assets/styles-views.css')
  self.assertIn('body:dir(rtl) .card .old-price{font-size:.94em;color:#c9c9d1;text-decoration-thickness:1px}',css)
  self.assertIn('@media(min-width:861px){body:dir(rtl) .card .old-price{font-size:1.02em;text-decoration-thickness:.8px}}',css)
  # LTR old price + percent + current + fixed heights unchanged
  self.assertIn('.old-price{color:var(--muted,#a3a3ad);text-decoration:line-through;text-decoration-thickness:1.5px;font-weight:600;font-size:.86em',css)
  self.assertIn('@media(min-width:861px){.card .old-price{font-size:.96em;text-decoration-thickness:1px}}',css)
  self.assertIn('.discount-pct{color:#4ade80;font-weight:800;font-size:.86em',css)
  self.assertIn('height:52px;min-height:52px',css)
  self.assertIn('height:38px;min-height:38px',css)
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'));self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
