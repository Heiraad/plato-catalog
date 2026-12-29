import re
import json, pathlib, unittest
R=pathlib.Path(__file__).resolve().parent.parent
class V410AuditTests(unittest.TestCase):
 def test_keyboard_and_modals(self):
  app=(R/'app.js').read_text(encoding='utf-8'); views=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn("if(e.target.closest('button'))return;setPbTab(row.dataset.summarySlot)",views)  # v530: clear button never hijacked, no nested interactive
  self.assertIn('aria-labelledby="darkConfirmMsg"',app)
  self.assertIn("e.key==='Escape'",app)
  self.assertIn("!$('#avatarEditor')?.hidden",app)
  self.assertIn('menuitemradio',views); self.assertIn('aria-checked',views)
 def test_ram_and_banner_guard(self):
  app=(R/'app.js').read_text(encoding='utf-8'); views=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn("state.view==='profile'&&!document.hidden",app)
  self.assertIn('...pbRedoStack',views)
  self.assertIn("edImg.removeAttribute('src')",views)
  self.assertIn('await idbSet(\'avatar-source\'',app)
 def test_health_invariants(self):
  items=json.loads((R/'data/items.json').read_text(encoding='utf-8'))
  health=json.loads((R/'data/health.json').read_text(encoding='utf-8'))
  self.assertTrue(items['meta']['source_fingerprint'])
  self.assertEqual(items['meta']['source_fingerprint'],health['catalog']['source_fingerprint'])
  self.assertIn('profile',health); self.assertTrue(health['profile']['fingerprint'])
 def test_404_and_version(self):
  self.assertIn('location.search + location.hash',(R/'404.html').read_text(encoding='utf-8'))
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__': unittest.main()
