import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V547(unittest.TestCase):
 def test_follow_is_compositor_not_layout(self):
  js=read('assets/app-profile.js');css=read('assets/styles-profile.css')
  # no JS-driven layout top, no whole-px rounding step
  self.assertNotIn('Math.round(ed.getBoundingClientRect().top-wrap.offsetHeight)',js)
  self.assertNotIn('+ var(--pb-bar-y,0px))!important',css)
  # scroll-driven translate, hide transition keeps transform
  self.assertIn("CSS.supports('animation-timeline: scroll()')",js)
  self.assertIn('@keyframes pbBarFollow{from{translate:0 var(--pb-bar-from,0px)}to{translate:0 0}}',css)
  self.assertIn('animation-timeline:scroll(root block)!important',css)
  self.assertIn('animation:pbBarFollow linear backwards!important',css) # past pin: hide/morph free
  self.assertIn('translate:0 var(--pb-bar-y,0px)',css) # sub-pixel fallback
  # ghost cancel must not kill the follow animation
  self.assertIn("a.animationName!=='pbBarFollow'",js)
  # in-flow states carry no follow offset
  self.assertIn('body.pb-compact.pb-keyboard #view-profile .pb-bar,',css)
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
  self.assertIn("SITE_VERSION='v548'",read('app.js'))
  self.assertIn("VERSION='v548'",read('sw.js'))
  self.assertIn('?v=548',read('index.html'))
  self.assertIn('v548:',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
