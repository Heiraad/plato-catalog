import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V524Tests(unittest.TestCase):
 def test_neutral_gradient_end(self):
  css=read('assets/styles-views.css');tail=css[css.index('/* v524 compact'):]
  self.assertIn('rgba(9,10,15,.84)',tail)
  self.assertNotIn('rgba(18,15,9,.84))!important',tail)
 def test_sort_label_breathing(self):
  css=read('assets/styles-views.css');tail=css[css.index('/* v524 compact'):]
  self.assertIn('padding-inline:11px 34px!important',tail)
 def test_version(self):
  self.assertIn("SITE_VERSION='v530'",read('app.js'))
  self.assertIn('?v=530',read('index.html'))
  self.assertIn("VERSION='v530'",read('sw.js'))
if __name__=='__main__':unittest.main()
