import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V539(unittest.TestCase):
 def test_bio_default_color_exact(self):
  self.assertIn('background:#26262c;color:#EAE8EF',read('styles.css'))
  self.assertIn(":'#EAE8EF'; /* owner: default bio text exact #EAE8EF */",read('assets/app-profile.js'))
  self.assertNotIn('#F2EFE6',read('styles.css')+read('assets/app-profile.js'))
 def test_bubble_art_color_preserved(self):
  self.assertIn("bubbleAsset?(bubbleAsset[2]||'#ffffff'):'#EAE8EF'",read('assets/app-profile.js'))
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'))
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
  self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  self.assertIn('v539: default bio text #EAE8EF',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
