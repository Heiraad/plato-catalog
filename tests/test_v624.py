import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V624(unittest.TestCase):
 def test_cart_undo_restore_animation_visible(self):
  css=(R/'assets/styles-views.css').read_text()
  self.assertIn('@keyframes cartRowRestore{0%{opacity:0;transform:translateY(46px) scale(.92)}',css)
  self.assertIn('cartRowRestoreGlow',css)
  self.assertIn('.cart-row-restoring{animation:none!important}',css)  # reduced motion
  views=(R/'assets/app-views.js').read_text()
  self.assertIn('renderCart({ids:[it[0]]',views)
  self.assertIn('renderCart({ids:before',views)
 def test_your_set_clear_instant_no_animation(self):
  # v627 owner: Clear set has no animation at all, clears instantly.
  css=(R/'assets/styles-profile.css').read_text()
  self.assertNotIn('@keyframes pbSetClearOut',css)
  self.assertNotIn('@keyframes pbSetClearIn',css)
  self.assertNotIn('pb-clearing',css)
  self.assertNotIn('pb-cleared-in',css)
  views=(R/'assets/app-views.js').read_text()
  seg=views[views.index("$('#clearProfile')"):views.index('let pbSaveDeb')]
  self.assertIn("btn.dataset.busy",seg)
  self.assertIn('pbPushHistory()',seg)
  self.assertIn('renderProfile()',seg)
  self.assertNotIn('pb-clearing',seg)
  self.assertNotIn('pb-cleared-in',seg)
  self.assertNotIn('animationDelay',seg)
  self.assertNotIn('setTimeout',seg)
if __name__=='__main__':unittest.main()
