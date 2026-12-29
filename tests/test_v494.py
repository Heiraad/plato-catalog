import re
import json,pathlib,unittest
import build_seo
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V494Tests(unittest.TestCase):
 def test_version(self):
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertIn('platodex-version',read('app.js'))
 def test_999_pips_placeholder_superseded_by_v498(self):
  frost=['19542','Frost Bubble',3,999,1,0,'bubbles/iap_bubble_frost_preview.webp',1,0]
  self.assertEqual(build_seo.price_label(frost,{'19542'}),'Bundle exclusive')
  self.assertTrue(build_seo.is_placeholder(frost))
  self.assertIn('const isPlaceholderPrice=(price,cur)=>cur===1?price===999:price===99999||price===999999;',read('app.js'))
 def test_coin_sentinels_stay_not_for_sale(self):
  for price in (99999,999999):
   item=['1','X',0,price,0,0,'u',0,0]
   self.assertEqual(build_seo.price_label(item),'Not for sale')
   self.assertTrue(build_seo.is_placeholder(item))
 def test_meta_counts_999_pips(self):
  data=json.loads(read('data/items.json'));rows=data['items']
  self.assertEqual(data['meta']['pips'],sum(1 for i in rows if (i[4]==1 and i[3]!=999) or (len(i)==10 and i[9]!=999)))
  self.assertEqual(data['meta']['coins'],sum(1 for i in rows if i[4]==0 and i[3] not in (99999,999999)))
  self.assertEqual(sum(1 for i in rows if i[3]==999 and i[4]==1),12)
if __name__=='__main__':unittest.main()
