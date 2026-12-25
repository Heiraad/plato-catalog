import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p): return (R/p).read_text(encoding='utf-8')
class V521Tests(unittest.TestCase):
 def test_profile_raw_catalog_source_raw(self):
  app=read('app.js');views=read('assets/app-views.js');html=read('index.html')
  # Profile Builder only: Raw with arrow, defined once per language (5).
  self.assertEqual(app.count("sortRawDesc:'Raw ↓'"),5)
  self.assertEqual(app.count("sortRawAsc:'Raw ↑'"),5)
  self.assertIn("t('sortRawDesc')",views);self.assertIn("t('sortRawAsc')",views)
  self.assertNotIn("t('sortSourceDesc')",views);self.assertNotIn("t('sortSourceAsc')",views)
  # Catalog unchanged: Source (raw) labels and keys.
  self.assertEqual(app.count('"sortSourceDesc":"Source (raw) ↓"'),5)
  self.assertEqual(app.count('"sortSourceAsc":"Source (raw) ↑"'),5)
  self.assertIn('data-i18n="sortSourceDesc">Source (raw) ↓',html)
  self.assertIn('data-i18n="sortSourceAsc">Source (raw) ↑',html)
  # Values and note unchanged.
  self.assertIn('<option value="source-desc"',views);self.assertIn('<option value="source-asc"',views)
  self.assertIn("t('sourceSortNote')",views)
 def test_version(self):
  self.assertIn("SITE_VERSION='v527'",read('app.js'));self.assertIn('?v=527',read('index.html'));self.assertIn("VERSION='v527'",read('sw.js'))
if __name__=='__main__':unittest.main()
