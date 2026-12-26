import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V549(unittest.TestCase):
 def test_one_shot_identity_framing(self):
  js=read('assets/app-profile.js')
  self.assertIn('pbKbIdentityAligned=false,pbKbVerifyDone=false',js)
  self.assertIn('if(pbKbIdentityAligned&&!verify)return',js)
  self.assertIn('if(pbIdentityField(ae)&&pbKbIdentityAligned){cancelPbAlign();return}',js)
  self.assertIn('schedulePbAlign(ae,true,pbIdentityField(ae)?180:90)',js)
 def test_first_align_not_cancelled_by_input_or_tap(self):
  js=read('assets/app-profile.js')
  self.assertIn('if(pbKbIdentityAligned||pbUserScrolledInKb)cancelPbAlign()',js)
  self.assertIn('if(pbKbIdentityAligned||pbUserScrolledInKb||!pbIdentityField(e.target))cancelPbAlign()',js)
 def test_native_scroll_not_manual_before_framing(self):
  js=read('assets/app-profile.js')
  self.assertIn('if(pbIdentityField(document.activeElement)&&!pbKbVerifyDone)return',js)
  self.assertIn('pbUserScrolledInKb=true;pbKbManualField=document.activeElement;cancelPbAlign()',js)
 def test_version(self):
  self.assertIn("SITE_VERSION='v549'",read('app.js'))
  self.assertIn("VERSION='v549'",read('sw.js'))
  self.assertIn('?v=549',read('index.html'))
  self.assertIn('v549:',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
