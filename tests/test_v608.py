import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1];read=lambda p:(R/p).read_text(encoding='utf-8')
class V608(unittest.TestCase):
 def test_no_root_padding_and_fields_excluded(self):
  sheets=[read(p) for p in ('styles.css','assets/styles-views.css','assets/styles-profile.css')]
  for s in sheets:self.assertNotIn('html{scroll-padding',s);self.assertNotIn('html {scroll-padding',s)
  block=read('assets/styles-profile.css').split('v608 P1-3')[1]
  for sel in ('#pbUsername','#pbBio','#pbColorSearch','.pb2-search)'):self.assertNotIn(sel,block)
  self.assertIn('scroll-margin-top:119px',read('assets/styles-views.css'))
  self.assertIn('#pbColors{scroll-padding-top:60px',read('assets/styles-profile.css'))
 def test_version(self):self.assertRegex(read('sw.js'),r"VERSION='v\d+'");self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
if __name__=='__main__':unittest.main()
