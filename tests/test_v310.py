import pathlib,unittest
ROOT=pathlib.Path(__file__).resolve().parent.parent
class V310(unittest.TestCase):
 def read(self,p):return (ROOT/p).read_text(encoding='utf-8')
 def test_profile_refresh_boot(self):
  js=self.read('assets/app-views.js')
  self.assertIn("else if(state.view==='profile')switchView('profile',true)",js)
  self.assertNotIn("state.view==='profile'&&!bootHandled)openProfile",js)
 def test_sticky_banner_never_blanks(self):
  self.assertIn("img.closest('#pbBanner')",self.read('app.js'))
 def test_ghost_strip_and_meta(self):
  css=self.read('assets/styles-views.css');tail=css[css.rindex('v310 urgent'):]
  self.assertIn('rgba(10,10,14,.94)',tail)
  self.assertIn('#metaLine{white-space:nowrap',tail)
 def test_e2e_profile_hash(self):
  e=self.read('tests/e2e_smoke.py')
  self.assertIn('#profile',e)
if __name__=='__main__':unittest.main()
