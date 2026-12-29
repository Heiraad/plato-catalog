import re
import pathlib, subprocess, unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V479Tests(unittest.TestCase):
 def test_version(self):
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertIn('platodex-version',read('app.js'))
 def test_inapp_detection_behavioral(self):
  app=read('app.js'); fn=app[app.index('function isInAppBrowser'):app.index('const PB_USERNAME_MAX')]
  script=fn+"""
const cases=[
 ['Mozilla/5.0 (Linux; Android 14; Pixel) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36 Plato/1.0',true],
 ['Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36',true],
 ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',true],
 ['Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36',false],
 ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17 Mobile Safari/604.1',false],
 ['Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/120 Safari/537.36',false]];
for(const [ua,want] of cases){const got=isInAppBrowser(ua);if(got!==want){console.log('FAIL',ua,got,want);process.exit(1)}}
console.log('OK in-app detection');"""
  r=subprocess.run(['node','-e',script],capture_output=True,text=True);self.assertEqual(r.returncode,0,r.stdout+r.stderr)
 def test_notice_wiring(self):
  app,views,html=read('app.js'),read('assets/app-views.js'),read('index.html')
  self.assertNotIn('pbSampleAvatars',html);self.assertIn('id="pbInAppNotice"',html)
  self.assertIn('plato-inapp-dismissed',views)
  for k in ['inAppTitle','inAppText','inAppCopy']:
   self.assertGreaterEqual(app.count(k),5,k)  # all 5 languages
if __name__=='__main__':unittest.main()
