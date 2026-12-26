import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V324(unittest.TestCase):
 def test_single_instant_toast(self):
  js=(R/'app.js').read_text(encoding='utf-8');css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn("el.classList.toggle('has-action',!!(actionLabel&&actionFn))",js)
  self.assertIn('toastGen',js);self.assertIn('#toast.toast-instant{transition:none!important}',css)
  self.assertIn('max-width:calc(100vw - 24px)!important;overflow:hidden!important',css)
 def test_targeted_quick_sync(self):
  js=(R/'app.js').read_text(encoding='utf-8')
  self.assertIn('function syncQuickAdd(onlyId)',js);self.assertIn('syncQuickAdd(it[0])',js)
  self.assertNotIn('void cb.offsetWidth',js)
 def test_version(self):
  self.assertIn('?v=541',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v541'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
