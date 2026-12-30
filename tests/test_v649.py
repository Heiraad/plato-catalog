import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class T(unittest.TestCase):
 def test_proxy_down_banner_visible(self):
  self.assertIn('v649 proxy down',(R/'app.js').read_text())
if __name__=='__main__':unittest.main()
