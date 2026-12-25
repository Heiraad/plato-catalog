import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p): return (R/p).read_text(encoding='utf-8')
class V502Tests(unittest.TestCase):
 def test_catalog_tab_no_first_paint_flash(self):
  html=read('index.html');css=read('assets/styles-views.css');views=read('assets/app-views.js');app=read('app.js')
  self.assertIn('?v=529',html);self.assertIn("VERSION='v529'",read('sw.js'));self.assertIn("SITE_VERSION='v529'",app)
  # Before deferred JS creates sliding pill, active tab itself paints white/dark.
  self.assertIn('body:not(.top-pill-ready) .topbar .tab.active',css)
  self.assertIn('background:#F3F5F9!important',css)
  # JS marks ready only after pill clip is set in same frame.
  self.assertIn("document.body.classList.add('top-pill-ready')",views)
  self.assertLess(views.index('ov.style.clipPath=clip(target)'),views.index("document.body.classList.add('top-pill-ready')"))
if __name__=='__main__':unittest.main()
