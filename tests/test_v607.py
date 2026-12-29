import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1];read=lambda p:(R/p).read_text(encoding='utf-8')
class V607(unittest.TestCase):
 def test_byte_warm_not_execute(self):
  v=read('assets/app-views.js');sw=read('sw.js')
  self.assertNotIn('loadProfile().then(ok=>{if(ok)loadPbAssets()})',v)
  self.assertIn("tab.addEventListener('pointerdown',intent",v);self.assertIn("tab.addEventListener('focus',intent)",v)
  self.assertIn('async function warmExact',sw);self.assertIn('for(const u of PROFILE)await warmExact',sw)
  self.assertIn("PROFILE_DATA=['data/profile-assets.json','data/id-colors.json']",sw)
 def test_version(self):self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
if __name__=='__main__':unittest.main()
