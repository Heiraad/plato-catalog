import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V529Tests(unittest.TestCase):
 def test_filter_select_chevron_and_backtop(self):
  css=read('assets/styles-views.css')
  # chevron restored as top layer over glass gradient on sidebar select
  self.assertIn('#sidebar select{\n appearance:none!important',css)
  self.assertIn('background-position:right 14px center,0 0!important',css)
  self.assertIn('[dir="rtl"] #sidebar select{background-position:left 14px center,0 0!important}',css)
  # back-to-top hidden while filter sheet / drawer / cart open
  self.assertIn('body:has(#sidebar.open) .back-top',css)
  self.assertIn('body:has(#drawer:not([hidden])) .back-top',css)
  self.assertIn('body:has(#cartDrawer:not([hidden])) .back-top{display:none!important}',css)
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'))
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
  self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  self.assertIn('v529: filter sort chevron',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
