import re
import json,pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V481Tests(unittest.TestCase):
 def test_version(self):
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertIn('platodex-version',read('app.js'))
 def test_new_items_in_catalog(self):
  d=json.loads(read('data/items.json'));by={r[0]:r for r in d['items']}
  self.assertEqual(d['meta']['count'],12318);self.assertEqual(len(by),12318)
  self.assertEqual(by['70008'][1],'Snowflake Star');self.assertEqual(by['70008'][3],25000)
  self.assertEqual(by['9092'][1],'Fawnling');self.assertEqual(by['9092'][3],30);self.assertEqual(by['9092'][4],1)
 def test_snowflake_in_profile_star_skins(self):
  self.assertIn("['snowflake','Snowflake Star','star_skins/iap_star_snowflake2_54x54.webp','70008']",read('assets/app-views.js'))
if __name__=='__main__':unittest.main()
