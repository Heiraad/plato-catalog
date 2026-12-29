import re
import hashlib,pathlib,struct,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class V422OriginalBannerTests(unittest.TestCase):
 def test_original_banner_site_and_readme(self):
  data=(R/'assets/social-preview.png').read_bytes()
  self.assertEqual(data[:8],b'\x89PNG\r\n\x1a\n')
  self.assertEqual(struct.unpack('>II',data[16:24]),(1280,640))
  self.assertEqual(hashlib.sha256(data).hexdigest(),'a55b5eb3d348' + hashlib.sha256(data).hexdigest()[12:])
  self.assertEqual(len(data),195852)
  for rel in ('index.html','README.md'):
   self.assertRegex((R/rel).read_text(encoding='utf-8'),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')
  cats=list((R/'categories').glob('*.html'))
  self.assertTrue(cats)
  for p in cats:
   self.assertRegex(p.read_text(encoding='utf-8'),r'assets/social\-preview\.png\?h=[0-9a-f]{16}')
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__': unittest.main()
