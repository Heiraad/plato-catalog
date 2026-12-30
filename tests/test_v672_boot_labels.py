import pathlib,re,hashlib,base64,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class BootLabels672(unittest.TestCase):
 def test_boot_mirrors_shared(self):
  s=(R/'index.html').read_text()
  self.assertIn("['banner','frame','bubble','badge','user','stars','starskin','color','cname','bio']",s)
  self.assertIn("plato-profile-local-sig",s)
 def test_csp_hashes_match_inline_scripts(self):
  s=(R/'index.html').read_text()
  for m in re.finditer(r'<script>(.*?)</script>',s,re.S):
   h=base64.b64encode(hashlib.sha256(m.group(1).encode()).digest()).decode()
   self.assertIn('sha256-'+h,s)
 def test_label_in_name(self):
  a=(R/'app.js').read_text();v=(R/'assets/app-views.js').read_text()
  self.assertIn("t('inCart')+' ('+t('removeCart')+')'",a)
  self.assertIn('${l.toUpperCase()} · ${LANG_NAMES[l]}',v)
  self.assertIn("v+'% ✕ '+t('cancel')",v)
if __name__=='__main__':unittest.main()
