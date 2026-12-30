import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class T(unittest.TestCase):
 def test_stage2(self):
  self.assertIn("const detailsFirst=networkFirst&&e.request.cache!=='no-store';", (R/'sw.js').read_text())
  p=(R/'assets/app-profile.js').read_text()
  self.assertIn('thumbUrl(it,180)',p); self.assertIn('share[k]*1024*1024',p)
  self.assertIn('warmTries<12',(R/'assets/app-views.js').read_text())
if __name__=='__main__':unittest.main()
