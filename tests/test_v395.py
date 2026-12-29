import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V395(unittest.TestCase):
 def test_hybrid_audio_finalized(self):
  app=(R/'app.js').read_text(encoding='utf-8')
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('audio-hybrid-head',app)
  self.assertIn("t('soundPreview')",app)
  self.assertNotIn('audio-mode-toggle',app+css)
  self.assertNotIn("t('previous')",app)
  self.assertIn('#dAudio.audio-hybrid-mode',css)
  self.assertIn('.audio-player-hybrid{min-height:44px',css)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
