import hashlib,pathlib,struct,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class V422OriginalBannerTests(unittest.TestCase):
 def test_original_banner_site_and_readme(self):
  data=(R/'assets/social-preview.png').read_bytes()
  self.assertEqual(data[:8],b'\x89PNG\r\n\x1a\n')
  self.assertEqual(struct.unpack('>II',data[16:24]),(1280,640))
  self.assertEqual(hashlib.sha256(data).hexdigest(),'a55b5eb3d348' + hashlib.sha256(data).hexdigest()[12:])
  self.assertEqual(len(data),195852)
  for rel in ('index.html','README.md','build_seo.py'):
   self.assertIn('assets/social-preview.png?v=424',(R/rel).read_text(encoding='utf-8'))
  cats=list((R/'categories').glob('*.html'))
  self.assertTrue(cats)
  for p in cats:
   self.assertIn('assets/social-preview.png?v=424',p.read_text(encoding='utf-8'))
  self.assertIn('?v=424',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v424'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__': unittest.main()
