import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V406(unittest.TestCase):
 def test_search_docks_top_not_middle(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.rindex('v406 owner screenshots'):css.rindex('v541 typing must not scroll')]  # v541 block after it pins preview/tabs for Identity typing
  self.assertIn('position:static!important;top:auto!important',tail)
  self.assertIn('top:calc(8px + env(safe-area-inset-top))!important',tail)
  self.assertNotIn('top:var(--pb-preview-h,340px)!important',tail)
  e2e=(R/'tests/e2e_smoke.py').read_text(encoding='utf-8')
  self.assertIn("0 <= dock['barTop'] <= 24",e2e)
 def test_scroll_captured_before_dock(self):
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn("pbArmSearchHold();tools.classList.add('search-open')",js)
 def test_version(self):
  self.assertIn('?v=541',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v541'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
