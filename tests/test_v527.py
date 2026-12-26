import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V527Tests(unittest.TestCase):
 def test_early_js_discovery(self):
  html=read('index.html')
  head,body=html.split('</head>',1)
  # F2: both defer scripts discovered in head, in original order,
  # after the render-blocking stylesheets; defer keeps execution
  # after parsing, before DOMContentLoaded
  self.assertIn('<script defer fetchpriority="low" src="app.js?v=556"></script>',head)
  self.assertIn('<script defer fetchpriority="low" src="assets/app-views.js?v=556"></script>',head)
  self.assertLess(head.index('styles-views.css?v=556'),head.index('app.js?v=556'))
  self.assertLess(head.index('app.js?v=556'),head.index('app-views.js?v=556'))
  self.assertNotIn('app.js?v=',body)
  self.assertNotIn('app-views.js?v=',body)
  # render-blocking CSS explicitly high priority; analytics stays last
  self.assertIn('<link rel="stylesheet" fetchpriority="high" href="styles.css?v=556">',head)
  self.assertIn('<link rel="stylesheet" fetchpriority="high" href="assets/styles-views.css?v=556">',head)
  self.assertIn('cloudflareinsights.com/beacon.min.js',body)
  # F1 deferred on evidence: views CSS/JS stay eager (catalog-critical
  # topbar/card rules + init/bind/filters live there), so no async CSS,
  # no lazy script, no tab-switch FOUC
  self.assertNotIn('media="print"',html)
  self.assertNotIn('onload=',html)
 def test_sw_offline_contract_unchanged(self):
  sw=read('sw.js')
  # required precache still carries views CSS/JS: a catalog-only first
  # visit still gets profile/events offline
  self.assertIn("'assets/styles-views.css?v='+VERSION.slice(1)",sw)
  self.assertIn("'assets/app-views.js?v='+VERSION.slice(1)",sw)
  self.assertIn("'app.js?v='+VERSION.slice(1)",sw)
 def test_version(self):
  self.assertIn("SITE_VERSION='v556'",read('app.js'))
  self.assertIn('?v=556',read('index.html'))
  self.assertIn("VERSION='v556'",read('sw.js'))
  self.assertIn('v527: early JS discovery',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
