import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V508Tests(unittest.TestCase):
 def test_dual_price_exact_normal_size(self):
  app=read('app.js')
  self.assertIn("if(dual)return{write:()=>{el.style.fontSize=''}}",app)
 def test_hype_default_order_ascending(self):
  app=read('app.js')
  self.assertIn("DATA.types[a[1][2]]==='Hype'&&DATA.types[b[1][2]]==='Hype'?parseInt(a[1][1],10)-parseInt(b[1][1],10):0",app)
 def test_version(self):
  self.assertIn("SITE_VERSION='v544'",read('app.js'));self.assertIn('?v=544',read('index.html'));self.assertIn("VERSION='v544'",read('sw.js'))
if __name__=='__main__':unittest.main()
