import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V556(unittest.TestCase):
 def test_version(self):
  self.assertIn("SITE_VERSION='v557'",read('app.js'))
  self.assertIn("VERSION='v557'",read('sw.js'))
  self.assertIn('?v=557',read('index.html'))
 def test_toast_touch_pause_resume(self):
  js=read('app.js');css=read('assets/styles-views.css')
  self.assertIn('toastTouch=false',js)
  self.assertIn('toastHover||toastFocus||toastTouch||document.hidden',js)  # resume blocked while held
  self.assertIn("el.onpointerdown=e=>{if(e.pointerType==='mouse'",js)
  self.assertIn('toastTouch=true;pauseToastTimer()',js)
  self.assertIn('const toastTouchEnd=()=>{if(!toastTouch)return;toastTouch=false;resumeToastTimer()}',js)
  self.assertIn('el.onpointerup=toastTouchEnd;el.onpointercancel=toastTouchEnd',js)
  self.assertIn("closest('.toast-action')",js)  # action tap untouched
  self.assertIn('#toast.show{pointer-events:auto!important;touch-action:pan-y}',css)
  self.assertIn('#toast.toast-leaving{pointer-events:none!important}',css)
if __name__=='__main__':unittest.main()
