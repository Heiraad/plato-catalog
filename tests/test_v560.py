import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
def read(p):return (R/p).read_text(encoding='utf-8')
class V560(unittest.TestCase):
 def test_stage2_buttons_only(self):
  html,css=read('index.html'),read('assets/styles-profile.css')
  self.assertIn('platodex-version',read('app.js'));self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  actions=html[html.index('<div class="pb2-actions">'):html.index('<p class="hint"')]
  for token in ('id="shareProfile"','id="downloadProfile"','id="pbAddSetCart"','id="clearProfile"','id="pbUndo"','id="pbRedo"','data-i18n-aria="undo"','data-i18n-aria="redo"','pb2-history-btn'):
   self.assertIn(token,actions)
  self.assertNotIn('data-i18n="undo"',actions);self.assertNotIn('data-i18n="redo"',actions)
  tail=css[css.index('v560 Your set stage 2'):]
  for token in ('grid-template-areas:"copy copy copy copy" "download download video video" "add add add add" "clear clear undo redo"','#shareProfile{grid-area:copy','#clearProfile{grid-area:clear','opacity:1','.pb2-history-btn{width:48px'):
   self.assertIn(token,tail)
if __name__=='__main__':unittest.main()
