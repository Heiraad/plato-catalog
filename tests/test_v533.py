import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V533Tests(unittest.TestCase):
 def test_listener_leaks(self):
  self.assertIn("addEventListener('pointercancel',cleanup,{once:true})",read('app.js'))
  v=read('assets/app-views.js')
  self.assertIn('if(rows._markCleanup){rows._markCleanup();rows._markCleanup=null}',v)
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'))
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
  self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  self.assertIn('v533: audit P3 listener',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
