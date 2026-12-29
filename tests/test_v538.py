import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V538(unittest.TestCase):
 def test_lazy_profile_split(self):
  views,prof=read('assets/app-views.js'),read('assets/app-profile.js')
  self.assertRegex(views,r'assets/app\-profile\.js\?h=[0-9a-f]{16}') # v544 loader form
  self.assertRegex(views,r'assets/styles\-profile\.css\?h=[0-9a-f]{16}')
  self.assertIn('function loadProfile()',views)
  self.assertNotIn('function renderPbBubble()',views)
  self.assertIn('function renderPbBubble()',prof)
  self.assertIn('function openProfile()',prof)
  idx=read('index.html')
  self.assertNotIn('src="assets/app-profile.js',idx)
  self.assertNotIn('href="assets/styles-profile.css',idx)
  sw=read('sw.js')
  self.assertIn("assetUrl('assets/app-profile.js')",sw)
  self.assertIn("assetUrl('assets/styles-profile.css')",sw)
  self.assertIn('app-profile',sw.split('const OPTIONAL')[0].split('const REQUIRED')[1]) # v544: required+fresh, never optional-preserved
 def test_bio_default_color_exact(self):
  self.assertIn('background:#26262c;color:#EAE8EF',read('styles.css'))
  self.assertIn(":'#EAE8EF'; /* owner: default bio text exact #EAE8EF */",read('assets/app-profile.js'))
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'))
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
  self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  self.assertIn('v538: lazy profile split',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
