import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V548(unittest.TestCase):
 def test_identity_framing(self):
  js=read('assets/app-profile.js')
  self.assertNotIn("anchor.getBoundingClientRect().bottom-vOff)-(vh-8)",js)  # v552 Identity align removed
  self.assertIn("if(!pbIdentityField(ae))schedulePbAlign(ae,true,90)",js)  # v552
  self.assertIn("if(alreadyOpen&&!pbIdentityField(e.target))schedulePbAlign(e.target,true,70)",js)  # v552
  self.assertNotIn("pinBottom=false; /* v447",js)
 def test_manual_scroll_wins(self):
  js=read('assets/app-profile.js')
  self.assertIn("pbUserScrolledInKb=true;pbKbManualField=document.activeElement;cancelPbAlign()",js)
  self.assertIn("if(pbKbManualField===ae||pbUserScrolledInKb){cancelPbAlign();return}",js)
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'))
  self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
  self.assertIn('v548:',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
