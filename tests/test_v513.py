import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V513Tests(unittest.TestCase):
 def test_all_toasts_exactly_5s(self):
  app=read('app.js')
  self.assertIn('const TOAST_MS=5000,TOAST_EXIT_MS=200;',app)
  self.assertIn('const toastMs=TOAST_MS;',app)
  self.assertNotIn('4000+String(msg).length',app)
  self.assertNotIn('1800+String(msg).length',app)
 def test_uniform_perimeter_drain(self):
  app=read('app.js');css=read('assets/styles-views.css')
  # SVG rect stroke, pathLength normalised: dashoffset = arc length
  self.assertIn("r.setAttribute('pathLength','100')",app)
  self.assertIn("ring.animate([{strokeDashoffset:'0'},{strokeDashoffset:'100'}],{duration:toastMs,easing:'linear',fill:'forwards'})",app)
  tail=css[css.index('/* v513 uniform toast timer ring'):]
  self.assertIn('#toast::before{content:none!important}',tail)
  self.assertIn('stroke-dasharray:100;stroke-dashoffset:0;stroke-linecap:butt',tail)
  self.assertNotIn('background:conic-gradient',tail)
 def test_exit_sync_no_ghost_no_jump(self):
  app=read('app.js');css=read('assets/styles-views.css')
  # exit fade inside the same 5s timeline, removal on its finish
  self.assertIn('delay:toastMs-TOAST_EXIT_MS,duration:TOAST_EXIT_MS',app)
  self.assertIn('toastExitAnim.onfinish=()=>finishToast(el,gen)',app)
  # manual hide freezes ring at current fraction instead of resetting full
  self.assertIn('toastProgressAnim.commitStyles()',app)
  # leaving freezes bottom/left transitions so fade cannot jump
  self.assertIn('#toast.toast-leaving{transition:none!important;pointer-events:none!important}',css)
 def test_pause_and_reduced_motion(self):
  app=read('app.js');css=read('assets/styles-views.css')
  self.assertIn('if(toastProgressAnim)toastProgressAnim.pause();if(toastExitAnim)toastExitAnim.pause()',app)
  self.assertIn('if(toastProgressAnim)toastProgressAnim.play();if(toastExitAnim)toastExitAnim.play()',app)
  self.assertIn("if(!reduceMotion.matches&&ring.animate)",app)
  self.assertIn('#toast .toast-ring-progress{stroke:rgba(216,198,144,.55)}',css)
 def test_no_filter_undo_toast(self):
  v=read('assets/app-views.js')
  self.assertNotIn("toast(t('filtersCleared')",v)
  self.assertIn('/* v513: no Filters-cleared Undo toast (owner) */',v)
  # cart Undo toasts stay
  self.assertIn("toast(t('cartCleared'),t('undo')",v)
 def test_update_toast_one_line_short(self):
  app=read('app.js');css=read('assets/styles-views.css')
  for txt in ["updateReady:'New version ready. Refresh to update.'",
              "updateReady:'نسخه تازه آماده است. رفرش کن.'",
              "updateReady:'Hay versión nueva. Actualiza.'",
              "updateReady:'Nouvelle version prête. Actualisez.'",
              "updateReady:'إصدار جديد جاهز. حدّث الصفحة.'"]:
   self.assertIn(txt,app)
  self.assertIn("el.classList.toggle('toast-oneline',String(msg)===t('updateReady')||String(msg)===t('profileLinkCopied')||String(msg)===t('cartLinkCopied'))",app)
  self.assertIn('#toast.toast-oneline>span{white-space:nowrap!important;overflow:hidden;text-overflow:ellipsis}',css)
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'));self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
