import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p): return (R/p).read_text(encoding='utf-8')
class V500Tests(unittest.TestCase):
 def test_source_sort_note_wording(self):
  app=read('app.js');html=read('index.html')
  self.assertIn('?v=514',html);self.assertIn("VERSION='v514'",read('sw.js'));self.assertIn("SITE_VERSION='v514'",app)
  self.assertIn('"sourceSortNote":"Sort by prices listed on Platopedia, including items not for sale. Coin and Pip amounts are compared by their listed numbers, without currency conversion. Price and currency filters only include valid prices."',app)
  self.assertEqual(app.count('"sourceSortNote"'),5)
  for phrase in ('حتی برای آیتم‌های غیرقابل فروش','بدون تبدیل واحد به یکدیگر','فیلترهای قیمت و نوع ارز فقط قیمت‌های معتبر را در نظر میگیرند',
                 'incluidos los artículos no disponibles para la venta','sin conversión de moneda','filtros de precio y moneda solo incluyen precios válidos',
                 'y compris les articles non vendus','sans conversion de devise',"filtres de prix et de devise n'incluent que les prix valides",
                 'بما في ذلك العناصر غير المعروضة للبيع','دون تحويل العملة','فلاتر السعر والعملة الأسعار الصالحة فقط'):
   self.assertIn(phrase,app)
if __name__=='__main__':unittest.main()
