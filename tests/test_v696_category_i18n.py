import hashlib, base64, json, pathlib, re, sys, unittest
R = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(R))
import build_seo

class V696Tests(unittest.TestCase):
    def page(self):
        return build_seo.render_category(
            'Banner',
            [['1', 'Alpha', 0, 500, 0, 5, 'a.webp', 8, 1],
             ['2', 'Beta', 0, 999, 1, 4, 'b.webp', 7, 0],
             ['3', 'Gamma', 0, 1000, 0, 0, 'c.webp', 7, 0, 4]],
            ['Banner', 'Frame'], 'https://cdn.example/', 3,
            bundle_ids={'2'})

    def test_seo_surfaces_stay_english(self):
        page = self.page()
        self.assertIn('<title>Banner items (3) | PlatoDex</title>', page)
        self.assertIn('content="Browse all 3 Plato Banner items', page)
        self.assertIn('<h1>Plato Banner items', page)
        self.assertIn('property="og:title" content="Banner items (3) | PlatoDex"', page)

    def test_template_strings_all_five_languages(self):
        page = self.page()
        for frag in ('باز کردن در کاتالوگ', 'Abrir en el catálogo',
                     'Ouvrir dans le catalogue', 'فتح في الكتالوج',
                     'همه دسته‌ها', 'Todas las categorías',
                     'Toutes les catégories', 'كل الفئات'):
            self.assertIn(frag, page)
        for key in ('data-cat="lede"', 'data-cat="cta"', 'data-cat="top"',
                    'data-cat="footer"', 'data-cat="allCategories"',
                    'data-cat-aria="breadcrumb"',
                    'data-cat-aria="allCategories"'):
            self.assertIn(key, page)
        # stored app language wins, browser language is the fallback
        self.assertIn("localStorage.getItem('plato-lang')", page)
        self.assertIn('navigator.languages', page)

    def test_price_and_tag_hooks(self):
        page = self.page()
        self.assertIn('data-price="500:0"', page)
        self.assertIn('data-price="1000:0,4:1"', page)
        self.assertIn('data-price-status="bundleExclusive"', page)
        self.assertIn('data-cat="tagNew"', page)
        self.assertIn('data-cat="tagAnimated"', page)
        self.assertIn('data-cat="tagRare"', page)

    def test_csp_hash_matches_inline_script(self):
        page = self.page()
        script = page.split('<script>')[1].split('</script>')[0]
        digest = 'sha256-' + base64.b64encode(
            hashlib.sha256(script.encode()).digest()).decode()
        self.assertIn(digest, page)

    def test_all_committed_pages_carry_the_table(self):
        pages = sorted((R / 'categories').glob('*.html'))
        self.assertEqual(len(pages), 33)
        for p in pages:
            text = p.read_text(encoding='utf-8')
            self.assertIn('data-cat="lede"', text, p.name)
            self.assertIn('فتح في الكتالوج', text, p.name)
            self.assertRegex(text, r'<title>.+ items \([\d,]+\) \| PlatoDex</title>')

    def test_i18n_key_parity(self):
        keys = set(build_seo.CAT_I18N['en'])
        for lang in build_seo.CAT_LANGS:
            self.assertEqual(set(build_seo.CAT_I18N[lang]), keys, lang)

if __name__ == '__main__':
    unittest.main()
