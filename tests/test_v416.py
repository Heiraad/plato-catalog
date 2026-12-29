import re
import pathlib,struct,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class V416HeaderIconTests(unittest.TestCase):
 def test_header_icon_tight_crop(self):
  html=(R/'index.html').read_text(encoding='utf-8')
  self.assertIn('class="brandLogo" src="assets/logo-header-v420.png"',html)
  self.assertRegex(html,r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
  data=(R/'assets/logo-header-v420.png').read_bytes()
  self.assertEqual(data[:8],b'\x89PNG\r\n\x1a\n')
  self.assertEqual(struct.unpack('>II',data[16:24]),(192,192))
  self.assertLess(len(data),30000)
  # Install/app icon remains the padded owner-selected Q icon.
  self.assertIn('src="assets/logo-icon-192.png" alt="" width="48"',html)
if __name__=='__main__': unittest.main()
