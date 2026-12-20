import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V386(unittest.TestCase):
 def test_version(self):
  self.assertIn('?v=386',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v386'",(R/'sw.js').read_text(encoding='utf-8'))
 def test_tokens_and_touch_targets(self):
  css=(R/'assets/styles-views.css').read_text(encoding='utf-8')
  for token in ['--obs-bg:#0b0b0e','--obs-gold:#d5bd80','--obs-gold-bg:#30291c','min-height:56px','min-height:44px!important','height:100dvh!important']:
   self.assertIn(token,css)
 def test_clear_close_distinct_and_ime(self):
  js=(R/'assets/app-views.js').read_text(encoding='utf-8')
  self.assertIn('pb2-search-clear',js);self.assertIn('e.isComposing',js)
  self.assertIn('Close only exits search mode',js)
 def test_avatar_groups_and_save_status(self):
  html=(R/'index.html').read_text(encoding='utf-8');js=(R/'assets/app-views.js').read_text(encoding='utf-8')
  self.assertIn('avatar-editor-secondary',html);self.assertIn('id="pbSaveStatus"',html)
  self.assertIn("pbSaveStatus(ok?'saved':'failed'",js)
if __name__=='__main__':unittest.main()
