import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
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
  self.assertIn("SITE_VERSION='v530'",read('app.js'))
  self.assertIn('?v=530',read('index.html'))
  self.assertIn("VERSION='v530'",read('sw.js'))
  self.assertIn('v529: filter sort chevron',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
