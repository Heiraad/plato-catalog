import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V540(unittest.TestCase):
 def test_your_set_experiment_rows(self):
  v=read('assets/app-profile.js')
  for x in ['pbSummaryRow','pb2-summary-main','pb2-summary-slot','pb2-summary-price','pb2-summary-actions','pb2-summary-change','pb2-summary-remove','pb2-summary-hint','pbSetEmpty',"t('change')","t('choose')","t('setEmptyHint')"]:
   self.assertIn(x,v)
  # whole-row tap + clear handlers kept
  self.assertIn("$$('#pbSummary [data-summary-slot]')",v)
  self.assertIn("$$('#pbSummary .pb2-clear-slot')",v)
  self.assertIn("$$('#pbSummary .pb2-summary-go')",v)
 def test_your_set_experiment_css(self):
  css=read('assets/styles-profile.css')
  for x in ['#pbSummary .pb2-summary-thumb{width:72px;height:54px','#pbSummary .pb2-summary-row.total{position:sticky!important;bottom:10px','grid-template-columns:60px minmax(0,1fr) auto!important']:
   self.assertIn(x,css)
 def test_i18n_all_langs(self):
  app=read('app.js')
  for lang in ['en','fa','es','fr','ar']:
   self.assertIn(f"I18N.{lang},{{change:",app)
 def test_version(self):
  self.assertIn("SITE_VERSION='v541'",read('app.js'))
  self.assertIn('?v=541',read('index.html'))
  self.assertIn("VERSION='v541'",read('sw.js'))
  self.assertIn('v540: Your set experiment',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
