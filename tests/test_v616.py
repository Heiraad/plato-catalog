import pathlib,re,unittest
R=pathlib.Path(__file__).resolve().parents[1];read=lambda p:(R/p).read_text(encoding='utf-8')
class V616(unittest.TestCase):
 def test_avatar(self):
  v=read('assets/app-profile.js');self.assertIn('avatarFileKind',v);self.assertIn('e.applying',v);self.assertGreaterEqual(v.count('pbAvatarReq++'),4)
  self.assertEqual(read('app.js').count('avatarInvalid:'),5)
 def test_version(self):self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertRegex(read('index.html'),r'content="v\d+"')
if __name__=='__main__':unittest.main()
