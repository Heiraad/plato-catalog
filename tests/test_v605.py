import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1];read=lambda p:(R/p).read_text(encoding='utf-8')
class V605(unittest.TestCase):
 def test_old_version_never_network(self):
  sw=read('sw.js')
  self.assertIn("if(+requested<+VERSION.slice(1))",sw);self.assertIn("postMessage({type:'OLD_VERSION_ASSET'})",sw);self.assertIn('return Response.error();',sw)
  self.assertIn('futureVersion=true',sw);self.assertIn('!futureVersion&&expectedType',sw);self.assertIn('hit&&!futureVersion',sw)
 def test_refresh_card(self):
  v=read('assets/app-views.js');a=read('app.js')
  self.assertIn('profileVersionStale',v);self.assertIn("t('updateReady')",v);self.assertIn('location.reload()',v)
  self.assertEqual(a.count("refresh:'"),5)
 def test_version(self):self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
if __name__=='__main__':unittest.main()
