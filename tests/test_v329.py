import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V329(unittest.TestCase):
 def test_toast_cleared_on_leave(self):
  js=(R/'app.js').read_text(encoding='utf-8')
  views=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  # hideToast clears both timers and the action
  hide=js[js.index('function finishToast('):js.index('function toast(')]  # v513: finishToast owns class/content clearing
  self.assertIn('clearTimeout(toastTimer)',hide)
  self.assertIn('clearTimeout(toastClearTimer)',hide)
  self.assertIn("classList.remove('show','has-action','toast-leaving','toast-oneline')",hide)
  for fn in ('function openDrawer','function closeCartUI','function closeCart'):
   seg=js[js.index(fn):js.index(fn)+220]
   self.assertIn('hideToast()',seg,fn)
  seg=views[views.index('function switchView'):views.index('function switchView')+700]
  self.assertIn('hideToast()',seg)
 def test_coin_then_pips_everywhere(self):
  for f in ('app.js','assets/app-views.js'):
   s=(R/f).read_text(encoding='utf-8')
   # every coin.png mention that pairs with pip.png comes first
   import re
   for m in re.finditer(r'coin\.png.{0,120}?pip\.png|pip\.png.{0,120}?coin\.png',s):
    self.assertTrue(m.group(0).startswith('coin.png'),(f,m.group(0)[:60]))
  views=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn("""assets/coin.png" alt=""> ${fmt(c)} ${t('coins')} · <img class="curIcon" src="assets/pip.png" alt=""> ${fmt(p)} ${t('pips')}""",views)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
