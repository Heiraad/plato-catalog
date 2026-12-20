import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V395(unittest.TestCase):
 def test_hybrid_audio_experiment(self):
  app=(R/'app.js').read_text(encoding='utf-8')
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8')
  self.assertIn("localStorage.getItem('plato-audio-exp')!=='off'",app)
  self.assertIn('audio-exp-head',app);self.assertIn('audio-mode-toggle',app)
  self.assertIn("t('soundPreview')",app);self.assertIn("t('previous')",app)
  self.assertIn('#dAudio.audio-exp-mode',css)
  self.assertIn('.audio-player-exp{min-height:44px',css)
 def test_version(self):
  self.assertIn('?v=395',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v395'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
