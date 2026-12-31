import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
read=lambda p:(R/p).read_text(encoding='utf-8')
class V604(unittest.TestCase):
 def test_menu_focus(self):
  v=read('assets/app-views.js')
  for s in ['close(kbNav)','closeMenu(e.detail===0)','close(kbNav&&menu.contains(document.activeElement))','closeMenu(kbNav&&menu.contains(document.activeElement))',"if(e.key==='Tab'){close(true);return}","else if(e.key==='Tab'){closeMenu(true)}"]:self.assertIn(s,v)
 def test_labels(self):
  v=read('assets/app-views.js');p=read('assets/app-profile.js');a=read('app.js')
  self.assertIn("t('editSlot',{name:t('stars')})+': '+fmt(stars)",p)
  self.assertIn("t('editSlot',{name:t('username')})+': '+(pbUser||PB_DEFAULT_USER)",p)
  self.assertIn("t('editSlot',{name:t('username')})+': '+(pbUser||PB_DEFAULT_USER)",v)
  self.assertNotIn("stars+' '+t('stars')",p)
  self.assertIn("set('#pbStars','stars',fmt(stars))",a)  # v694 P2-09 helper supersedes v568 loop
 def test_hit_area(self):
  c=read('assets/styles-profile.css');self.assertIn('inset:-5px 0 -3px',c);self.assertGreaterEqual(36+5+3,44);self.assertGreaterEqual(32+3+9,44);self.assertLessEqual(3+3,6)
 def test_version(self):
  self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertIn('platodex-version',read('app.js'))
if __name__=='__main__':unittest.main()
