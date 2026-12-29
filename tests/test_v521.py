import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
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
  self.assertIn('platodex-version',read('app.js'));self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
