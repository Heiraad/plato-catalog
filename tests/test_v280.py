import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V280(unittest.TestCase):
 def test_compact_new_thumb_img_fits_height(self):
  index=(R/'index.html').read_text();css=(R/'assets/styles-views.css').read_text()
  self.assertNotIn('min-height:0;min-width:0',css)
  self.assertIn('align-self:start',css)
  self.assertIn('?v=282',index)
  self.assertIn("VERSION='v282'",(R/'sw.js').read_text())
if __name__=='__main__':unittest.main()
