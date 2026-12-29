import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V514Tests(unittest.TestCase):
 def test_cart_toast_centered_in_drawer(self):
  css=read('assets/styles-views.css');tail=css[css.index('/* v514 cart Undo toast'):]
  self.assertIn('body:has(#cartDrawer:not([hidden])) #toast{left:calc(100% - min(240px,50%));max-width:min(448px,calc(100vw - 32px))!important}',tail)
  self.assertIn('body:dir(rtl):has(#cartDrawer:not([hidden])) #toast{left:min(240px,50%)}',tail)
  # stays above cart totals/footer
  self.assertIn('body:has(#cartDrawer:not([hidden])) #toast{bottom:calc(188px + env(safe-area-inset-bottom))!important}',css)
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'));self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
