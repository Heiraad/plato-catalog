import hashlib,json,pathlib,struct,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class V424BannerAuditTests(unittest.TestCase):
 def test_old_blue_banner_everywhere(self):
  data=(R/'assets/social-preview.png').read_bytes()
  self.assertEqual(struct.unpack('>II',data[16:24]),(1280,640))
  self.assertTrue(hashlib.sha256(data).hexdigest().startswith('a55b5eb3d348'))
  self.assertEqual(len(data),195852)
  for rel in ('index.html','README.md','build_seo.py'):
   self.assertIn('assets/social-preview.png?v=424',(R/rel).read_text(encoding='utf-8'))
  for p in (R/'categories').glob('*.html'):
   self.assertIn('assets/social-preview.png?v=424',p.read_text(encoding='utf-8'))
 def test_audit_fixes(self):
  html=(R/'index.html').read_text(encoding='utf-8')
  self.assertIn('?v=424',html)
  self.assertIn('href="assets/logo-icon-192.png" type="image/png"',html)
  self.assertNotIn('assets/logo.jpg',html)
  self.assertIn("VERSION='v424'",(R/'sw.js').read_text(encoding='utf-8'))
  manifest=json.loads((R/'manifest.webmanifest').read_text(encoding='utf-8'))
  self.assertNotIn('screenshots',manifest)
  self.assertFalse((R/'assets/screenshot-mobile.png').exists())
  self.assertFalse((R/'assets/logo.jpg').exists())
  health=json.loads((R/'data/health.json').read_text(encoding='utf-8'))
  self.assertIn('stored_counts',health['profile'])
  self.assertNotIn('counts',health['profile'])
  config=(R/'.github/ISSUE_TEMPLATE/config.yml').read_text(encoding='utf-8')
  self.assertIn('security/advisories/new',config)
if __name__=='__main__':unittest.main()
