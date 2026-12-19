import pathlib, unittest
R=pathlib.Path(__file__).resolve().parents[1]
class SeeAllReuseTests(unittest.TestCase):
 def test_live_cards_reused(self):
  app=(R/'app.js').read_text(); views=(R/'assets/app-views.js').read_text()
  self.assertIn('reusePool',app); self.assertIn("$('#newWeekRow'),$('#grid')",views)
  self.assertIn('im.complete&&im.naturalWidth',app)
  self.assertIn('?v=274',(R/'index.html').read_text())
  self.assertIn("VERSION='v274'",(R/'sw.js').read_text())
if __name__=='__main__': unittest.main()
