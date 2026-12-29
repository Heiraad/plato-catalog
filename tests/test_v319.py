import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V319(unittest.TestCase):
 def test_cart_geometry(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  # v586 consolidation: display:grid was provably dead (live winner display:block!important)
  self.assertIn('.cart-row{grid-template-columns:minmax(0,1fr) 44px',css)
  self.assertIn('.cart-open{display:grid;grid-template-columns:64px minmax(0,1fr)',css)
  self.assertIn('.cart-totals{position:static!important;background:transparent!important',css)
  self.assertIn('.cart-actions{position:static!important;background:transparent!important',css)
 def test_toast_undo_clickable(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'));app=(R/'app.js').read_text(encoding='utf-8')
  # v582 consolidation: flex:none was provably dead (live winner flex:0 0 auto)
  self.assertIn('#toast .toast-action{pointer-events:auto!important',css)
  self.assertIn('#toast .toast-action{flex:0 0 auto;max-width:100%}',css)
  self.assertIn("closest('.toast-action'))return",app)
  self.assertIn('hideToast();actionFn()',app)
  self.assertIn('#toast{padding:7px 13px!important;border-radius:999px!important',css)  # v582: live toast radius winner
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
