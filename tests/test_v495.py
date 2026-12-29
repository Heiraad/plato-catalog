import re
import json,pathlib,unittest
import build_seo
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
BUNDLE={'30071','30066','19534','19542','20695','20696','20704','4598','25092','25098'}
UNKNOWN={'63656','51000'}
class V495Tests(unittest.TestCase):
 def test_version(self):
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertIn('platodex-version',read('app.js'))
 def test_each_999_item(self):
  data=json.loads(read('data/items.json'));rows={i[0]:i for i in data['items']}
  sel={i for i,r in rows.items() if r[3]==999 and r[4]==1}
  self.assertEqual(sel,BUNDLE|UNKNOWN)
  self.assertEqual(set(data['meta'].get('price999',{})),BUNDLE)
  for i in sorted(BUNDLE):
   with self.subTest(id=i):
    self.assertEqual(rows[i][3],999)  # raw source preserved
    self.assertEqual(build_seo.price_label(rows[i],BUNDLE),'Bundle exclusive')
    self.assertTrue(build_seo.is_placeholder(rows[i]))
  for i in sorted(UNKNOWN):
   with self.subTest(id=i):
    self.assertEqual(rows[i][3],999)
    self.assertEqual(build_seo.price_label(rows[i],BUNDLE),'Price unavailable')
    self.assertTrue(build_seo.is_placeholder(rows[i]))
 def test_excluded_stats_and_valid_unchanged(self):
  data=json.loads(read('data/items.json'));rows=data['items']
  self.assertEqual(data['meta']['pips'],sum(1 for i in rows if (i[4]==1 and i[3]!=999) or (len(i)==10 and i[9]!=999)))
  self.assertEqual(data['meta']['coins'],sum(1 for i in rows if i[4]==0 and i[3] not in (99999,999999)))
  stats=build_seo.category_stats(rows)
  self.assertEqual(stats['pips'],sum(1 for i in rows for pr,cur in build_seo._valid_prices(i) if cur==1))
  self.assertNotIn(999,[pr for i in rows for pr,cur in build_seo._valid_prices(i) if cur==1 and i[0] in BUNDLE|UNKNOWN])
  for item,label in [(['1','X',0,500,0,0,'u',0,0],'500 Coins'),(['2','Y',0,30,1,0,'u',0,0],'30 Pips'),(['3','Z',0,1000,1,0,'u',0,0],'1,000 Pips')]:
   self.assertEqual(build_seo.price_label(item,BUNDLE),label);self.assertFalse(build_seo.is_placeholder(item))
 def test_app_logic(self):
  app=read('app.js')
  self.assertIn("const isPlaceholderPrice=(price,cur)=>cur===1?price===999:price===99999||price===999999;",app)
  self.assertIn("bundleExclusive:'Bundle exclusive'",app);self.assertIn("priceUnavailable:'Price unavailable'",app)
  self.assertEqual(app.count('bundleExclusive:'),5);self.assertEqual(app.count('priceUnavailable:'),5)
  self.assertIn("DATA.meta.price999",app)
if __name__=='__main__':unittest.main()
