import pathlib, unittest
R=pathlib.Path(__file__).resolve().parent.parent
class T(unittest.TestCase):
 def test_warm(self):
  v=(R/'assets/app-views.js').read_text(); sw=(R/'sw.js').read_text()
  self.assertNotIn('requestIdleCallback(warm,{timeout:4000})',v)
  self.assertIn('document.hidden',v)
  self.assertIn('let warmRun=null',sw); self.assertIn('if(warmRun){e.waitUntil(warmRun);return}',sw)
  self.assertIn('AbortController',sw); self.assertIn('saverNow())break',sw)
if __name__=='__main__': unittest.main()
