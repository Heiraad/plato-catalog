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
  self.assertIn("SITE_VERSION='v562'",read('app.js'))
  self.assertIn('?v=562',read('index.html'))
  self.assertIn("VERSION='v562'",read('sw.js'))
  self.assertIn('v533: audit P3 listener',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
