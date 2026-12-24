import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p): return (R/p).read_text(encoding='utf-8')
class V509Tests(unittest.TestCase):
 def test_mobile_toast_above_apply_footer(self):
  css=read('assets/styles-views.css')
  self.assertIn('body:has(#sidebar.open):not(:has(#cartDrawer:not([hidden]))):not(:has(#installPrompt.show)) #toast{bottom:calc(106px + env(safe-area-inset-bottom))!important}',css)
 def test_desktop_toast_centres_on_content(self):
  css=read('assets/styles-views.css')
  self.assertIn('body[data-view="catalog"]:not(.desktop-filters-hidden) #toast{left:calc(50% + 145px)}',css)
  self.assertIn('body:dir(rtl)[data-view="catalog"]:not(.desktop-filters-hidden) #toast{left:calc(50% - 145px)}',css)
 def test_toast_position_animates_and_reduced_motion(self):
  css=read('assets/styles-views.css')
  self.assertIn('bottom .28s cubic-bezier(.22,1,.36,1),left .28s cubic-bezier(.22,1,.36,1)',css)
  self.assertIn('@media(prefers-reduced-motion:reduce){\n #toast{transition:opacity .01s ease,visibility .01s!important}',css)
 def test_timer_border_exact_sync_pause(self):
  app=read('app.js');css=read('assets/styles-views.css')
  self.assertIn("el.animate([{'--toast-p':'1'},{'--toast-p':'0'}],{duration:toastMs,easing:'linear',fill:'forwards'})",app)
  self.assertIn('toastRemaining=Math.max(0,toastDeadline-performance.now())',app)
  self.assertIn('if(toastProgressAnim)toastProgressAnim.pause()',app)
  self.assertIn('if(toastProgressAnim)toastProgressAnim.play()',app)
  self.assertIn("@property --toast-p{syntax:'<number>';inherits:true;initial-value:1}",css)
  self.assertIn('conic-gradient(from -90deg,var(--gold2,#eed688) calc(var(--toast-p,1)*1turn)',css)
 def test_version(self):
  self.assertIn("SITE_VERSION='v511'",read('app.js'));self.assertIn('?v=511',read('index.html'));self.assertIn("VERSION='v511'",read('sw.js'))
if __name__=='__main__':unittest.main()
