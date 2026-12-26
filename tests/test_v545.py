import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V545(unittest.TestCase):
 def test_compact_bar_fixed_connected(self):
  css=read('assets/styles-profile.css')
  # v554: fixed bar + 61px spacer removed, in-flow sticky for all
  self.assertNotIn('position:fixed!important;\n  top:var(--pb-preview-h',css)
  self.assertIn('body.pb-compact #view-profile .pb-bar{\n  position:sticky!important;',css)
  self.assertIn('body.pb-compact #view-profile .pb2-editor{padding-top:0}',css)
 def test_exact_preview_height_no_gap(self):
  self.assertIn("setProperty('--pb-preview-h',h+'px')",read('assets/app-views.js'))
  self.assertIn("setProperty('--pb-preview-h',wrap.offsetHeight+'px')",read('assets/app-profile.js'))
  self.assertIn('top:calc(var(--pb-preview-h,340px) + 13px)',read('styles.css'))
 def test_menu_direction_space_based(self):
  v=read('assets/app-views.js')
  self.assertEqual(v.count('spaceBelow<Math.min(mh,132)&&spaceAbove>spaceBelow+40'),2)
  self.assertNotIn('Math.min(mh,180)',v)
 def test_version(self):
  self.assertIn("SITE_VERSION='v554'",read('app.js'));self.assertIn('v545:',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
