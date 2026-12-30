import pathlib, unittest
R=pathlib.Path(__file__).resolve().parent.parent
class T(unittest.TestCase):
 def test_audio(self):
  a=(R/'app.js').read_text()
  for k in ('audioStart','audioShoot','audioBackground','audioDrop','audioMatchWin','audioHit','audioPocket','audioRoll','audioSwing'):
   self.assertEqual(a.count(k+':'),5,k)
  self.assertIn('AUDIO_STEMS',a); self.assertIn('fmtAudioLabel(raw)',a)
  pr=(R/'assets/app-profile.js').read_text()
  self.assertIn("name==='Default White'?t('defaultWhite')",pr)
  self.assertNotIn("'Gold Star'",pr)
if __name__=='__main__': unittest.main()
