import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V510Tests(unittest.TestCase):
 def test_material_range_durations(self):
  app=read('app.js')
  # v513 owner order: every toast exactly 5s, plain or Undo
  self.assertIn('const TOAST_MS=5000,TOAST_EXIT_MS=200;',app)
  self.assertIn('const toastMs=TOAST_MS;',app)
 def test_border_syncs_to_same_duration(self):
  app=read('app.js')
  self.assertIn("ring.animate([{strokeDashoffset:'0'},{strokeDashoffset:'100'}],{duration:toastMs,easing:'linear',fill:'forwards'})",app)
  self.assertIn('delay:toastMs-TOAST_EXIT_MS',app)
 def test_enter_exit_motion(self):
  app=read('app.js');css=read('assets/styles-views.css')
  self.assertIn("{duration:wasShown?200:250,",app)
  self.assertIn("#toast{transition:transform .20s cubic-bezier(.22,1,.36,1),opacity .20s ease,visibility .20s,bottom .28s",css)
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'));self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
