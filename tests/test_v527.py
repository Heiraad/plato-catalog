import re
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
  self.assertRegex(head,r'<script\ defer\ fetchpriority="low"\ src="app\.js\?v=\d+&h=[0-9a-f]{16}(?:&v=\d+)?"></script>')
  self.assertRegex(head,r'<script\ defer\ fetchpriority="low"\ src="assets/app\-views\.js\?v=\d+&h=[0-9a-f]{16}"></script>')
  self.assertLess(head.index('styles-views.css?v='),head.index('app.js?v='))
  self.assertLess(head.index('app.js?v='),head.index('app-views.js?v='))
  self.assertNotIn('app.js?v=',body)
  self.assertNotIn('app-views.js?v=',body)
  # render-blocking CSS explicitly high priority; analytics stays last
  self.assertRegex(head,r'<link\ rel="stylesheet"\ fetchpriority="high"\ href="styles\.css\?v=\d+&h=[0-9a-f]{16}">')
  self.assertRegex(head,r'<link\ rel="stylesheet"\ fetchpriority="high"\ href="assets/styles\-views\.css\?v=\d+&h=[0-9a-f]{16}">')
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
  self.assertIn("assetUrl('assets/styles-views.css')",sw)
  self.assertIn("assetUrl('assets/app-views.js')",sw)
  self.assertIn("assetUrl('app.js')",sw)
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'))
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
  self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  self.assertIn('v527: early JS discovery',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
