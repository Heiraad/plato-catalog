import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V396(unittest.TestCase):
 def test_audio_previous_removed(self):
  app=(R/'app.js').read_text(encoding='utf-8')
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn("localStorage.removeItem('plato-audio-exp')",app)
  self.assertNotIn('audioExp',app)
  self.assertNotIn('audio-exp-',app+css)
  self.assertNotIn('audio-prev-head',app+css)
 def test_bar_hide_picker_tabs_only(self):
  views=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn("!['banner','frame','bubble','badge','set'].includes(pbActiveTab)",views)
  self.assertIn('Identity bar always visible; Your set hides like picker tabs',views)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
