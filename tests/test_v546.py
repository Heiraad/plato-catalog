import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V546(unittest.TestCase):
 def test_bar_follows_flow_until_pin(self):
  js=read('assets/app-profile.js');css=read('assets/styles-profile.css')
  self.assertIn('function syncPbBarTop()',js)
  self.assertIn("Math.max(0,Math.round(ed.getBoundingClientRect().top-wrap.offsetHeight))",js)
  self.assertIn("bar.style.setProperty('--pb-bar-y',y+'px')",js)
  self.assertIn('updatePbCompact();syncPbBarTop()',js)
  self.assertIn('top:calc(var(--pb-preview-h,calc(min(520px,100vw - 20px)*.938 + 8px)) + var(--pb-bar-y,0px))!important',css)
 def test_no_extra_gaps_any_section(self):
  css=read('assets/styles-profile.css')
  # Your set extra 23px (10 margin + 13 grid gap) removed in compact
  self.assertIn('body.pb-compact #view-profile .pb2-summary-card{margin-top:-13px}',css)
  # bar back in flow (search-open/keyboard): fixed-bar spacer off
  self.assertIn('body.pb-compact:has(.pb-bar .pb2-picker-tools.search-open) #view-profile .pb2-editor,\n body.pb-compact.pb-keyboard #view-profile .pb2-editor{padding-top:0}',css)
 def test_version(self):
  self.assertIn("SITE_VERSION='v546'",read('app.js'))
  self.assertIn("VERSION='v546'",read('sw.js'))
  self.assertIn('?v=546',read('index.html'))
  self.assertIn('v546:',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
