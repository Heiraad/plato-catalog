import pathlib, unittest
R=pathlib.Path(__file__).resolve().parent.parent
class T(unittest.TestCase):
 def test_single_flight(self):
  v=(R/'assets/app-views.js').read_text()
  self.assertIn('profileJsFlight=null',v)
  self.assertEqual(v.count("createElement('script')"),1)
  self.assertIn('Promise.race([profileJsFlight',v)
  self.assertIn('profileJsFlight=null;res(false)',v)  # onerror clears
 def test_rtl_card_name(self):
  self.assertIn('.card .name:dir(rtl){letter-spacing:0}',(R/'styles.css').read_text())
if __name__=='__main__': unittest.main()
