import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p): return (R/p).read_text(encoding='utf-8')
class V510Tests(unittest.TestCase):
 def test_material_range_durations(self):
  app=read('app.js')
  # Undo/action: 8s floor, length-scaled, 10s cap (was 10-14s)
  self.assertIn("Math.min(10000,Math.max(8000,4000+String(msg).length*50))",app)
  # plain: 4s floor (Material minimum), 8s cap (was 2.2s floor)
  self.assertIn("Math.min(8000,Math.max(4000,1800+String(msg).length*35))",app)
  self.assertNotIn("Math.max(10000",app)
 def test_border_syncs_to_same_duration(self):
  app=read('app.js')
  self.assertIn("el.animate([{'--toast-p':'1'},{'--toast-p':'0'}],{duration:toastMs,easing:'linear',fill:'forwards'})",app)
  self.assertIn("toastTimer=setTimeout(()=>{if(gen===toastGen)hideToast()},toastMs)",app)
 def test_enter_exit_motion(self):
  app=read('app.js');css=read('assets/styles-views.css')
  self.assertIn("{duration:wasShown?200:250,",app)
  self.assertIn("#toast{transition:transform .20s cubic-bezier(.22,1,.36,1),opacity .20s ease,visibility .20s,bottom .28s",css)
 def test_version(self):
  self.assertIn("SITE_VERSION='v510'",read('app.js'));self.assertIn('?v=510',read('index.html'));self.assertIn("VERSION='v510'",read('sw.js'))
if __name__=='__main__':unittest.main()
