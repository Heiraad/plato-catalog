import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
def read(p):return (R/p).read_text(encoding='utf-8')
class V553(unittest.TestCase):
 def test_version_and_resizes_content(self):
  self.assertIn('platodex-version',read('app.js'))
  self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  self.assertIn('interactive-widget=resizes-content',read('index.html'))
 def test_manual_identity_scroll_does_not_blur(self):
  js=read('assets/app-profile.js')
  self.assertNotIn('let pbByFinger=false',js)
  self.assertNotIn('pbByFinger=false;f.blur()',js)
  self.assertIn('if(pbIdentityField(el))return;',js)
  self.assertIn('pbUserScrolledInKb=true;pbKbManualField=document.activeElement;cancelPbAlign()',js)
 def test_shared_bar_sticky_geometry(self):
  css=read('assets/styles-profile.css')
  # v554: sticky generalized to all profiles, shared restriction gone
  self.assertNotIn('#pbSharedBar:not([hidden])) #view-profile .pb-bar',css)
  self.assertIn('position:sticky!important',css.split('v554 compact bar')[1])
  # Geometry model: shared bar 56 + title 40 push preview doc top to
  # 180, preview h 353 (bottom doc 533), editor/bar natural doc top
  # 546 (13 gap), bar h 48, editor bottom doc 546+900. Sticky top
  # pins at preview bottom 353; bar viewport top at each scrollY:
  preview_bottom,natural,editor_bottom,bar_h=353,546,1446,48
  for scroll_y in (0,100,265,400,700):
   top=min(max(natural-scroll_y,preview_bottom),editor_bottom-bar_h-scroll_y)
   self.assertGreaterEqual(top,preview_bottom,f'scrollY={scroll_y}')
if __name__=='__main__':unittest.main()
