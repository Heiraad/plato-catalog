import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p): return (R/p).read_text(encoding='utf-8')
class V498Tests(unittest.TestCase):
 def test_source_sort(self):
  app=read('app.js');views=read('assets/app-views.js');html=read('index.html')
  self.assertIn('?v=533',html);self.assertIn("VERSION='v533'",read('sw.js'))
  for v in ('source-desc','source-asc'):
   self.assertIn(f'value="{v}"',html);self.assertNotIn('const FULL',views)
  for k in ('sortSourceDesc','sortSourceAsc','sourceSortNote'): self.assertEqual(app.count('"'+k+'"'),5)
  for phrase in ('without currency conversion','بدون تبدیل واحد به یکدیگر','sin conversión de moneda','sans conversion de devise','دون تحويل العملة'): self.assertIn(phrase,app)
  self.assertIn("const sourceSortValue=",app)
  self.assertIn("'source-asc':priceCmp(1)",app);self.assertIn("'source-desc':priceCmp(-1)",app)
if __name__=='__main__':unittest.main()
