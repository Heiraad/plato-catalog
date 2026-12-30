import pathlib,unittest
class T(unittest.TestCase):
 def test_stage5(self):
  self.assertIn("profile-assets.json',2500",pathlib.Path('assets/app-profile.js').read_text())
  self.assertIn("!DATA||state.view!=='catalog'",pathlib.Path('assets/app-views.js').read_text())
  self.assertTrue(pathlib.Path('assets/styles-profile.css').read_text().rstrip().endswith('backdrop-filter:none}'))
if __name__=='__main__':unittest.main()
