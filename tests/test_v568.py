import pathlib,unittest
R=pathlib.Path(__file__).resolve().parents[1]
class V568(unittest.TestCase):
 def test_audit_stage2(self):
  app=(R/'app.js').read_text(encoding='utf-8')
  for s in ["editSlot:'Edit {name}'","editSlot:'ویرایش {name}'","['#pbBubble','chatBubble']","t('editSlot',{name:t(key)})"]:
   self.assertIn(s,app)
  views=(R/'assets/styles-views.css').read_text(encoding='utf-8')
  self.assertIn('rgba(238,238,244,.88)',views)
  self.assertIn('.install-prompt-action::after',views)
  prof=(R/'assets/styles-profile.css').read_text(encoding='utf-8')
  self.assertIn('#pbSummary .pb2-summary-change::after',prof)
  self.assertIn('#pbSummary .pb2-summary-remove::after',prof)
 def test_version(self):
  self.assertIn("VERSION='v590'",(R/'sw.js').read_text(encoding='utf-8'))
  self.assertIn('?v=590',(R/'index.html').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
