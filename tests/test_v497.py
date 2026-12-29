import re
import json,pathlib,unittest
import build_data,build_seo
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
BUNDLE={'30071':'50284','30066':'50284','19534':'50300','20695':'50300','20696':'50300','19542':'50305','20704':'50305','4598':'50287','25092':'50287','25098':'50298'}
class V497Tests(unittest.TestCase):
 def test_version(self):
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertIn('platodex-version',read('app.js'))
 def test_js_placeholder_coins_only(self):
  app=read('app.js')
  self.assertIn("const isPlaceholderPrice=(price,cur)=>cur===1?price===999:price===99999||price===999999;",app)
  # 99999/999999 Pips are valid prices, matching Python _valid_prices
  for price in (99999,999999):
   item=['1','X',0,price,1,0,'u',0,0]
   self.assertFalse(build_seo.is_placeholder(item))
   self.assertEqual(build_seo.price_label(item),f'{price:,} Pips')
 def test_source_line_card_and_drawer(self):
  app=read('app.js');css=read('assets/styles-views.css');html=read('index.html')
  for key in ('sourcePrice','sourceListing','sourcePriceNote','bundlePartOf','bundleAvailability'):
   self.assertEqual(app.count(key+':'),5,key)
  self.assertIn('source-line',app);self.assertIn('price-status',app)
  self.assertIn("priceLabel(it,true,true,'card')",app)
  self.assertIn("priceLabel(it,false,true,'drawer')",app)
  self.assertIn('id="dSource"',html)
  self.assertIn('.card .source-line',css);self.assertIn('.new-week.is-compact .source-line',css)
  self.assertIn('.d-source',css)
  # raw value never enters totals/filter/stats: totals use itemPrices only
  self.assertIn('const ps=itemPrices(it);if(!ps.length)continue',app)
 def test_all_375_raw_preserved(self):
  data=json.loads(read('data/items.json'));rows=data['items']
  def ph(p,c): return p==999 if c==1 else p in (99999,999999)
  sel=[i for i in rows if all(ph(p,c) for p,c in [(i[3],i[4])]+([(i[9],1-i[4])] if len(i)>9 else []))]
  self.assertEqual(len(sel),375)
  self.assertEqual(data['meta']['coins'],10604);self.assertEqual(data['meta']['pips'],1341)
 def test_bundle_parents(self):
  data=json.loads(read('data/items.json'));rows={i[0]:i for i in data['items']}
  self.assertEqual(data['meta'].get('bundleParents'),BUNDLE)
  for child,parent in BUNDLE.items():
   with self.subTest(child=child):
    self.assertIn(parent,rows)
    self.assertEqual(data['types'][rows[parent][2]],'Bundle')
    self.assertGreater(rows[parent][3],0)  # price read from data at runtime
  app=read('app.js')
  self.assertIn('DATA.meta.bundleParents',app)
  self.assertIn('data-bundle-parent',app)
  # parent price not hardcoded in app.js
  for parent in set(BUNDLE.values()):
   self.assertNotIn(parent,app)
 def test_build_data_bundle_parents_helper(self):
  rows=[
   {'id':'19542','name':'Frost Bubble','type':'Chat','price':999,'currency':'Pips','info':'* Cold North Bundle Exclusive | x'},
   {'id':'50305','name':'Cold North Bundle*','type':'Bundle','price':145,'currency':'Pips','info':'unlocks'},
   {'id':'30071','name':'Black Cloud*','type':'Banner','price':999,'currency':'Pips','info':'* Blood Moon Rising Bundle Exclusive | x'},
   {'id':'4598','name':'Bleeding Heart*','type':'Game - Ocho','price':999,'currency':'Pips','info':'* Blood Moon Rising Bundle Exclusive | x'},
   {'id':'50284','name':'Blood Moon Rising Profile Bundle*','type':'Bundle','price':120,'currency':'Pips','info':'unlocks'},
   {'id':'50287','name':'Blood Moon Rising Game 1 Bundle*','type':'Bundle','price':120,'currency':'Pips','info':'unlocks'},
  ]
  self.assertEqual(build_data.bundle_parents(rows),{'19542':'50305','30071':'50284','4598':'50287'})
if __name__=='__main__':unittest.main()
