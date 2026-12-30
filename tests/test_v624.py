import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V624(unittest.TestCase):
 def test_cart_undo_restore_animation_visible(self):
  css=(R/'assets/styles-views.css').read_text()
  self.assertIn('@keyframes cartRowRestore{0%{opacity:0;transform:translateY(26px) scale(.94)}',css)
  self.assertIn('cartRowRestoreGlow',css)
  self.assertIn('.cart-row-restoring{animation:none!important}',css)  # reduced motion
  views=(R/'assets/app-views.js').read_text()
  self.assertIn('renderCart({ids:[it[0]]',views)
  self.assertIn('renderCart({ids:before',views)
 def test_your_set_clear_animation(self):
  css=(R/'assets/styles-profile.css').read_text()
  self.assertIn('@keyframes pbSetClearOut',css)
  self.assertIn('@keyframes pbSetClearIn',css)
  self.assertIn('#pbSummary.pb-clearing-active{pointer-events:none}',css)
  self.assertIn('animation:none',css.split('pbSetClearIn')[-1])  # reduced motion block
  views=(R/'assets/app-views.js').read_text()
  seg=views[views.index("$('#clearProfile')"):views.index('let pbSaveDeb')]
  self.assertIn("btn.dataset.busy",seg)
  self.assertIn("reduceMotion.matches",seg)
  self.assertIn("classList.add('pb-clearing')",seg)
  self.assertIn("classList.add('pb-cleared-in')",seg)
  self.assertLess(seg.index('pbPushHistory()'),seg.index("classList.add('pb-clearing')"))
if __name__=='__main__':unittest.main()
