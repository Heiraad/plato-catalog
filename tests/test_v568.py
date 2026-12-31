import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V568(unittest.TestCase):
 def test_audit_stage2(self):
  app=(R/'app.js').read_text(encoding='utf-8')
  for s in ["editSlot:'Edit {name}'","editSlot:'ویرایش {name}'","set('#pbBubble','chatBubble'","t('editSlot',{name:t(key)})"]:  # v694 P2-09 helper supersedes v568 loop
   self.assertIn(s,app)
  views=(R/'assets/styles-views.css').read_text(encoding='utf-8')
  self.assertIn('rgba(238,238,244,.96)',views)
  self.assertIn('.install-prompt-action::after',views)
  prof=(R/'assets/styles-profile.css').read_text(encoding='utf-8')
  self.assertIn('#pbSummary .pb2-summary-change::after',prof)
  self.assertIn('#pbSummary .pb2-summary-remove::after',prof)
 def test_version(self):
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
if __name__=='__main__':unittest.main()
