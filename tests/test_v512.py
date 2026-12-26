import pathlib, unittest
R=pathlib.Path(__file__).resolve().parents[1]
def read(p):
 s=(R/p).read_text()
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V512(unittest.TestCase):
 def test_noisy_toasts_removed(self):
  v=read('assets/app-views.js'); a=read('app.js')
  for s in ["toast(e.target.options", "toast(t('online'))", "toast(t('pngBusy'))", "toast(t('avatarRemoved'))", "toast(saved?t('avatarUpdated')", "toast(t('cleared'))"]:
   self.assertNotIn(s,v)
  self.assertNotIn("toast(t('reportCleared'))",a)
 def test_needed_toasts_kept(self):
  v=read('assets/app-views.js'); a=read('app.js')
  for s in ["toast('✕ '+it[1],t('undo')","toast(t('cartCleared'),t('undo')","toast(t('saveFailed'))","toast(ok?t('cartLinkCopied'):t('copyFailed'))","toast(t('avatarSaveFailed'))"]:
   self.assertIn(s,v)
  self.assertIn("toast(t('reportNeedText'))",a)
 def test_central_timing_border_and_dedupe(self):
  a=read('app.js')
  self.assertIn("duration:toastMs,easing:'linear'",a)
  self.assertIn('toastLastMsg',a)
 def test_version(self):
  self.assertIn("SITE_VERSION='v551'",read('app.js'))
  self.assertIn("VERSION='v551'",read('sw.js'))
  self.assertIn('app.js?v=551',read('index.html'))
if __name__=='__main__': unittest.main()
