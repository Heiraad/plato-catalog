import pathlib,unittest
A=pathlib.Path('app.js').read_text();P=pathlib.Path('assets/app-profile.js').read_text()
class T(unittest.TestCase):
 def test_rail_first(self):self.assertNotIn("dedupRail",A)# owner 2026-12-31: new drop first in full catalog too
 def test_reserved(self):
  for i in ('51000','12029'):self.assertIn(i,A)
  self.assertIn("?-1:",A);self.assertIn("==='Hype'?1-i/last",A)
 def test_wm_inner(self):self.assertIn("320,192",P);self.assertIn("innerMean(c,r)",P)
if __name__=='__main__':unittest.main()
