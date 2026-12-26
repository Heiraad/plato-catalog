import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V524Tests(unittest.TestCase):
 def test_neutral_gradient_end(self):
  css=read('assets/styles-views.css');tail=css[css.index('/* v524 compact'):]
  self.assertIn('rgba(9,10,15,.84)',tail)
  self.assertNotIn('rgba(18,15,9,.84))!important',tail)
 def test_sort_label_breathing(self):
  css=read('assets/styles-views.css');tail=css[css.index('/* v524 compact'):]
  self.assertIn('padding-inline:11px 34px!important',tail)
 def test_version(self):
  self.assertIn("SITE_VERSION='v559'",read('app.js'))
  self.assertIn('?v=559',read('index.html'))
  self.assertIn("VERSION='v559'",read('sw.js'))
if __name__=='__main__':unittest.main()
