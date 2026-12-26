import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V544(unittest.TestCase):
 def test_install_consumes_bodies_batched(self):
  sw=read('sw.js');self.assertIn('REQUIRED.slice(i,i+4)',sw);self.assertIn('await r.blob()',sw)
  self.assertIn("SCOPE_PATH+'sw.js'",sw)
 def test_no_refresh_toast_and_update_check(self):
  v=read('assets/app-views.js');self.assertIn("updateViaCache:'none'",v)
  self.assertNotIn("toast(t('loadFailed'));console.error",v)
 def test_tabs_gap_and_morph_blur_first(self):
  self.assertIn('wrap.offsetHeight',read('assets/app-profile.js')) # v545: exact height, bar connected
  p=read('assets/app-profile.js');self.assertLess(p.index("classList.add('pb-morphing')"),p.index("classList.toggle('pb-compact'"))
 def test_version(self):
  self.assertIn("SITE_VERSION='v555'",read('app.js'));self.assertIn('v544:',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
