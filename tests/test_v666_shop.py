import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class Shop666(unittest.TestCase):
 def test_corrupt_cart(self):
  s=(R/'assets/shop/index.html').read_text()
  self.assertIn('const storedCart=store.get',s)
  self.assertIn("!Array.isArray(storedCart)?storedCart:{}",s)
  self.assertIn("typeof q==='number'||typeof q==='string'",s)
 def test_stock_and_usdt(self):
  s=(R/'assets/shop/index.html').read_text()
  self.assertIn('/^(0|false)$/i.test(x.stock.trim())',s)
  self.assertIn("if(!Number.isFinite(n)||n<=0)return'—'",s)
  self.assertIn("return'<0.0001'",s)
 def test_pack_lang(self):
  s=(R/'assets/shop/index.html').read_text()
  self.assertIn("if(selPack){$('packName').textContent=packTitle(selPack)",s)
if __name__=='__main__':unittest.main()
