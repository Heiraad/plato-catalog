import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V501Tests(unittest.TestCase):
 def test_profile_source_line_and_sort(self):
  app=read('app.js');views=read('assets/app-views.js');html=read('index.html');css=read('assets/styles-views.css')
  self.assertRegex(html,r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertIn('platodex-version',app)
  # PB cards reuse catalog card price rendering (status + Source raw line)
  self.assertIn("priceLabel(it,true,false,'card')",views)
  # PB sort options use short Raw labels (v523); note reuses catalog key
  self.assertIn('<option value="source-desc"',views);self.assertIn('<option value="source-asc"',views)
  self.assertIn("t('sortRawDesc')",views);self.assertIn("t('sortRawAsc')",views)
  self.assertIn("t('sourceSortNote')",views)
  for k in ('sortSourceDesc','sortSourceAsc','sourceSortNote'): self.assertEqual(app.count('"'+k+'"'),5)
  self.assertNotIn('sourceSortNote:',views)
  # exact catalog raw behaviour, no conversion
  self.assertIn("sourceSortValue(x[1],'')",views)
  self.assertIn("'source-asc':sourceCmp(1)",views);self.assertIn("'source-desc':sourceCmp(-1)",views)
  self.assertIn('.pb2-item .source-line',css)
if __name__=='__main__':unittest.main()
