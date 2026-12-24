import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p): return (R/p).read_text(encoding='utf-8')
class V506Tests(unittest.TestCase):
 def test_hype_selector_exact_amounts(self):
  app=read('app.js');views=read('assets/app-views.js');html=read('index.html');css=read('assets/styles-views.css')
  self.assertIn('id="pbHypePicker"',html)
  self.assertIn('id="pbHypeFx"',html);self.assertIn('id="pbHypePill"',html)
  for amount in [100,1000,7500,20000,100000,250000,1000000]:
   self.assertIn(str(amount),views)
  self.assertIn("hype:[100,1000,7500,20000,100000,250000,1000000].includes(+o.hype)?+o.hype:0",app)
  self.assertIn("if(profile.hype)o.hype=profile.hype",views)
  self.assertIn("profile.hype=",views)
  self.assertIn('data-hype',views)
  self.assertIn('.pb-hype-fx',css)
  self.assertIn('@media (prefers-reduced-motion:reduce)',css)
  for key in ["hypeEffect:'Hype effect'","hypeEffect:'افکت هایپ'"]:
   self.assertIn(key,app)
 def test_version(self):
  self.assertIn("SITE_VERSION='v506'",read('app.js'));self.assertIn('?v=506',read('index.html'));self.assertIn("VERSION='v506'",read('sw.js'))
if __name__=='__main__':unittest.main()
