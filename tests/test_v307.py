import json, os, pathlib, sys, tempfile, unittest
ROOT=pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0,str(ROOT))
import build_seo, update_catalog
class V307(unittest.TestCase):
 def read(self,p):
  s=(ROOT/p).read_text(encoding='utf-8')
  return (ROOT/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (ROOT/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
 def test_profile_fail_preserves_fingerprint(self):
  s=self.read('build_profile_assets.py')
  self.assertIn('old_fp',s);self.assertIn('entry["fingerprint"] = old_fp',s)
 def test_build_health_atomic(self):
  s=self.read('build_data.py')
  self.assertIn('merged_health("build"',s)
  self.assertLess(s.index('merged_health("build"'),s.rindex('atomic_write_many(writes)'))
  self.assertNotIn('update_health("build"',s)
 def test_seo_fallback_saver(self):
  for js in (build_seo.FALLBACK_SCRIPT,build_seo.ANIM_SCRIPT):
   self.assertIn('im.dataset.anim',js);self.assertIn('saveData',js)
   self.assertIn('prefers-reduced-motion',js);self.assertIn('prefers-reduced-data',js)
  self.assertIn('innerWidth<=700?4:8',build_seo.ANIM_SCRIPT)
 def test_head_https_and_parallel(self):
  s=self.read('update_catalog.py')
  self.assertIn('final.scheme == "https"',s)
  self.assertGreaterEqual(s.count('ThreadPoolExecutor(max_workers=8)'),2);self.assertIn('ThreadPoolExecutor(max_workers=16)',s)  # v425 CDN HEAD pool
 def test_parse_once(self):
  live={"rows":[["1","Banner","X",{"display":'<i class="c">',"@data-order":"5"},"info",0,0,0,0,0,0]],"media":{}}
  rows,_=update_catalog.convert_live(live,min_rows=0)
  self.assertEqual(rows[0]['price'],5)
  self.assertIn('parsed_out=parsed_rows',self.read('update_catalog.py'))
 def test_type_slug_and_no_dup_watch(self):
  app=self.read('app.js');views=self.read('assets/app-views.js')
  self.assertIn('TYPE_SLUG=DATA.types.map',app)
  self.assertIn("TYPE_SLUG[it[2]]",app)
  self.assertNotIn("watchAnim($('#pbBanner'))",views)
 def test_already_done(self):
  views=self.read('assets/app-views.js')
  self.assertIn('const dayFmt=',views);self.assertIn('tickEls',views)
  self.assertIn('weservStatic(u)',views)
  self.assertIn('c.width=0;c.height=0;pbBubbleCanvas=null',views)
if __name__=='__main__':unittest.main()
