import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class Shop(unittest.TestCase):
 def test_freshness(self):
  s=(R/'assets/shop/index.html').read_text();sw=(R/'sw.js').read_text()
  self.assertIn("configPacks=sortPacks(packs); /* v662",s)
  self.assertNotIn("if(packs.length)configPacks",s)
  self.assertIn("v>0||k.includes('markup')",s)
  self.assertIn("fetchWithTimeout('https://raw.githubusercontent.com/iran-market",s)
  self.assertIn("gen!==ratesGen",s)
  self.assertIn("loadShopConfig().then(()=>loadPublicRates())",s)
  self.assertIn("e.request.cache==='no-store'",sw)
if __name__=='__main__':unittest.main()
