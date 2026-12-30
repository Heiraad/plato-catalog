import re
import json,pathlib,unittest
import build_data
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V483Tests(unittest.TestCase):
 def test_version(self):
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertIn('platodex-version',read('app.js'))
 def test_seeded_previous_prices_from_history(self):
  d=json.loads(read('data/items.json'))
  # Dec 30 drop: the six seeded discounts ended (discounted flag
  # cleared in source), so previous prices drop with them.
  self.assertEqual(d['meta']['discounts'],{})
  self.assertFalse(any(r[5]&2 for r in d['items']))
  by={r[0]:r for r in d['items']}
  for i,(old,cur) in d['meta']['discounts'].items():
   self.assertTrue(by[i][5]&2);self.assertGreater(old,by[i][3]);self.assertEqual(cur,by[i][4])
   self.assertEqual(round((old-by[i][3])*100/old),40)
 def test_build_captures_and_preserves_discount_transition(self):
  rows=[{'id':'1','name':'A','type':'Banner','price':600,'currency':'Coins','flags':{'discounted':1},'images':['a.webp'],'info':'','audios':[]}]
  prev={'items':[['1','A',0,1000,0,0,'a.webp',0,0]],'meta':{}}
  payload,_,_=build_data.build(rows,{},None,min_items=1,allow_unknown_visual=True,previous_payload=prev)
  self.assertEqual(payload['meta']['discounts'],{'1':[1000,0]})
  payload2,_,_=build_data.build(rows,{},None,min_items=1,allow_unknown_visual=True,previous_payload=payload)
  self.assertEqual(payload2['meta']['discounts'],{'1':[1000,0]})
  rows[0]['flags']={};rows[0]['price']=1000
  payload3,_,_=build_data.build(rows,{},None,min_items=1,allow_unknown_visual=True,previous_payload=payload2)
  self.assertEqual(payload3['meta']['discounts'],{})
 def test_ui_card_and_drawer_old_price(self):
  app=read('app.js');css=read('assets/styles-views.css')
  self.assertIn("priceLabel(it,true,true,'card')",app)
  self.assertIn("priceLabel(it,false,true,'drawer')",app)
  self.assertIn('old-price',app);self.assertIn('discount-pct',app)
  self.assertIn('.old-price',css);self.assertIn('line-through',css)
  for s in ['Previous price','قیمت قبلی','Precio anterior','Prix précédent','السعر السابق']:
   self.assertIn(s,app)
if __name__=='__main__':unittest.main()
