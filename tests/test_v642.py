import pathlib,unittest
V=pathlib.Path('assets/app-views.js').read_text();P=pathlib.Path('assets/app-profile.js').read_text()
class T(unittest.TestCase):
 def test_chooser(self):
  for k in ('ArrowDown','Home','End',"'Tab'","e.detail===0"):self.assertIn(k,V)
 def test_misc(self):
  self.assertIn('data-anim-src',P)
  self.assertIn('.check.zero{opacity:.8}',pathlib.Path('assets/styles-views.css').read_text())
  self.assertNotIn('for="avatarZoom" aria-live',pathlib.Path('index.html').read_text())
if __name__=='__main__':unittest.main()
