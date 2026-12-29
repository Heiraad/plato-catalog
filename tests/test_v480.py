import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V480Tests(unittest.TestCase):
 def test_version(self):
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertIn('platodex-version',read('app.js'))
 def test_samples_removed_notice_kept(self):
  app,views,html,css=read('app.js'),read('assets/app-views.js'),read('index.html'),read('assets/styles-views.css')
  for s in ['PB_SAMPLE_AVATARS','pbSampleAvatar=','assets/sample-avatar','pb-samples','sampleAvatars']:
   self.assertNotIn(s,app+views+html+css,s)
  for i in range(1,5): self.assertFalse((R/f'assets/sample-avatar-{i}.svg').exists())
  self.assertIn('id="pbInAppNotice"',html);self.assertIn('isInAppBrowser',app)
  self.assertIn("const pbEffectiveAvatar=()=>pbSharedView?'':pbAvatar",views)
if __name__=='__main__':unittest.main()
