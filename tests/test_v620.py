import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V620(unittest.TestCase):
 def test_docs_current(self):
  d=(R/'docs/PERFORMANCE.md').read_text()
  self.assertIn('refreshed 2026-12-31 at v656',d);self.assertIn('budget.json',d);self.assertIn('67,544',d)
  self.assertNotIn('idle prefetch', (R/'index.html').read_text())
if __name__=='__main__':unittest.main()
