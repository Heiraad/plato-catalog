import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V542(unittest.TestCase):
 def test_retry_inside_error_card(self):
  idx,css=read('index.html'),read('styles.css')
  card=idx[idx.index('id="loadError"'):idx.index('id="view-catalog"')]
  self.assertIn('class="load-error-row"',card)
  self.assertIn('id="loadRetry"',card)
  self.assertLess(card.index('id="loadErrorText"'),card.index('id="loadRetry"'))
  self.assertIn('.load-error{margin:18px auto 0;max-width:430px;display:grid;gap:12px',css)
  self.assertIn('.load-retry{justify-self:end;margin:0;min-width:112px;height:44px',css)
 def test_no_duplicate_toast_over_error_card(self):
  views=read('assets/app-views.js')
  self.assertIn("if($('#loadError')?.hidden!==false)toast(t('loadFailed'))",views)
 def test_install_banner_smaller_balanced(self):
  css=read('assets/styles-views.css')
  self.assertIn('width:min(92vw,404px)',css)
  self.assertIn('grid-template-columns:42px minmax(0,1fr) auto 44px;align-items:center;gap:10px;padding:16px 12px 10px',css)
  self.assertIn('.install-prompt-icon{width:42px;height:42px',css)
  self.assertNotIn('[dir="rtl"] .install-prompt{padding:',css)
 def test_version(self):
  self.assertIn("SITE_VERSION='v542'",read('app.js'))
  self.assertIn('?v=542',read('index.html'))
  self.assertIn("VERSION='v542'",read('sw.js'))
  self.assertIn('v542:',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
