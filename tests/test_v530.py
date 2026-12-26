import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V530Tests(unittest.TestCase):
 def test_no_nested_interactive(self):
  v=read('assets/app-views.js')
  self.assertNotIn('data-summary-slot="${key}" role="button"',v)
  self.assertNotIn('data-summary-slot="identity" role="button"',v)
  self.assertIn('pb2-summary-go pb2-summary-change',v)  # v559 explicit Change button, still sibling not nested
  self.assertIn("$$('#pbSummary .pb2-summary-go')",v)
 def test_thtml(self):
  a=read('app.js')
  self.assertIn("const tHtml=(k,vars)=>{const o={};if(vars)for(const v in vars)o[v]=esc(vars[v]);return t(k,o)};",a)
  self.assertIn("${tHtml('bundlePartOf'",a)
  self.assertIn("${tHtml('cartImportMore'",a)
  self.assertNotIn("esc(t('bundlePartOf'",a)
 def test_version(self):
  self.assertIn("SITE_VERSION='v559'",read('app.js'))
  self.assertIn('?v=559',read('index.html'))
  self.assertIn("VERSION='v559'",read('sw.js'))
  self.assertIn('v530: audit P2-01',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
