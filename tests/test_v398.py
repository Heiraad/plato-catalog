import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V398(unittest.TestCase):
 def test_custom_sound_menu(self):
  app=(R/'app.js').read_text(encoding='utf-8')
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('audio-hybrid-menu',app);self.assertIn('role="listbox"',app)
  self.assertIn('aria-haspopup="listbox"',app)
  self.assertNotIn('<select id="dAudioSel"',app)
  self.assertIn('.audio-hybrid-option[aria-selected="true"]',css)
 def test_effects_always_applied(self):
  app=(R/'app.js').read_text(encoding='utf-8')
  self.assertIn("localStorage.removeItem('plato-light-anim')",app)
  self.assertIn("localStorage.removeItem('plato-semantic-badges')",app)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
