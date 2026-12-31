import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V500Tests(unittest.TestCase):
 def test_source_sort_note_wording(self):
  app=read('app.js');html=read('index.html')
  self.assertRegex(html,r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertIn('platodex-version',app)
  self.assertIn('"sourceSortNote":"Sort by prices listed on Platopedia, including items not for sale. Coin and Pip amounts are compared by their listed numbers, without currency conversion. Price and currency filters only include valid prices. Not-for-sale items come first in descending order (last in ascending), ahead of sellable items such as Hype, and ranked ones are ordered by newest season first, then Elite, Gold, Silver and Bronze."',app)
  self.assertEqual(app.count('"sourceSortNote"'),5)
  for phrase in ('حتی برای آیتم‌های غیرقابل فروش','بدون تبدیل واحد به یکدیگر','فیلترهای قیمت و نوع ارز فقط قیمت‌های معتبر را در نظر میگیرند',
                 'incluidos los artículos no disponibles para la venta','sin conversión de moneda','filtros de precio y moneda solo incluyen precios válidos',
                 'y compris les articles non vendus','sans conversion de devise',"filtres de prix et de devise n'incluent que les prix valides",
                 'بما في ذلك العناصر غير المعروضة للبيع','دون تحويل العملة','فلاتر السعر والعملة الأسعار الصالحة فقط'):
   self.assertIn(phrase,app)
if __name__=='__main__':unittest.main()
