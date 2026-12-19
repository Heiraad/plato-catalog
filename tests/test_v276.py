import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class DesktopModeTouchTargetTests(unittest.TestCase):
 def test_scaled_touch_targets_and_scroll_chain(self):
  index=(R/'index.html').read_text();css=(R/'assets/styles-views.css').read_text()
  self.assertNotIn('--dm-target',index)
  self.assertNotIn('--dm-target',css)
  self.assertIn("visualViewport.addEventListener('resize',dmUpdate)",index)
  self.assertNotIn('html.dm-touch #sidebar .hue{width:',css)
  self.assertIn('overscroll-behavior:auto',css)
  self.assertIn('@media(hover:none)',css)
  self.assertIn('.check:hover{background:transparent}',css)
  self.assertIn('?v=282',index)
  self.assertIn("VERSION='v282'",(R/'sw.js').read_text())
if __name__=='__main__':unittest.main()
