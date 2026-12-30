import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class T(unittest.TestCase):
 def test_refinements(self):
  self.assertIn('COLLATOR.compare(a[1],b[1])',(R/'app.js').read_text())
  sw=(R/'sw.js').read_text();self.assertIn("es:['assets/fonts/inter-latin.woff2'",sw)
  self.assertIn('avatar download watermarked too',(R/'assets/app-profile.js').read_text())
if __name__=='__main__':unittest.main()
