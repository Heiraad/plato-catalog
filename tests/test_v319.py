import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V319(unittest.TestCase):
 def test_cart_geometry(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('.cart-row{display:grid;grid-template-columns:minmax(0,1fr) 44px',css)
  self.assertIn('.cart-open{display:grid;grid-template-columns:64px minmax(0,1fr)',css)
  self.assertIn('.cart-totals{position:static!important;background:transparent!important',css)
  self.assertIn('.cart-actions{position:static!important;background:transparent!important',css)
 def test_toast_undo_clickable(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'));app=(R/'app.js').read_text(encoding='utf-8')
  self.assertIn('#toast .toast-action{flex:none;pointer-events:auto!important',css)
  self.assertIn("closest('.toast-action'))return",app)
  self.assertIn('hideToast();actionFn()',app)
  self.assertIn('border-radius:18px!important',css)
 def test_version(self):
  self.assertIn('?v=551',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v551'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
