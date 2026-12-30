import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class T(unittest.TestCase):
 def test_a11y(self):
  self.assertIn('aria-controls="pbColorPop"',(R/'index.html').read_text())
  self.assertIn('[dir="rtl"] :is(.new-week.is-compact',(R/'assets/styles-views.css').read_text())
  self.assertIn('COLLATOR.compare(a[1][1],b[1][1])',(R/'app.js').read_text())
if __name__=='__main__':unittest.main()
