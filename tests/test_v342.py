import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V342(unittest.TestCase):
 def test_no_profile_slot_toast_cart_kept(self):
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertNotIn("toast('✓ '",js)
  self.assertNotIn("toast(it?'✕ '",js)
  self.assertIn("toast('✕ '+it[1],t('undo')",js)
 def test_swatch_no_gold_ring(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v342'):]
  self.assertIn('.pb2-color.active .pb2-color-dot{',tail)
  self.assertIn('box-shadow:none!important',tail)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
