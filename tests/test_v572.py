import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V572(unittest.TestCase):
 def test_b2_soft_non_catalog_install(self):
  sw=(R/'sw.js').read_text(encoding='utf-8')
  # profile code soft but never old-copy fallback (v544 mismatch guard)
  self.assertIn("const softCode=u.startsWith('assets/app-profile.js')||u.startsWith('assets/styles-profile.css');",sw)
  self.assertIn("const softFallback=async()=>softCode?null:await validOld();",sw)
  # icons/font/items/manifest soft with valid-old fallback
  for u in ['data/items.json','manifest.webmanifest','assets/logo-icon-192.png','assets/logo-header-v420.png','assets/coin.png','assets/pip.png','assets/fonts/inter-latin.woff2']:
   self.assertIn("u==='%s'"%u,sw)
  self.assertIn("catch(err){if(soft)return [u,await softFallback()];throw err}",sw)
  self.assertIn("if(soft)return [u,await softFallback()];",sw)
  # catalog shell/code stays hard: not in soft set
  soft=sw.split('const soft=softCode')[1].split('const softFallback')[0]
  for hard in ['index.html','styles.css','styles-views.css','app.js','app-views.js']:
   self.assertNotIn(hard,soft)
  # profile still REQUIRED+fresh (instant switch preserved, B1 not taken)
  req=sw.split('const REQUIRED')[1].split('const OPTIONAL')[0]
  self.assertIn('app-profile',req);self.assertIn('styles-profile',req)
 def test_version(self):
  self.assertIn("VERSION='v572'",(R/'sw.js').read_text(encoding='utf-8'))
  self.assertIn('?v=572',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("SITE_VERSION='v572'",(R/'app.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
