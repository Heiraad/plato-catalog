import pathlib,re,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class Avatar670(unittest.TestCase):
 def test_still_toast_key_parity(self):
  s=(R/'app.js').read_text()
  self.assertEqual(len(re.findall(r'avatarStillDownloaded:',s)),5)
  self.assertIn("e.animated?'avatarStillDownloaded':'avatarDownloaded'",(R/'assets/app-profile.js').read_text())
if __name__=='__main__':unittest.main()
