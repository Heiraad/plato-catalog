import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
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
  self.assertIn("ring.animate([{strokeDashoffset:'0'},{strokeDashoffset:'100'}],{duration:toastMs,easing:'linear',fill:'forwards'})",app)
  self.assertIn('toastRemaining=Math.max(0,toastDeadline-performance.now())',app)
  self.assertIn('if(toastProgressAnim)toastProgressAnim.pause()',app)
  self.assertIn('if(toastProgressAnim)toastProgressAnim.play()',app)
  self.assertIn('#toast::before{content:none!important}',css)
  self.assertIn('#toast .toast-ring-progress{stroke:var(--gold2,#eed688);stroke-dasharray:100;stroke-dashoffset:0;stroke-linecap:butt}',css)
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'));self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
