import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class T(unittest.TestCase):
 def test_stage3(self):
  self.assertIn('document.hidden)setTimeout(()=>tick(g),50)',(R/'assets/app-profile.js').read_text())
  self.assertIn("live.textContent=t('pngBusy')",(R/'assets/app-views.js').read_text())
  self.assertIn('inset:-9px 0',(R/'assets/styles-views.css').read_text())
  self.assertIn('منبع (خام)',(R/'app.js').read_text())
if __name__=='__main__':unittest.main()
