import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p): return (R/p).read_text(encoding='utf-8')
class V501Tests(unittest.TestCase):
 def test_profile_source_line_and_sort(self):
  app=read('app.js');views=read('assets/app-views.js');html=read('index.html');css=read('assets/styles-views.css')
  self.assertIn('?v=507',html);self.assertIn("VERSION='v507'",read('sw.js'));self.assertIn("SITE_VERSION='v507'",app)
  # PB cards reuse catalog card price rendering (status + Source raw line)
  self.assertIn("priceLabel(it,true,false,'card')",views)
  # PB sort options reuse catalog i18n keys, no duplicate definitions
  self.assertIn('<option value="source-desc"',views);self.assertIn('<option value="source-asc"',views)
  self.assertIn("t('sortSourceDesc')",views);self.assertIn("t('sortSourceAsc')",views)
  self.assertIn("t('sourceSortNote')",views)
  for k in ('sortSourceDesc','sortSourceAsc','sourceSortNote'): self.assertEqual(app.count('"'+k+'"'),5)
  self.assertNotIn('sourceSortNote:',views)
  # exact catalog raw behaviour, no conversion
  self.assertIn("sourceSortValue(x[1],'')",views)
  self.assertIn("'source-asc':priceCmp(1)",views);self.assertIn("'source-desc':priceCmp(-1)",views)
  self.assertIn('.pb2-item .source-line',css)
if __name__=='__main__':unittest.main()
