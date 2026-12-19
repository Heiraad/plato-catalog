import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class SeeAllGhostTests(unittest.TestCase):
 def test_grid_never_moves(self):
  views=(R/'assets/app-views.js').read_text();app=(R/'app.js').read_text();css=(R/'assets/styles-views.css').read_text()
  self.assertIn('nw-leaving',views);self.assertIn("clipPath:'inset(0 0 100% 0)'",views)
  self.assertNotIn('nw-collapsing',views);self.assertNotIn('nw-collapsing',css)
  self.assertIn('stripWasHidden',app)
  self.assertIn('?v=279',(R/'index.html').read_text())
  self.assertIn("VERSION='v279'",(R/'sw.js').read_text())
if __name__=='__main__':unittest.main()
