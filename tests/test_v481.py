import json,pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p): return (R/p).read_text(encoding='utf-8')
class V481Tests(unittest.TestCase):
 def test_version(self):
  self.assertIn('?v=490',read('index.html'));self.assertIn("VERSION='v490'",read('sw.js'));self.assertIn("SITE_VERSION='v490'",read('app.js'))
 def test_new_items_in_catalog(self):
  d=json.loads(read('data/items.json'));by={r[0]:r for r in d['items']}
  self.assertEqual(d['meta']['count'],12322);self.assertEqual(len(by),12322)
  self.assertEqual(by['70008'][1],'Snowflake Star');self.assertEqual(by['70008'][3],10000)
  self.assertEqual(by['9092'][1],'Fawnling');self.assertEqual(by['9092'][3],30);self.assertEqual(by['9092'][4],1)
 def test_snowflake_in_profile_star_skins(self):
  self.assertIn("['snowflake','Snowflake Star','star_skins/iap_star_snowflake2_54x54.webp','70008']",read('assets/app-views.js'))
if __name__=='__main__':unittest.main()
