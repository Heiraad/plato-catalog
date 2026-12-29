import re
import pathlib,struct,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class V419HeaderTests(unittest.TestCase):
 def test_header_icon_no_black_pad_wordmark_bigger(self):
  html=(R/'index.html').read_text(encoding='utf-8')
  self.assertIn('<h1>Plato<span class="brand-dex">Dex</span></h1>',html)
  self.assertRegex(html,r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('.brandLogo{background:transparent!important;border-radius:0!important}',css)
  self.assertIn('.topbar .brand h1{font-size:29px!important}',css)
  data=(R/'assets/logo-header-v420.png').read_bytes()
  self.assertEqual(struct.unpack('>II',data[16:24]),(192,192))
  self.assertTrue(data[25]==6 or b'tRNS' in data)  # transparent background
  self.assertLess(len(data),30000)
if __name__=='__main__': unittest.main()
