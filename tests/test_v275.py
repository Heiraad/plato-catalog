import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class DesktopModeTouchTests(unittest.TestCase):
 def test_smart_adaptive_zoom_scroll(self):
  index=(R/'index.html').read_text(encoding='utf-8');css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  # v300: resizes-visual (resizes-content left a black hole on
  # keyboard close); dm-touch reads visualViewport directly
  self.assertIn('interactive-widget=resizes-visual',index)
  self.assertIn('--dm-vvh',index)
  self.assertIn("classList.toggle('dm-touch',on)",index)
  self.assertIn('fit<0.9',index)
  self.assertIn('html.dm-touch .topbar #search',css)
  self.assertIn('font-size:22px!important',css)
  self.assertIn('html.dm-touch #sidebar .side-scroll{touch-action:pan-x pan-y pinch-zoom;overscroll-behavior:auto}',css)
if __name__=='__main__':unittest.main()
