import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V627(unittest.TestCase):
 def test_clear_set_instant_cart_animation_kept(self):
  # Owner 2026-12-30: Your set Clear has no animation, instant;
  # cart Undo restore animation stays.
  views=(R/'assets/app-views.js').read_text()
  seg=views[views.index("$('#clearProfile')"):views.index('let pbSaveDeb')]
  self.assertLess(seg.index('pbPushHistory()'),seg.index('renderProfile()'))
  self.assertNotIn('await new Promise',seg)
  self.assertNotIn('reduceMotion',seg)
  css=(R/'assets/styles-views.css').read_text()
  self.assertIn('@keyframes cartRowRestore',css)
  self.assertIn('cartRowRestoreGlow',css)
  self.assertIn('renderCart({ids:[it[0]]',views)
if __name__=='__main__':unittest.main()
