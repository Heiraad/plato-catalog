import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V320(unittest.TestCase):
 def test_compact_audio(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('.audio-play{width:34px;height:34px;min-width:34px;min-height:34px',css)
  self.assertIn('.audio-player{min-height:46px;gap:10px;padding:5px 10px 5px 6px;box-shadow:none',css)
  self.assertIn('.audio-seek{flex:1 1 auto;min-width:0;height:6px;padding:0;margin:0}',css)
  self.assertIn('.audio-time{min-width:34px',css);self.assertIn('.audio-seek{min-height:24px}',css)
 def test_toast_and_cart(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'));app=(R/'app.js').read_text(encoding='utf-8')
  self.assertIn('#toast.has-action{pointer-events:auto!important}',css)
  self.assertIn('#toast .toast-action::after',css)
  self.assertIn("classList.toggle('has-action'",app)
  self.assertIn('items.length===0',app)
  self.assertIn('.cart-thumb.type-star-skins img',css)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
