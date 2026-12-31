import pathlib, unittest
R = pathlib.Path(__file__).resolve().parent.parent
class V691Tests(unittest.TestCase):
    def test_owner_wording_exact_and_short_equivalents(self):
        app = (R / 'app.js').read_text(encoding='utf-8')
        self.assertIn('"sourceSortNote":"Sort by Platopedia prices, including off-sale items. Coin/Pip values are compared without conversion. Filters use valid prices only. Off-sale ranked items: newest season first, then Elite → Gold → Silver → Bronze."', app)
        self.assertEqual(app.count('"sourceSortNote"'), 5)
        for phrase in (
            'مرتب‌سازی بر اساس قیمت‌های پلاتوپدیا، با آیتم‌های فروشی‌نیست. مقدار سکه/پیپ بدون تبدیل مقایسه میشود. فیلترها فقط قیمت معتبر را در نظر میگیرند. رنک‌های فروشی‌نیست: آخرین سیزن اول، بعد الیت، گلد، سیلور و برنز.',
            'Ordena por precios de Platopedia, incluidos artículos no vendibles. Los valores de Coins/Pips se comparan sin conversión. Los filtros usan solo precios válidos. Ranked no vendibles: temporada más reciente primero, luego Elite → Gold → Silver → Bronze.',
            'Tri par prix Platopedia, articles non vendus inclus. Les valeurs Coins/Pips sont comparées sans conversion. Les filtres utilisent uniquement les prix valides. Ranked non vendus : saison la plus récente d’abord, puis Elite → Gold → Silver → Bronze.',
            'الترتيب حسب أسعار Platopedia، بما في ذلك العناصر غير المعروضة للبيع. تُقارن قيم Coins/Pips دون تحويل. تستخدم الفلاتر الأسعار الصالحة فقط. رتب غير المعروضة: أحدث موسم أولًا، ثم Elite → Gold → Silver → Bronze.',
        ):
            self.assertIn(phrase, app)
        self.assertNotIn('Sort by prices listed on Platopedia, including items not for sale.', app)
if __name__ == '__main__':
    unittest.main()
