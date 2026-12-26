import pathlib,re,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V551(unittest.TestCase):
 def test_shared_bar_follow_not_clamped(self):
  js=read('assets/app-profile.js')
  self.assertNotIn('pin-72',js);self.assertIn('const start=0;',js)
  self.assertIn("bar.style.setProperty('--pb-bar-from',Math.max(0,pin)+'px')",js)
  # Geometry model: shared bar pushes wrap doc top to 180, preview h=340,
  # editor 13px below wrap bottom => pin=193. Follow translate=pin-scrollY
  # (clamped >=0 past pin); bar top=h+translate, wrap bottom=180-scrollY+h.
  h,pin,wrap_top=340,193,180
  for y in (0,100,265,400):
   bar_top=h+max(0,pin-y);wrap_bottom=wrap_top-y+h
   self.assertGreaterEqual(bar_top,wrap_bottom,(y,bar_top,wrap_bottom))
 def test_identity_session_lock(self):
  js=read('assets/app-profile.js')
  self.assertIn('pbIdentityAligned=false',js);self.assertNotIn('pbIdentityAlignedField',js)
  self.assertIn('if(!pinBottom||pbIdentityAligned||pbUserScrolledInKb)return',js)
  self.assertIn("addEventListener('touchstart',e=>{\n  cancelPbAlign();",js)
  self.assertNotIn('pbFocusAt<700',js)
  vals=[int(x) for x in re.findall(r'pbAligningUntil=performance\.now\(\)\+(\d+)',js)]
  self.assertTrue(vals and max(vals)<=160,vals)
 def test_debug_readout(self):
  js=read('assets/app-profile.js')
  for k in ('innerHeight=','vv.height=','vv.offsetTop=','scrollY=','bioBottom=','identityBottom='):self.assertIn(k,js)
  self.assertIn("location.search.includes('debug')",js)
  self.assertIn("SITE_VERSION='v551'",read('app.js'))
if __name__=='__main__':unittest.main()
