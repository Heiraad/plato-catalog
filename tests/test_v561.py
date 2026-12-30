import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
def read(p):return (R/p).read_text(encoding='utf-8')
class V561(unittest.TestCase):
 def test_your_set_polish_only(self):
  html,css=read('index.html'),read('assets/styles-profile.css')
  self.assertIn('platodex-version',read('app.js'));self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  actions=html[html.index('<div class="pb2-actions">'):html.index('<p class="hint"')]
  self.assertIn('<span data-i18n="copyProfile">',actions)
  self.assertIn('<span data-i18n="downloadPng">',actions)
  self.assertIn('<span data-i18n="clearSet">',actions)
  self.assertEqual(actions.count('class="pb2-action-icon"'),4) # v682/v683 add-set + copy-link icons # v682 add-set cart icon)
  tail=css[css.index('v561 Your set polish'):]
  for token in ('#pb-panel-set{margin-top:0}','#pb-panel-set>h3{margin:2px 2px 12px','color:#ff8f8f!important','border-color:rgba(255,92,92,.42)!important','#shareProfile>span{display:block;line-height:1'):
   self.assertIn(token,tail)
if __name__=='__main__':unittest.main()
