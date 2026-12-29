import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V519Tests(unittest.TestCase):
 def test_sort_menu_adaptive_direction_no_clip(self):
  js=read('assets/app-views.js');css=read('assets/styles-views.css')
  # Direction chosen by available space on both sides, menu capped
  # to that space and scrollable instead of clipping off-screen.
  self.assertIn('const spaceBelow=vh-r.bottom-14,spaceAbove=r.top-14',js)
  self.assertIn('const openUp=spaceBelow<Math.min(mh,132)&&spaceAbove>spaceBelow+40',js)
  self.assertIn("menu.style.maxHeight=",js)
  self.assertIn("menu.classList.toggle('open-up',openUp)",js)
  self.assertIn('.sort-menu{overflow-y:auto',css)
  self.assertIn('.sort-menu.open-up{transform-origin:bottom center',css)
 def test_lang_menu_portal_adaptive_no_clip(self):
  js=read('assets/app-views.js');css=read('assets/styles-views.css')
  # Menu lived inside topbar (backdrop-filter containing block +
  # stacking context): in Profile it clipped to first item. Portal
  # to body and anchor to button with adaptive up/down + clamp.
  self.assertIn('document.body.appendChild(menu)',js)
  self.assertIn('const placeLangMenu=',js)
  self.assertIn("menu.classList.toggle('open-up'",js)
  self.assertIn('.lang-menu{overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;-webkit-overflow-scrolling:touch;position:fixed;top:64px;inset-inline-end:14px;z-index:200',css)
  self.assertIn('.lang-menu{overflow-y:auto',css)
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'));self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
