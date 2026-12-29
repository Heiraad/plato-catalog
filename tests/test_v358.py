import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V358(unittest.TestCase):
 def test_original_retained_for_reedit(self):
  app=(R/'app.js').read_text(encoding='utf-8');views=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('pbAvatarSourceBlob=null',app);self.assertIn("idbSet('avatar-source',pbAvatarSourceBlob)",app);self.assertIn("idbGet('avatar-source')",app)
  self.assertIn('setPbAvatar(data,null,e.file)',views);self.assertIn('pbAvatarSourceBlob=e.file',views)
  self.assertIn('pbAvatarSourceBlob||pbAvatarBlob||dataUrlToBlob(pbAvatar)',views)
  self.assertNotIn('fetch(pbAvatar)',views)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
