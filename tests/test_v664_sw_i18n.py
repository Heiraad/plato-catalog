import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class T(unittest.TestCase):
 def test_stage4(self):
  sw=(R/'sw.js').read_text();a=(R/'app.js').read_text()
  self.assertIn('async function bodyOk',sw);self.assertGreaterEqual(sw.count('bodyOk('),8)
  self.assertIn('shown as still images',a);self.assertNotIn('could not be included',a)
  self.assertIn("document.title='PlatoDex — '",a)
if __name__=='__main__':unittest.main()
