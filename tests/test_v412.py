import re
import hashlib,json,pathlib,struct,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def png_size(p):
 d=p.read_bytes(); assert d[:8]==b'\x89PNG\r\n\x1a\n'; return struct.unpack('>II',d[16:24])
class V412IconTests(unittest.TestCase):
 def test_q_app_icons(self):
  self.assertEqual(png_size(R/'assets/logo-icon.png'),(512,512))
  self.assertEqual(png_size(R/'assets/logo-icon-192.png'),(192,192))
  self.assertEqual(png_size(R/'assets/logo-maskable-512.png'),(512,512))
  self.assertEqual(hashlib.sha256((R/'assets/logo-icon.png').read_bytes()).hexdigest(),hashlib.sha256((R/'assets/logo-maskable-512.png').read_bytes()).hexdigest())
  self.assertLess((R/'assets/logo-icon.png').stat().st_size,60000)
  self.assertLess((R/'assets/logo-icon-192.png').stat().st_size,20000)
 def test_manifest_and_version(self):
  m=json.loads((R/'manifest.webmanifest').read_text(encoding='utf-8'))
  self.assertEqual([i['purpose'] for i in m['icons']],['any','any','maskable'])
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__': unittest.main()
