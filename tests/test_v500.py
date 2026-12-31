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
  self.assertIn('"sourceSortNote":"Sort by Platopedia prices, including off-sale items. Coin/Pip values are compared without conversion. Filters use valid prices only. Off-sale ranked items: newest season first, then Elite → Gold → Silver → Bronze."',app)
  self.assertEqual(app.count('"sourceSortNote"'),5)
  for phrase in ('مرتب‌سازی بر اساس قیمت‌های پلاتوپدیا، با آیتم‌های فروشی‌نیست','مقدار سکه/پیپ بدون تبدیل مقایسه میشود','فیلترها فقط قیمت معتبر را در نظر میگیرند',
                 'Ordena por precios de Platopedia, incluidos artículos no vendibles','se comparan sin conversión','Los filtros usan solo precios válidos',
                 'Tri par prix Platopedia, articles non vendus inclus','sont comparées sans conversion','Les filtres utilisent uniquement les prix valides',
                 'الترتيب حسب أسعار Platopedia، بما في ذلك العناصر غير المعروضة للبيع','تُقارن قيم Coins/Pips دون تحويل','تستخدم الفلاتر الأسعار الصالحة فقط'):
   self.assertIn(phrase,app)
if __name__=='__main__':unittest.main()
