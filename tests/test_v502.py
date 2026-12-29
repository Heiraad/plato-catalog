import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V502Tests(unittest.TestCase):
 def test_catalog_tab_no_first_paint_flash(self):
  html=read('index.html');css=read('assets/styles-views.css');views=read('assets/app-views.js');app=read('app.js')
  self.assertRegex(html,r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertIn('platodex-version',app)
  # Before deferred JS creates sliding pill, active tab itself paints white/dark.
  self.assertIn('body:not(.top-pill-ready) .topbar .tab.active',css)
  self.assertIn('background:#F3F5F9!important',css)
  # JS marks ready only after pill clip is set in same frame.
  self.assertIn("document.body.classList.add('top-pill-ready')",views)
  self.assertLess(views.index('ov.style.clipPath=clip(target)'),views.index("document.body.classList.add('top-pill-ready')"))
if __name__=='__main__':unittest.main()
