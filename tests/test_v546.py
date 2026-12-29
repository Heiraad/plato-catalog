import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):return (R/p).read_text(encoding='utf-8')
class V546(unittest.TestCase):
 def test_bar_follows_flow_until_pin(self):
  js=read('assets/app-profile.js');css=read('assets/styles-profile.css')
  # v558: follow mechanism removed entirely, bar in flow
  self.assertNotIn('function syncPbBarTop()',js)
  self.assertNotIn('--pb-bar-y',css)
 def test_no_extra_gaps_any_section(self):
  css=read('assets/styles-profile.css')
  # Your set extra 23px (10 margin + 13 grid gap) removed in compact
  self.assertIn('body.pb-compact #view-profile .pb2-summary-card{margin-top:-13px}',css)
  # bar back in flow (search-open/keyboard): fixed-bar spacer off
  self.assertIn('body.pb-compact #view-profile .pb2-editor{padding-top:0}',css) # v558 no spacer anywhere
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'))
  self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
  self.assertIn('v548:',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
