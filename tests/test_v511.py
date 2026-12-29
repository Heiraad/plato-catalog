import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V511Tests(unittest.TestCase):
 def test_desktop_toast_material_size(self):
  css=read('assets/styles-views.css')
  self.assertIn("@media(min-width:861px){\n #toast{bottom:calc(24px + env(safe-area-inset-bottom))!important;font-size:14px!important;line-height:1.35!important;min-height:48px;padding:12px 18px!important}",css)
  self.assertIn("#toast.has-action{min-width:min(344px,calc(100vw - 48px));max-width:min(480px,calc(100vw - 48px))!important;padding:8px 8px 8px 18px!important;justify-content:space-between}",css)
  self.assertIn('body:dir(rtl) #toast.has-action{padding:8px 18px 8px 8px!important}',css)
  self.assertIn("#toast .toast-action{min-height:32px!important;height:32px;padding:6px 14px!important;font-size:13px!important}",css)
 def test_placement_kept_content_centre(self):
  css=read('assets/styles-views.css')
  self.assertIn('body[data-view="catalog"]:not(.desktop-filters-hidden) #toast{left:calc(50% + 145px)}',css)
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'));self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
