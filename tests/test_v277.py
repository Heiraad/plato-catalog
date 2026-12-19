import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V277(unittest.TestCase):
 def test_dm_detection_and_drag_chain(self):
  index=(R/'index.html').read_text();css=(R/'assets/styles-views.css').read_text()
  self.assertIn('fit=screen.width?screen.width/innerWidth:1',index)
  self.assertIn('fit<0.9',index)
  self.assertIn('@media(min-width:861px) and (pointer:coarse)',css)
  self.assertIn('#sidebar .side-scroll{touch-action:pan-x pan-y pinch-zoom;overscroll-behavior:auto}',css)
  self.assertIn('?v=281',index)
  self.assertIn("VERSION='v281'",(R/'sw.js').read_text())
if __name__=='__main__':unittest.main()
