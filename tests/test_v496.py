import json,pathlib,re,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p): return (R/p).read_text(encoding='utf-8')
class V496Tests(unittest.TestCase):
 def test_no_stale_flash(self):
  app=read('app.js');idx=read('index.html');data=json.loads(read('data/items.json'))
  self.assertNotIn('fmt(12320)',app)
  self.assertIn(f'data-count="{data["meta"]["count"]}"',idx)
  self.assertIn("dataset.count",app)
  self.assertIn('?v=532',idx);self.assertIn("VERSION='v532'",read('sw.js'));self.assertIn("SITE_VERSION='v532'",app)
 def test_count_sync_covers_data_count(self):
  self.assertIn('data-count',read('build_seo.py'))
if __name__=='__main__':unittest.main()
