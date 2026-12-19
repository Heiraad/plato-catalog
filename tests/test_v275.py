import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class DesktopModeTouchTests(unittest.TestCase):
 def test_smart_adaptive_zoom_scroll(self):
  index=(R/'index.html').read_text();css=(R/'assets/styles-views.css').read_text()
  self.assertIn('interactive-widget=resizes-content',index)
  self.assertIn("classList.toggle('dm-touch',on)",index)
  self.assertIn('fit<0.9',index)
  self.assertIn('html.dm-touch .topbar #search',css)
  self.assertIn('font-size:22px!important',css)
  self.assertIn('html.dm-touch #sidebar .side-scroll{touch-action:pan-x pan-y pinch-zoom;overscroll-behavior:auto}',css)
  self.assertIn('?v=280',index)
  self.assertIn("VERSION='v280'",(R/'sw.js').read_text())
if __name__=='__main__':unittest.main()
