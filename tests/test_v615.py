import pathlib,re,unittest
R=pathlib.Path(__file__).resolve().parents[1];read=lambda p:(R/p).read_text(encoding='utf-8')
class V615(unittest.TestCase):
 def test_swatch_hint(self):
  self.assertIn('#pbColorPop .pb2-color:focus-visible',read('assets/styles-profile.css'))
  self.assertIn('aria-describedby="avatarEditorHint"',read('index.html'));self.assertEqual(read('app.js').count('+/−'),4)
 def test_version(self):self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertRegex(read('index.html'),r'content="v\d+"')
if __name__=='__main__':unittest.main()
