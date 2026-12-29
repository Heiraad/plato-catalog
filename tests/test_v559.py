import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
def read(p):return (R/p).read_text(encoding='utf-8')
class V559(unittest.TestCase):
 def test_stage1_only(self):
  app,prof,css=read('app.js'),read('assets/app-profile.js'),read('assets/styles-profile.css')
  self.assertIn('platodex-version',app);self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  for k in ('change','choose','setEmptyHint'):self.assertEqual(app.count(k+':'),5,k)
  self.assertIn('pbSummaryRow',prof);self.assertIn('pb2-summary-change',prof);self.assertIn('pb2-summary-remove',prof)
  tail=css[css.index('v559 Your set'):css.index('v560 Your set')]
  self.assertIn('grid-template-columns:60px',tail);self.assertNotIn('position:sticky',tail)
 def test_no_later_stage(self):
  prof=read('assets/app-profile.js')
  self.assertNotIn('pb2-summary-row total sticky',prof)
if __name__=='__main__':unittest.main()
