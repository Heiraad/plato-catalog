import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V498Tests(unittest.TestCase):
 def test_source_sort(self):
  app=read('app.js');views=read('assets/app-views.js');html=read('index.html')
  self.assertRegex(html,r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  for v in ('source-desc','source-asc'):
   self.assertIn(f'value="{v}"',html);self.assertNotIn('const FULL',views)
  for k in ('sortSourceDesc','sortSourceAsc','sourceSortNote'): self.assertEqual(app.count('"'+k+'"'),5)
  for phrase in ('without currency conversion','بدون تبدیل واحد به یکدیگر','sin conversión de moneda','sans conversion de devise','دون تحويل العملة'): self.assertIn(phrase,app)
  self.assertIn("const sourceSortValue=",app)
  self.assertIn("'source-asc':sourceCmp(1)",app);self.assertIn("'source-desc':sourceCmp(-1)",app)
if __name__=='__main__':unittest.main()
