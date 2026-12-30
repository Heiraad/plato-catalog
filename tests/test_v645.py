import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class T(unittest.TestCase):
 def test_stage4(self):
  app=(R/'app.js').read_text(); sw=(R/'sw.js').read_text()
  self.assertIn('v645 rail = See-all order',app)
  self.assertNotIn("'manifest.webmanifest','assets/fonts/inter-latin.woff2']",sw)
  self.assertIn("en:['assets/fonts/inter-latin.woff2']",sw)
  for f in ['assets/styles-views.css','assets/styles-profile.css']:
   self.assertIn('v645 saver blur kill complete',(R/f).read_text())
if __name__=='__main__':unittest.main()
