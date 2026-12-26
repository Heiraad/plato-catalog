import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V533Tests(unittest.TestCase):
 def test_listener_leaks(self):
  self.assertIn("addEventListener('pointercancel',cleanup,{once:true})",read('app.js'))
  v=read('assets/app-views.js')
  self.assertIn('if(rows._markCleanup){rows._markCleanup();rows._markCleanup=null}',v)
 def test_version(self):
  self.assertIn("SITE_VERSION='v534'",read('app.js'))
  self.assertIn('?v=534',read('index.html'))
  self.assertIn("VERSION='v534'",read('sw.js'))
  self.assertIn('v533: audit P3 listener',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
