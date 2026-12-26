import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V541(unittest.TestCase):
 def test_load_recovery(self):
  views,sw=read('assets/app-views.js'),read('sw.js')
  self.assertIn("o.cache='reload'",views)
  self.assertIn('initFailedOnce',views)
  self.assertIn("e.request.cache==='reload'",sw)
  self.assertIn("'assets/app-profile.js','assets/styles-profile.css'",sw)
 def test_lazy_profile_timeout_marker(self):
  views,prof=read('assets/app-views.js'),read('assets/app-profile.js')
  self.assertIn('setTimeout(()=>fin(false),15000)',views)
  self.assertIn('window.__pbLoaded',views)
  self.assertIn('window.__pbLoaded=true',prof)
  self.assertIn('css.remove();s.remove()',views)
 def test_buttons_and_error_card(self):
  idx,css,prof=read('index.html'),read('styles.css'),read('assets/styles-profile.css')
  self.assertIn('pb2-actions-minor',idx)
  self.assertIn('id="loadErrorText"',idx)
  self.assertIn('load-error-icon',idx)
  self.assertIn('.load-error{margin:18px auto 0;max-width:430px',css)
  self.assertIn('#downloadProfile{grid-column:auto}',prof)
  self.assertIn('.pb2-actions .pb2-icon-btn{width:48px',prof)
 def test_typing_sticky_and_footer(self):
  prof=read('assets/styles-profile.css')
  self.assertIn('body.pb-keyboard:not(.pb-compact) #view-profile .pb2-preview-wrap{position:sticky!important',prof)
  self.assertIn('#pb-panel-set{padding-bottom:84px}',prof)
 def test_version(self):
  self.assertIn("SITE_VERSION='v541'",read('app.js'))
  self.assertIn('?v=541',read('index.html'))
  self.assertIn("VERSION='v541'",read('sw.js'))
  self.assertIn('v541:',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
