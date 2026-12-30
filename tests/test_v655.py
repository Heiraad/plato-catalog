import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class T(unittest.TestCase):
 def test_video(self):
  s=(R/'assets/app-profile.js').read_text()
  self.assertIn('visibilitychange',s);self.assertIn('rec.onerror',s)
  self.assertIn('const degraded=',s);self.assertNotIn("weservStatic(badgeAsset",s)
  self.assertIn('const delta=Math.round(',s)
if __name__=='__main__':unittest.main()
