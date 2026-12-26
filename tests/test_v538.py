import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V538(unittest.TestCase):
 def test_lazy_profile_split(self):
  views,prof=read('assets/app-views.js'),read('assets/app-profile.js')
  self.assertIn("assets/app-profile.js?v=556",views) # v544 loader form
  self.assertIn("assets/styles-profile.css?v=556",views)
  self.assertIn('function loadProfile()',views)
  self.assertNotIn('function renderPbBubble()',views)
  self.assertIn('function renderPbBubble()',prof)
  self.assertIn('function openProfile()',prof)
  idx=read('index.html')
  self.assertNotIn('src="assets/app-profile.js',idx)
  self.assertNotIn('href="assets/styles-profile.css',idx)
  sw=read('sw.js')
  self.assertIn("'assets/app-profile.js?v='+VERSION.slice(1)",sw)
  self.assertIn("'assets/styles-profile.css?v='+VERSION.slice(1)",sw)
  self.assertIn('app-profile',sw.split('const OPTIONAL')[0].split('const REQUIRED')[1]) # v544: required+fresh, never optional-preserved
 def test_bio_default_color_exact(self):
  self.assertIn('background:#26262c;color:#EAE8EF',read('styles.css'))
  self.assertIn(":'#EAE8EF'; /* owner: default bio text exact #EAE8EF */",read('assets/app-profile.js'))
 def test_version(self):
  self.assertIn("SITE_VERSION='v556'",read('app.js'))
  self.assertIn('?v=556',read('index.html'))
  self.assertIn("VERSION='v556'",read('sw.js'))
  self.assertIn('v538: lazy profile split',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
