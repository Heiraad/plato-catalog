import pathlib,unittest
ROOT=pathlib.Path(__file__).resolve().parent.parent
class SidebarSwipe(unittest.TestCase):
 def test_callback_in_scope(self):
  v=(ROOT/'assets/app-views.js').read_text()
  self.assertIn('function initUx316(closeSidebar){',v)
  self.assertIn("swipe($('#sidebar'),closeSidebar);",v)
  self.assertIn('function bind(){initUx316(()=>setSide(false));',v)
  self.assertNotIn("swipe($('#sidebar'),()=>setSide(false))",v)
if __name__=='__main__':unittest.main()
