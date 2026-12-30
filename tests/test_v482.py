import re
import json,pathlib,struct,unittest
import build_data,update_catalog
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V482Tests(unittest.TestCase):
 def test_version(self):
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertIn('platodex-version',read('app.js'))
 def test_fawnling_animated_catalog_and_drawer(self):
  d=json.loads(read('data/items.json'));by={r[0]:r for r in d['items']}
  self.assertEqual(by['9092'][8],1)  # catalog thumb weserv &n=-1 + Animated badge/filter
  self.assertNotEqual(by['9092'][7],12)  # hue enriched, not unknown
  self.assertEqual(d['meta']['animated'],938)
  self.assertEqual(d['meta']['visual_unknown'],0)
  v=json.loads(read('data/visual.json'));self.assertEqual(v['items']['9092'][1],1)
  # drawer: full original (animated bytes), static only saver/reduced-motion
  self.assertIn("const dSrc=saverStatic?weservStatic(imgUrl(it)):imgUrl(it)",read('app.js'))
 def test_animated_bytes_detection(self):
  webp=b'RIFF'+struct.pack('<I',20)+b'WEBPVP8X'+struct.pack('<I',10)+bytes([0x02])+b'\0'*9
  self.assertTrue(update_catalog.is_animated_image(webp))
  still=b'RIFF'+struct.pack('<I',20)+b'WEBPVP8X'+struct.pack('<I',10)+bytes([0])+b'\0'*9
  self.assertFalse(update_catalog.is_animated_image(still))
  self.assertTrue(update_catalog.is_animated_image(b'GIF89a'+b'\x21\xf9'*2))
  self.assertFalse(update_catalog.is_animated_image(b'\x89PNG\r\n\x1a\n'+b'\0'*8))
 def test_enrich_missing_visual_and_unknown_hue(self):
  rows=[{'id':'1','images':['a.webp']},{'id':'2','images':['b.webp'],'visual':{'animated':False,'hue_family':'red','dominant_colors':[]}}]
  webp=b'RIFF'+struct.pack('<I',20)+b'WEBPVP8X'+struct.pack('<I',10)+bytes([0x02])+b'\0'*9
  stats=update_catalog.enrich_missing_visual(rows,fetcher=lambda url:webp)
  self.assertEqual(stats,{'checked':1,'animated':1,'failed':0})
  self.assertTrue(rows[0]['visual']['animated'])
  hue,animated,origin=build_data.resolve_visual(rows[0],None)
  self.assertEqual((hue,animated),('unknown',1))
 def test_match_monster_card_contain_padding(self):
  css=read('assets/styles-views.css')
  self.assertIn('.card.type-game-match-monsters .thumb img{padding:22px;object-fit:contain;object-position:center}',css)
  self.assertIn('.new-week.is-compact .card.type-game-match-monsters .thumb img{padding:8px}',css)
if __name__=='__main__':unittest.main()
