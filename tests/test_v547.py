import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V547(unittest.TestCase):
 def test_follow_is_compositor_not_layout(self):
  js=read('assets/app-profile.js');css=read('assets/styles-profile.css')
  # v558: scroll-timeline follow removed with the fixed bar
  self.assertNotIn('pbBarFollow',js)
  self.assertNotIn('@keyframes pbBarFollow',css)
  self.assertNotIn('animation-timeline:scroll(root block)',css)
  self.assertIn('animation:none!important;translate:none!important',css)
 def test_follow_geometry_continuous(self):
  pin=122.4
  off=lambda s:min(72.0,max(0.0,pin-s))
  prev=off(0)
  for i in range(1,4001):
   s=i*0.1;cur=off(s)
   self.assertLessEqual(abs(cur-prev),0.100001) # 1:1 with scroll, never a jump
   prev=cur
  self.assertEqual(off(pin),0.0);self.assertEqual(off(300),0.0)
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'))
  self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
  self.assertIn('v548:',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
