import re
import json,pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V504Tests(unittest.TestCase):
 def test_hype_denominations_merged_dual_currency(self):
  data=json.loads(read('data/items.json'));hype=[x for x in data['items'] if data['types'][x[2]]=='Hype']
  self.assertEqual(len(hype),7)
  self.assertEqual({x[1]:(x[3],x[4],x[9]) for x in hype},{
   '100 Hype':(250,0,1),'1000 Hype':(2500,0,10),'7500 Hype':(18750,0,50),
   '20000 Hype':(50000,0,100),'100000 Hype':(250000,0,400),
   '250000 Hype':(625000,0,750),'1000000 Hype':(2500000,0,2000)})
  ids={x[0] for x in data['items']}
  self.assertFalse({'888002','888004','888006','888008','888010','888012','888014','888020','888021'} & ids)
  self.assertEqual(data['meta']['count'],12313);self.assertEqual(data['meta']['dual'],7)
  self.assertEqual(data['meta']['coins'],10604);self.assertEqual(data['meta']['pips'],1341)
  details=json.loads(read('data/details.json'))
  self.assertEqual(details['888001'],'100 Hype for Coins or Pips')
 def test_pipeline_merges_source_rows(self):
  from catalog_common import merge_hype_rows
  rows=[
   {'id':'888001','type':'Hype','name':'100 Hype','price':250,'price_pips':None,'currency':'Coins','info':'100 Hype for Coins','flags':{},'images':['a.webp'],'audios':[]},
   {'id':'888002','type':'Hype','name':'100 Hype','price':1,'price_pips':None,'currency':'Pips','info':'100 Hype for Pips','flags':{},'images':['a.webp'],'audios':[]},
   {'id':'888020','type':'Hype','name':'100 Hype','price':500,'price_pips':None,'currency':'Coins','info':'100 Hype for Daily Quests','flags':{'rare':1},'images':['a.webp'],'audios':[]},
   {'id':'888021','type':'Hype','name':'100 Hype','price':500,'price_pips':None,'currency':'Coins','info':'100 Hype for Daily Quests','flags':{'rare':1},'images':['a.webp'],'audios':[]}]
  out=merge_hype_rows(rows)
  self.assertEqual(len(out),1);self.assertEqual(out[0]['price_pips'],1)
  self.assertEqual(out[0]['info'],'100 Hype for Coins or Pips')
  self.assertIn('merge_hype_rows',read('update_catalog.py'));self.assertIn('merge_hype_rows',read('build_data.py'))
 def test_version_and_count_surfaces(self):
  self.assertIn('platodex-version',read('app.js'));self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  self.assertIn('12,313',read('index.html'));self.assertNotIn('12,322',read('index.html'))
  page=read('categories/hype.html');self.assertIn('7 Plato Hype items',page);self.assertNotIn('888020',page)
if __name__=='__main__':unittest.main()
