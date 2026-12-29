import pathlib,re,unittest
R=pathlib.Path(__file__).resolve().parents[1];read=lambda p:(R/p).read_text(encoding='utf-8')
class V611(unittest.TestCase):
 def test_absent_id_stale(self):
  v=read('assets/app-views.js');self.assertIn('DATA.meta.details===DATA.meta.count',v);self.assertIn('detailShardCache.delete(shard); /* stale shard',v)
 def test_version(self):self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertRegex(read('index.html'),r'content="v\d+"')
if __name__=='__main__':unittest.main()
