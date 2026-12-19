import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class DesktopModeTouchTargetTests(unittest.TestCase):
 def test_scaled_touch_targets_and_scroll_chain(self):
  index=(R/'index.html').read_text();css=(R/'assets/styles-views.css').read_text()
  self.assertIn('--dm-target',index)
  self.assertIn('44/eff',index)
  self.assertIn("visualViewport.addEventListener('resize',dmUpdate)",index)
  self.assertIn('html.dm-touch #sidebar .check{min-height:var(--dm-target,88px)',css)
  self.assertIn('overscroll-behavior:auto',css)
  self.assertIn('@media(hover:none)',css)
  self.assertIn('.check:hover{background:transparent}',css)
  self.assertIn('?v=277',index)
  self.assertIn("VERSION='v277'",(R/'sw.js').read_text())
if __name__=='__main__':unittest.main()
