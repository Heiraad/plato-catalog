import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class V421HeaderTextTests(unittest.TestCase):
 def test_wordmark_slightly_bigger(self):
  html=(R/'index.html').read_text(encoding='utf-8')
  self.assertRegex(html,r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('.topbar .brand h1{font-size:29px!important}',css)
  self.assertIn('src="assets/logo-header-v420.png"',html)
if __name__=='__main__': unittest.main()
