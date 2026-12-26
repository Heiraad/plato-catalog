import pathlib,re,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V551(unittest.TestCase):
 def test_shared_bar_follow_not_clamped(self):
  # v554: follow/clamp gone; shared and normal use same in-flow sticky
  js=read('assets/app-profile.js');css=read('assets/styles-profile.css')
  self.assertNotIn('syncPbBarTop',js);self.assertNotIn('--pb-bar-from',css)
  self.assertNotIn('#pbSharedBar:not([hidden])) #view-profile .pb-bar',css)
 def test_identity_session_lock(self):
  js=read('assets/app-profile.js')
  self.assertNotIn('pbIdentityAligned',js)  # v552 align removed
  self.assertIn('if(pbIdentityField(el))return;',js)  # v552
  self.assertIn("addEventListener('touchstart',e=>{\n  cancelPbAlign();",js)
  self.assertNotIn('pbFocusAt<700',js)
  vals=[int(x) for x in re.findall(r'pbAligningUntil=performance\.now\(\)\+(\d+)',js)]
  self.assertTrue(vals and max(vals)<=160,vals)
 def test_debug_readout(self):
  js=read('assets/app-profile.js')
  for k in ('innerHeight=','vv.height=','vv.offsetTop=','scrollY=','bioBottom=','identityBottom='):self.assertIn(k,js)
  self.assertIn("location.search.includes('debug')",js)
  self.assertIn("SITE_VERSION='v557'",read('app.js'))
if __name__=='__main__':unittest.main()
