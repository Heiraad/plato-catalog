import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p): return (R/p).read_text(encoding='utf-8')
class V480Tests(unittest.TestCase):
 def test_version(self):
  self.assertIn('?v=505',read('index.html'));self.assertIn("VERSION='v505'",read('sw.js'));self.assertIn("SITE_VERSION='v505'",read('app.js'))
 def test_samples_removed_notice_kept(self):
  app,views,html,css=read('app.js'),read('assets/app-views.js'),read('index.html'),read('assets/styles-views.css')
  for s in ['PB_SAMPLE_AVATARS','pbSampleAvatar=','assets/sample-avatar','pb-samples','sampleAvatars']:
   self.assertNotIn(s,app+views+html+css,s)
  for i in range(1,5): self.assertFalse((R/f'assets/sample-avatar-{i}.svg').exists())
  self.assertIn('id="pbInAppNotice"',html);self.assertIn('isInAppBrowser',app)
  self.assertIn("const pbEffectiveAvatar=()=>pbSharedView?'':pbAvatar",views)
if __name__=='__main__':unittest.main()
