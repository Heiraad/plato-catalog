import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p): return (R/p).read_text(encoding='utf-8')
class V514Tests(unittest.TestCase):
 def test_cart_toast_centered_in_drawer(self):
  css=read('assets/styles-views.css');tail=css[css.index('/* v514 cart Undo toast'):]
  self.assertIn('body:has(#cartDrawer:not([hidden])) #toast{left:calc(100% - min(240px,50%));max-width:min(448px,calc(100vw - 32px))!important}',tail)
  self.assertIn('body:dir(rtl):has(#cartDrawer:not([hidden])) #toast{left:min(240px,50%)}',tail)
  # stays above cart totals/footer
  self.assertIn('body:has(#cartDrawer:not([hidden])) #toast{bottom:calc(188px + env(safe-area-inset-bottom))!important}',css)
 def test_version(self):
  self.assertIn("SITE_VERSION='v517'",read('app.js'));self.assertIn('?v=517',read('index.html'));self.assertIn("VERSION='v517'",read('sw.js'))
if __name__=='__main__':unittest.main()
