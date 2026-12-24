import json,pathlib,unittest
from PIL import Image
R=pathlib.Path(__file__).resolve().parent.parent
def read(p): return (R/p).read_text(encoding='utf-8')
class V503Tests(unittest.TestCase):
 def test_hype_tier_icons(self):
  app=read('app.js');seo=read('build_seo.py')
  self.assertIn("SITE_VERSION='v503'",app);self.assertIn('?v=503',read('index.html'));self.assertIn("VERSION='v503'",read('sw.js'))
  self.assertIn("HYPE_ICON_AMOUNTS=new Set([100,1000,7500,20000,100000,250000,1000000])",app)
  self.assertIn("assets/hype/hype-${amount}.webp",app)
  self.assertIn("const thumbUrl=(it,w=360)=>hypeIcon(it)||",app)  # local retina asset, no weserv downscale/proxy
  self.assertIn("HYPE_ICON_AMOUNTS = {100, 1000, 7500, 20000, 100000, 250000, 1000000}",seo)
  data=json.loads(read('data/items.json'));hype=[x for x in data['items'] if data['types'][x[2]]=='Hype']
  self.assertEqual(len(hype),16)
  self.assertEqual({int(x[1].split()[0]) for x in hype},{100,1000,7500,20000,100000,250000,1000000})
  for amount in [100,1000,7500,20000,100000,250000,1000000]:
   im=Image.open(R/f'assets/hype/hype-{amount}.webp')
   self.assertEqual(im.size,(512,512));self.assertEqual(im.mode,'RGBA')
   bbox=im.getchannel('A').getbbox();self.assertIsNotNone(bbox)
   self.assertTrue(420<=bbox[3]-bbox[1]<=435,bbox)  # normalized height, centered
   self.assertLessEqual(abs((bbox[1]+bbox[3])/2-256),3)
   self.assertEqual(im.getpixel((0,0))[3],0)
  page=read('categories/hype.html')
  for amount in [100,1000,7500,20000,100000,250000,1000000]:
   self.assertIn(f'../assets/hype/hype-{amount}.webp',page)
  self.assertNotIn('iap_badge_hype',page)
if __name__=='__main__':unittest.main()
