import pathlib, unittest, json
R=pathlib.Path(__file__).resolve().parent.parent
class T(unittest.TestCase):
 def test_shop_safety(self):
  stale=(R/'shop/index.html').read_text(); shop=(R/'assets/shop/index.html').read_text()
  self.assertIn("q.delete('catalog')",stale); self.assertNotIn('innerHTML',stale)
  self.assertRegex(shop,r"const CATALOG\s*=\s*'https://heiraad.github.io/plato-catalog/data/items.json'")
  self.assertNotIn("Q.get('catalog')",shop)
  self.assertIn('Number.isFinite(v) && v > 0',shop)
  self.assertIn('i[3]===99999||i[3]===999999',shop); self.assertIn('i[3]===999',shop)
  d=json.loads((R/'data/items.json').read_text())
  sent=[i for i in d['items'] if (i[4] and i[3]==999) or (not i[4] and i[3] in (99999,999999))]
  self.assertGreater(len(sent),300)  # excluded by filter above
if __name__=='__main__':unittest.main()
