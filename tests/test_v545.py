import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V545(unittest.TestCase):
 def test_compact_bar_fixed_connected(self):
  css=read('assets/styles-profile.css')
  self.assertIn('body.pb-compact #view-profile .pb-bar{\n  position:fixed!important;',css)
  self.assertIn('top:calc(var(--pb-preview-h,calc(min(520px,100vw - 20px)*.938 + 8px)) + var(--pb-bar-y,0px))!important',css) # v546 flow-follow offset
  self.assertIn('body.pb-compact #view-profile .pb2-editor{padding-top:61px}',css)
 def test_exact_preview_height_no_gap(self):
  self.assertIn("setProperty('--pb-preview-h',h+'px')",read('assets/app-views.js'))
  self.assertIn("setProperty('--pb-preview-h',wrap.offsetHeight+'px')",read('assets/app-profile.js'))
  self.assertIn('top:calc(var(--pb-preview-h,340px) + 13px)',read('styles.css'))
 def test_menu_direction_space_based(self):
  v=read('assets/app-views.js')
  self.assertEqual(v.count('spaceBelow<Math.min(mh,132)&&spaceAbove>spaceBelow+40'),2)
  self.assertNotIn('Math.min(mh,180)',v)
 def test_version(self):
  self.assertIn("SITE_VERSION='v546'",read('app.js'));self.assertIn('v545:',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
