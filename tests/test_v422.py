import hashlib,pathlib,struct,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class V422OriginalBannerTests(unittest.TestCase):
 def test_original_banner_site_and_readme(self):
  data=(R/'assets/social-preview.png').read_bytes()
  self.assertEqual(data[:8],b'\x89PNG\r\n\x1a\n')
  self.assertEqual(struct.unpack('>II',data[16:24]),(1280,640))
  self.assertEqual(hashlib.sha256(data).hexdigest(),'e163c4eb241f213ed15ff95f494a5c0d46cd3a23b26af8005fcfa68f93946b53')
  self.assertLess(len(data),70000)
  for rel in ('index.html','README.md','build_seo.py'):
   self.assertIn('assets/social-preview.png?v=422',(R/rel).read_text(encoding='utf-8'))
  cats=list((R/'categories').glob('*.html'))
  self.assertTrue(cats)
  for p in cats:
   self.assertIn('assets/social-preview.png?v=422',p.read_text(encoding='utf-8'))
  self.assertIn('?v=422',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v422'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__': unittest.main()
