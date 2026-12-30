import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V626(unittest.TestCase):
 def test_clear_not_killed_on_mobile(self):
  css=(R/'assets/styles-profile.css').read_text()
  self.assertIn('.pb2-panel *:not(.pb-clearing):not(.pb-cleared-in)',css)
  self.assertIn('.pb2-summary-row:not(.pb-clearing):not(.pb-cleared-in)',css)
  self.assertIn('pbSetClearOut .5s',css); self.assertIn('pbSetClearIn .6s',css)
  self.assertIn('translateY(28px) scale(.94)',css)
  views=(R/'assets/app-views.js').read_text()
  self.assertIn('500+Math.min((outRows.length-1)*60,240)',views)
if __name__=='__main__':unittest.main()
