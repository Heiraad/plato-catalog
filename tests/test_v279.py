import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V279(unittest.TestCase):
 def test_filter_horizontal_drag_pans_page(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('html.dm-touch #sidebar .side-scroll{touch-action:pan-x pan-y pinch-zoom;overscroll-behavior:auto}',css)
  self.assertIn('#sidebar,#sidebar *{touch-action:pan-x pan-y pinch-zoom}',css)
  self.assertNotIn('#sidebar *{touch-action:pan-y}',css)
if __name__=='__main__':unittest.main()
