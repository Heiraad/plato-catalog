import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V532Tests(unittest.TestCase):
 def test_p3_batch(self):
  a=read('app.js');v=read('assets/app-views.js');css=read('assets/styles-views.css')
  self.assertIn('const pbCleanText=',a)
  self.assertIn('pbClip(pbCleanText(o.bio),PB_BIO_MAX)',a)
  self.assertIn("if(existing&&!existing.hidden)return Promise.resolve(false);",a)
  self.assertIn('renderProfile._warned=false',v)
  self.assertIn('else store.set(\'plato-profile-local-sig\',pbParams())',v)
  self.assertIn('.audio-seek:focus-visible{outline:2px solid var(--gold2)',css)
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'))
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
  self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  self.assertIn('v532: audit P3',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
