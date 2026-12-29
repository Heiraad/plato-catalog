import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V333(unittest.TestCase):
 def test_cart_undo_restore_animation(self):
  js=(R/'app.js').read_text(encoding='utf-8')
  views=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('function animateCartTotals(from,to,fromCount,toCount)',js)
  self.assertIn('cart-row-restoring',js)
  self.assertIn("renderCart({ids:[it[0]],from,fromCount})",views)
  self.assertIn('renderCart({ids:before,from:{c:0,p:0},fromCount:0})',views)
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v333 cart Undo'):]
  self.assertIn('@keyframes cartRowRestore',tail)
  self.assertIn('translateY(16px) scale(.985)',tail)
 def test_toast_single_element_enter_exit(self):
  js=(R/'app.js').read_text(encoding='utf-8')
  fn=js[js.index('let toastTimer'):js.index("document.addEventListener('pointerdown'",js.index('let toastTimer'))]
  self.assertIn('toastAnim.cancel()',fn)
  self.assertIn("el.classList.add('toast-leaving')",fn)
  self.assertIn('wasShown?',fn)
  self.assertNotIn("classList.add('toast-instant')",fn)
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v333 cart Undo'):]
  # v582 consolidation: v333 block was provably dead; live v571 rule wins
  self.assertIn('#toast.toast-leaving{transition:none!important;pointer-events:none!important}',tail)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
