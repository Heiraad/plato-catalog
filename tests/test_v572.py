import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V572(unittest.TestCase):
 def test_b2_soft_non_catalog_install(self):
  sw=(R/'sw.js').read_text(encoding='utf-8')
  # v573 B1 superseded soft profile staging: pair left REQUIRED
  self.assertNotIn('softCode',sw)
  self.assertIn("const softFallback=async()=>await validOld();",sw)
  # icons/font/items/manifest soft with valid-old fallback
  for u in ['data/items.json','manifest.webmanifest','assets/logo-icon-192.png','assets/logo-header-v420.png','assets/coin.png','assets/pip.png','assets/fonts/inter-latin.woff2']:
   self.assertIn("u==='%s'"%u,sw)
  self.assertIn("catch(err){if(soft)return [u,await softFallback()];throw err}",sw)
  self.assertIn("if(soft)return [u,await softFallback()];",sw)
  # catalog shell/code stays hard: not in soft set
  soft=sw.split('const soft=')[1].split('const softFallback')[0]
  for hard in ['index.html','styles.css','styles-views.css','app.js','app-views.js']:
   self.assertNotIn(hard,soft)
  # v573 B1: profile not REQUIRED (idle-warm/runtime-cache instead)
  req=sw.split('const REQUIRED=')[1].split('];')[0]
  self.assertNotIn('app-profile',req);self.assertNotIn('styles-profile',req)
 def test_version(self):
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertIn('platodex-version',(R/'app.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
