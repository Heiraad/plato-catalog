import re
import json,pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V503Tests(unittest.TestCase):
 def test_hype_tier_icons(self):
  app=read('app.js');seo=read('build_seo.py')
  self.assertIn('platodex-version',app);self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  self.assertIn("HYPE_ICON_AMOUNTS=new Set([100,1000,7500,20000,100000,250000,1000000])",app)
  self.assertIn("assets/hype/hype-${amount}.webp",app)
  self.assertIn("const thumbUrl=(it,w=360)=>hypeIcon(it)||",app)  # local retina asset, no weserv downscale/proxy
  self.assertIn("HYPE_ICON_AMOUNTS = {100, 1000, 7500, 20000, 100000, 250000, 1000000}",seo)
  data=json.loads(read('data/items.json'));hype=[x for x in data['items'] if data['types'][x[2]]=='Hype']
  self.assertEqual(len(hype),7)
  self.assertEqual({int(x[1].split()[0]) for x in hype},{100,1000,7500,20000,100000,250000,1000000})
  for amount in [100,1000,7500,20000,100000,250000,1000000]:
   blob=(R/f'assets/hype/hype-{amount}.webp').read_bytes()
   self.assertEqual(blob[:4],b'RIFF');self.assertEqual(blob[8:16],b'WEBPVP8X')
   self.assertTrue(blob[20]&0x10)  # alpha flag
   self.assertEqual(int.from_bytes(blob[24:27],'little')+1,1024)
   self.assertEqual(int.from_bytes(blob[27:30],'little')+1,1024)
   self.assertGreater(len(blob),20000)
  page=read('categories/hype.html')
  for amount in [100,1000,7500,20000,100000,250000,1000000]:
   self.assertIn(f'../assets/hype/hype-{amount}.webp',page)
  self.assertNotIn('iap_badge_hype',page)
if __name__=='__main__':unittest.main()
