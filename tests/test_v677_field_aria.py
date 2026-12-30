import pathlib, unittest
R=pathlib.Path(__file__).resolve().parent.parent
class T(unittest.TestCase):
 def test_aria(self):
  idx=(R/'index.html').read_text(); v=(R/'assets/app-views.js').read_text(); a=(R/'app.js').read_text(); pr=(R/'assets/app-profile.js').read_text()
  for i in ('pbUsernameError','pbBioError'): self.assertIn(f'id="{i}"',idx)
  self.assertIn('pbFieldError',v); self.assertIn("aria-invalid",v)
  self.assertEqual(a.count('usernameMax:'),5); self.assertEqual(a.count('bioMax:'),5)
  self.assertIn("aria-invalid')==='true'?errId",pr)
if __name__=='__main__': unittest.main()
