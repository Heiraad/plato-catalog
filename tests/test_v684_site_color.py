import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V684(unittest.TestCase):
 def test_site_color_replaced_bio_own(self):
  for rel in ('styles.css','assets/styles-profile.css','assets/styles-views.css','404.html','build_seo.py'):
   self.assertNotIn('#f2f0e6',(R/rel).read_text().lower(),rel)
  for p in (R/'categories').glob('*.html'):
   self.assertNotIn('#f2f0e6',p.read_text().lower(),p.name)
  self.assertIn(":'#EAE8EF'; /* owner: default bio text exact #EAE8EF */",(R/'assets/app-profile.js').read_text())
  self.assertIn("==='#f2f0e6')profile.color=PB_DEFAULT_COLOR",(R/'app.js').read_text()) # legacy saved-colour migration kept
if __name__=='__main__':unittest.main()
