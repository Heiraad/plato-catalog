import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V552(unittest.TestCase):
 def test_resizes_content(self):
  idx=read('index.html')
  self.assertIn('interactive-widget=resizes-content',idx)
  self.assertNotIn('interactive-widget=resizes-visual',idx)
  self.assertIn("SITE_VERSION='v553'",read('app.js'))
  self.assertIn("VERSION='v553'",read('sw.js'))
 def test_identity_no_programmatic_scroll(self):
  js=read('assets/app-profile.js')
  self.assertIn('if(pbIdentityField(el))return; /* v552',js)
  self.assertIn('if(pbIdentityField(el)){cancelPbAlign();return}',js)
  self.assertIn('if(alreadyOpen&&!pbIdentityField(e.target))schedulePbAlign',js)
  self.assertIn('if(!pbIdentityField(ae))schedulePbAlign',js)
  self.assertNotIn('pbIdentityAligned',js)
  self.assertNotIn('revealFieldAfterKeyboard',js)
  self.assertNotIn('scrollTo(0,restoreY)',js)
  self.assertIn('function pbDebugKb()',js)  # debug readout kept
  self.assertIn('requestAnimationFrame(()=>syncPbBarTop())',js)  # shared-bar height refresh
 def test_scroll_margins_and_no_61_jump(self):
  css=read('assets/styles-profile.css')
  self.assertIn('scroll-margin-top:16px;scroll-margin-bottom:24px',css)
  self.assertIn('body.pb-compact.pb-keyboard:has(#pbUsername:focus,#pbBio:focus) #view-profile .pb2-editor{\n  position:relative;padding-top:61px!important}',css)
  self.assertIn('body.pb-compact.pb-keyboard:has(#pbUsername:focus,#pbBio:focus) #view-profile .pb-bar{\n  position:absolute!important;top:0!important',css)
if __name__=='__main__':unittest.main()
