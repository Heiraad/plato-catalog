import pathlib,unittest
ROOT=pathlib.Path(__file__).resolve().parent.parent
class V313(unittest.TestCase):
 def read(self,p):
  s=(ROOT/p).read_text(encoding='utf-8')
  return (ROOT/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (ROOT/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
 def test_shared_cart_thumbnail(self):
  js=self.read('app.js')
  self.assertIn('cart-thumb cart-import-thumb',js)
  self.assertIn('loading="lazy"',js[js.index('importList.innerHTML'):js.index('importList.innerHTML')+500])
  self.assertIn('watchAnim(importList);sweepLoadedImgs(importList)',js)
  self.assertIn("closest('.cart-import-thumb')",js)
 def test_thumb_geometry(self):
  css=self.read('assets/styles-views.css')
  self.assertIn('.cart-import-row .cart-import-thumb{width:52px;height:42px',css)
if __name__=='__main__':unittest.main()
