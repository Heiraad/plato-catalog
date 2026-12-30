import json,pathlib,re,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V628(unittest.TestCase):
 def test_every_star_skin_catalog_item_integrated(self):
  data=json.loads((R/'data/items.json').read_text())
  cats=data['meta'].get('categories') or data.get('categories')
  # find Star Skins category index from meta structure generically
  items=data['items']
  views=(R/'assets/app-views.js').read_text()
  skins=re.findall(r"\['([^']*)','([^']*)','([^']*)','(\d*)'\]",views[views.index('const STAR_SKINS='):views.index('];',views.index('const STAR_SKINS='))])
  skin_ids={s[3] for s in skins if s[3]}
  # category id for star skins: items with preview under star_skins/
  star_idx=data['types'].index('Star Skins')
  star_items=[it for it in items if it[2]==star_idx]
  self.assertTrue(star_items)
  for it in star_items:
   self.assertIn(it[0],skin_ids,it)
  self.assertIn(('2027','2027 Star','star_skins/iap_star_2027_54x54.webp','70009'),skins)
 def test_tryon_failure_visible(self):
  views=(R/'assets/app-views.js').read_text()
  seg=views[views.index("$('#dTry')"):views.index("$('#downloadProfile')")]
  self.assertIn("if(!applied)toast(t('tryFailed'))",seg)
  app=(R/'app.js').read_text()
  self.assertEqual(app.count('tryFailed:'),5)
if __name__=='__main__':unittest.main()
