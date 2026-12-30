import pathlib,unittest
class T(unittest.TestCase):
 def test_stage5(self):
  self.assertIn("profile-assets.json',4000",pathlib.Path('assets/app-profile.js').read_text())
  self.assertIn("!DATA||state.view!=='catalog'",pathlib.Path('assets/app-views.js').read_text())
  self.assertIn('v645 saver blur kill complete',pathlib.Path('assets/styles-profile.css').read_text())
if __name__=='__main__':unittest.main()
