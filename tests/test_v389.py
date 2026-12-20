import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V389(unittest.TestCase):
 def test_back_top_hidden_while_filter_open(self):
  v=(R/'assets/app-views.js').read_text(encoding='utf-8')
  self.assertIn("bt.hidden=open||scrollY<900||state.view!=='catalog'",v)
  self.assertIn("$('#sidebar')?.classList.contains('open')",v)
 def test_version(self):
  self.assertIn('?v=391',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v391'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
