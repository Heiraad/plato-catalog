import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V324(unittest.TestCase):
 def test_single_instant_toast(self):
  js=(R/'app.js').read_text(encoding='utf-8');css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn("el.classList.toggle('has-action',!!(actionLabel&&actionFn))",js)
  self.assertIn('toastGen',js);self.assertIn('#toast.toast-instant{transition:none!important}',css)
  # v582 consolidation: that pair was provably dead; assert live winners
  self.assertIn('#toast{max-width:min(94vw,440px)!important',css)
  self.assertIn('#toast{overflow:visible!important}',css)
 def test_targeted_quick_sync(self):
  js=(R/'app.js').read_text(encoding='utf-8')
  self.assertIn('function syncQuickAdd(onlyId)',js);self.assertIn('syncQuickAdd(it[0])',js)
  self.assertNotIn('void cb.offsetWidth',js)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
