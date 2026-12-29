import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V328(unittest.TestCase):
 def test_no_toast_quick_add(self):
  js=(R/'app.js').read_text(encoding='utf-8')
  toggle=js[js.index('function toggleCart(it)'):js.index('/* Animated WebP',js.index('function toggleCart(it)'))]
  self.assertNotIn('toast(',toggle)
  self.assertIn('cart=before',toggle)  # silent rollback on save failure
 def test_in_cart_subtle(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  # v583 consolidation: v328 dark-centre values were provably dead;
  # live winner is the v343 gold in-cart disc
  tail=css[css.index('/* v343 owner revert'):]
  self.assertIn('background:rgba(201,162,39,.9)!important',tail)
  self.assertIn('border:1px solid rgba(255,232,170,.75)!important',tail)
  self.assertIn('color:#1a1305!important',tail)
 def test_cart_undo_toast_compact(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v328 cart Undo toast'):]
  self.assertIn('max-width:min(86vw,300px)!important',tail)
  self.assertIn('-webkit-line-clamp:2',tail)
  self.assertIn('font-size:12px!important',tail)
  self.assertIn('height:26px',tail)
 def test_empty_cart_footer_hidden_compact(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v328 empty cart footer'):]
  self.assertIn('.cart-actions[hidden],.cart-totals[hidden]{display:none!important}',tail)
  self.assertIn('min-height:48px!important;height:48px',tail)
  js=(R/'app.js').read_text(encoding='utf-8')
  self.assertIn("document.querySelector('.cart-actions').hidden=!!pendingCartImport||items.length===0",js)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
