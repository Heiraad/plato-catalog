import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V325(unittest.TestCase):
 def test_profile_single_opaque_bar(self):
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('function cancelPbGhostAnimations()',js)
  self.assertIn('if(tab===pbActiveTab)return',js)
  self.assertIn('syncGen!==pbTabSyncGen',js)
  self.assertIn('movePbPill(true)',js)
  self.assertNotIn("el.animate([{opacity:0},{opacity:1}],opt)",js)
  tail=css[css.index('/* v325 profile ghost'):]
  self.assertIn('background:#0e0f16!important',tail)
  self.assertIn('backdrop-filter:none!important',tail)
  self.assertIn('#pbSummary{display:grid;gap:0}',tail)
  self.assertIn('position:static!important',tail)
  self.assertNotIn('pb-history-tools',css)  # v327 removed the row entirely
 def test_catalog_toast_no_undo_fast_quick(self):
  js=(R/'app.js').read_text(encoding='utf-8')
  views=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  toggle=js[js.index('function toggleCart(it)'):js.index('/* Animated WebP',js.index('function toggleCart(it)'))]
  self.assertNotIn("t('undo')",toggle)
  self.assertIn('syncCartCount()',toggle)
  self.assertIn("if(!$('#cartDrawer').hidden||pendingCartImport)renderCart()",toggle)
  self.assertNotIn('void el.offsetWidth',js)
  self.assertIn("if(e.target.closest('.quick-add'))return",views)
  tail=css[css.index('/* v325 quick cart'):]
  self.assertIn('transition:transform .08s ease!important',tail)
  self.assertIn('box-shadow:none!important',tail)
  self.assertIn('max-width:min(94vw,440px)!important',tail)  # v582: 340px cap was provably dead, live winner
  # Undo remains inside cart drawer remove/clear paths
  self.assertIn("toast('✕ '+it[1],t('undo')",views)
  self.assertIn("toast(t('cartCleared'),t('undo')",views)
 def test_language_liquid_glass(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v325 language pill'):]
  self.assertIn('html[data-liquid-glass="on"] .topbar #langBtn',tail)
  self.assertIn('backdrop-filter:blur(var(--glass-blur-2xl,24px)) saturate(1.5)!important',tail)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
