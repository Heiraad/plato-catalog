import re
import hashlib,pathlib,struct,unittest
R=pathlib.Path(__file__).resolve().parent.parent
# Centered v418 icon: artwork bbox margins L110 R109 T70 B75 on 512
# (was L103 R116 T83 B61, left and low), slight optical lift.
CENTERED_SHA='2fcdf6a702630693d30bd9658cf7d23d88ca320c01a0a8b20c66beed8d4192ef'
class V418IconCenterTests(unittest.TestCase):
 def test_app_icon_optical_center(self):
  html=(R/'index.html').read_text(encoding='utf-8')
  self.assertRegex(html,r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
  for name in ['assets/logo-icon.png','assets/logo-maskable-512.png']:
   data=(R/name).read_bytes()
   self.assertEqual(struct.unpack('>II',data[16:24]),(512,512),name)
   self.assertEqual(hashlib.sha256(data).hexdigest(),CENTERED_SHA,name)
if __name__=='__main__': unittest.main()
