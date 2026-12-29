import re
import pathlib,struct,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class V420HeaderIconTests(unittest.TestCase):
 def test_transparent_header_icon_new_filename_no_stale_black_square(self):
  html=(R/'index.html').read_text(encoding='utf-8')
  self.assertIn('src="assets/logo-header-v420.png"',html)
  self.assertNotIn('src="assets/logo-header.png"',html)
  self.assertRegex(html,r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
  data=(R/'assets/logo-header-v420.png').read_bytes()
  self.assertEqual(struct.unpack('>II',data[16:24]),(192,192))
  self.assertTrue(data[25]==6 or b'tRNS' in data)
  self.assertLess(len(data),30000)
if __name__=='__main__': unittest.main()
