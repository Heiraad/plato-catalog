import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V327(unittest.TestCase):
 def test_undo_redo_only_your_set(self):
  html=(R/'index.html').read_text(encoding='utf-8')
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  for gone in ('pbUndoPicker','pbRedoPicker','pbUndoIdentity','pb-history-tools'):
   self.assertNotIn(gone,html);self.assertNotIn(gone,js);self.assertNotIn(gone,css)
  self.assertIn('id="pbUndo"',html);self.assertIn('id="pbRedo"',html)
  self.assertIn("$('#pbUndo')?.addEventListener('click',pbUndo)",js)
  tail=css[css.index('/* v327: no permanent Undo'):]
  self.assertIn('.pb2-identity-tools{grid-template-columns:1fr!important}',tail)
 def test_lang_edge_translucent_single_backdrop(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v327 language pill edge'):]
  # v581 consolidation: the v327 single-selector block was provably dead
  # (redeclared by the grouped v334 rule); assert the live winners instead.
  self.assertIn('border:1px solid rgba(255,255,255,.22)!important',tail)
  self.assertIn('inset 0 1px 0 rgba(255,255,255,.30)',tail)
  self.assertEqual(tail.count('backdrop-filter:blur(var(--glass-blur-lg,18px))'),0)  # dead pair removed; v451 guard keeps lang pill backdrop none, topbar owns the blur
 def test_quick_add_clicked_and_badge_only(self):
  js=(R/'app.js').read_text(encoding='utf-8')
  toggle=js[js.index('function toggleCart(it)'):js.index('/* Animated WebP',js.index('function toggleCart(it)'))]
  self.assertIn('syncQuickAdd(it[0])',toggle)
  self.assertIn("if(!$('#drawer').hidden)syncCartBtn()",toggle)
  self.assertNotIn('offsetWidth',toggle)
  count=js[js.index('function syncCartCount()'):js.index('function renderCart(')]
  self.assertNotIn('offsetWidth',count)
  self.assertIn("classList.add('bump')",count)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
