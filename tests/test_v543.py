import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V544(unittest.TestCase):
 def test_profile_code_required_fresh_never_preserved(self):
  sw=read('sw.js')
  req=sw.split('const REQUIRED=')[1].split('];')[0]
  prof=sw.split('const PROFILE=')[1].split('];')[0]
  opt=sw.split('const OPTIONAL=')[1].split('];')[0]
  # v573 B1: not precached, never preserved/copied from old cache;
  # exact versioned pair runtime-cached on idle warm/first open.
  self.assertNotIn('app-profile',req);self.assertNotIn('styles-profile',req)
  self.assertIn("assetUrl('assets/app-profile.js')",prof)
  self.assertIn("assetUrl('assets/styles-profile.css')",prof)
  self.assertNotIn('app-profile',opt);self.assertNotIn('styles-profile',opt)
  self.assertNotIn('REQUIRED.slice(0,7)',sw) # explicit fresh set
  self.assertIn("'assets/app-profile.js','styles.css'",sw) # old-tab exact fallback
 def test_load_profile_both_parts_retry_missing_only(self):
  v=read('assets/app-views.js')
  self.assertIn('function loadProfilePart(kind,retry)',v)
  self.assertIn('window.__pbJsLoaded',v)
  self.assertIn("if(!profileCssOk)await loadProfilePart('css',true)",v)
  self.assertIn("if(!profileJsOk)await loadProfilePart('js',true)",v)
  self.assertIn('const ok=profileJsOk&&profileCssOk',v)
  self.assertIn('window.__pbJsLoaded=true',read('assets/app-profile.js'))
 def test_preview_measured_eagerly_tabs_never_fallback(self):
  v=read('assets/app-views.js')
  self.assertIn("document.querySelector('.pb2-preview-wrap')",v)
  self.assertIn("setProperty('--pb-preview-h',h+'px')",v)
  self.assertIn('if(h>0)',v)
 def test_render_error_is_not_load_error(self):
  v=read('assets/app-views.js')
  self.assertIn('BOOT RENDER FAIL',v)
  self.assertLess(v.index('BOOT RENDER FAIL'),v.index("$('#metaLine').textContent=t('loadFailed')",v.index('BOOT RENDER FAIL')))
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'))
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
  self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  self.assertIn('v543:',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
