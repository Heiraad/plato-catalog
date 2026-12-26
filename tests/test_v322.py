import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V322(unittest.TestCase):
 def test_cart_geometry(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('.cart-panel .cart-list{align-content:start!important;gap:12px!important}',css)
  self.assertIn('.cart-row .cart-remove{position:absolute!important;inset-inline-end:10px!important;top:50%!important;transform:translateY(-50%)!important',css)
  self.assertIn('body:has(#cartDrawer:not([hidden])) #toast{bottom:calc(188px + env(safe-area-inset-bottom))!important}',css)
 def test_version(self):
  self.assertIn('?v=545',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v545'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
