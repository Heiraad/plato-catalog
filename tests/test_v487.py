import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V488Tests(unittest.TestCase):
 def test_version(self):
  self.assertIn('?v=548',read('index.html'));self.assertIn("VERSION='v548'",read('sw.js'));self.assertIn("SITE_VERSION='v548'",read('app.js'))
 def test_drawer_price_baseline(self):
  css=read('assets/styles-views.css');app=read('app.js')
  self.assertIn('class="dmeta-type"',app);self.assertIn('class="dmeta-price"',app);self.assertIn('class="dmeta-id"',app)
  self.assertIn('.dmeta{display:flex;align-items:baseline;',css)
  self.assertIn('.dmeta .price-now,.dmeta .discount-line{display:inline-flex;align-items:baseline;',css)
  self.assertIn('.dmeta .discount-line{font-size:.86em}',css)
  self.assertIn('.dmeta img.curIcon{width:18px!important;height:18px!important;',css)
if __name__=='__main__':unittest.main()
