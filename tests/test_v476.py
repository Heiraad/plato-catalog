import re
import pathlib, subprocess, unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V476FramePromoTests(unittest.TestCase):
 def test_version(self):
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertIn('platodex-version',read('app.js'))
 def test_missing_frame_asset_never_promo(self):
  views=read('assets/app-views.js')
  start=views.index('function pbAsset'); end=views.index('const cdn=',start)
  code=views[start:end]
  script=f"""
let PB_ASSETS={{frame:{{}}}};
const byId=new Map([['200045',['200045','Feesh Frame',2,2,1,1,'frames/iap_frame_feesh_preview.webp']],
['200046',['200046','Pink Puff Frame',2,2,1,1,'frames/iap_frame_pinkpuff_preview.webp']],
['200047',['200047','Spring Eggs Frame',2,2,1,1,'frames/iap_frame_springeggs_preview.webp']]]);
{code}
for(const id of byId.keys()){{const a=pbAsset('frame',id);console.log(id,a&&a[0]);if(!a||a[0].includes('_preview')||!a[0].includes('_350x350'))process.exit(1)}}
"""
  r=subprocess.run(['node','-e',script],capture_output=True,text=True)
  self.assertEqual(r.returncode,0,r.stdout+r.stderr)
 def test_profile_assets_network_first(self):
  sw=read('sw.js')
  self.assertIn("profile-assets.json",sw)
  data=sw[sw.index('async function data'):sw.index("self.addEventListener('fetch'")]
  self.assertIn('networkFirst',data)
if __name__=='__main__':unittest.main()
