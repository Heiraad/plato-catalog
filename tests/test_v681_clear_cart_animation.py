import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V681(unittest.TestCase):
 def test_clear_cart_animates_rows_staggered(self):
  views=(R/'assets/app-views.js').read_text();css=(R/'assets/styles-views.css').read_text()
  seg=views[views.index("$('#cartClear')"):views.index("$('#cartShare')?.addEventListener")]
  self.assertIn("classList.add('cart-clearing')",seg)
  self.assertIn("row.style.transitionDelay=Math.min(i*45,270)+'ms';row.classList.add('leaving')",seg)
  self.assertIn('if(!reduceMotion.matches)',seg)
  self.assertIn('#cartList.cart-clearing .cart-row{pointer-events:none}',css)
  self.assertIn('#cartDrawer.cart-clearing .cart-totals',css)
 def test_your_set_clear_stays_no_animation(self):
  prof=(R/'assets/app-profile.js').read_text()
  self.assertNotIn('cart-clearing',prof)
if __name__=='__main__':unittest.main()
