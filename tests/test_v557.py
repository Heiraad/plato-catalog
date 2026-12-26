import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V557(unittest.TestCase):
 def test_version(self):
  self.assertIn("SITE_VERSION='v557'",read('app.js'))
  self.assertIn("VERSION='v557'",read('sw.js'))
  self.assertIn('?v=557',read('index.html'))
 def test_identity_blur_on_scroll_removed(self):
  js=read('assets/app-profile.js')
  self.assertNotIn('pbByFinger',js)
  self.assertIn('v557: Identity blur-on-scroll removed',js)
  # manual-scroll-wins machinery stays
  self.assertIn('pbUserScrolledInKb=true;pbKbManualField=document.activeElement',js)
if __name__=='__main__':unittest.main()
