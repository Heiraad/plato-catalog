import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V352(unittest.TestCase):
 def test_limits_counters_and_all_paths(self):
  html=(R/'index.html').read_text(encoding='utf-8')
  app=(R/'app.js').read_text(encoding='utf-8')
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('PB_USERNAME_MAX=12,PB_BIO_MAX=150',app)
  self.assertNotIn('maxlength="12"',html);self.assertIn('0/12',html)  # v425: no UTF-16 maxlength, JS grapheme cap only
  self.assertNotIn('maxlength="150"',html);self.assertIn('0/150',html)
  self.assertIn('Intl.Segmenter',app)
  for s in ['pbClip(pbCleanText(o.bio),PB_BIO_MAX)','pbClip(pbCleanText(v),PB_USERNAME_MAX)']:
   self.assertIn(s,app)
  for s in ['pbClip(pbUser,PB_USERNAME_MAX)','pbClip(profile.bio,PB_BIO_MAX)',"pbClip(pbCleanText(q.get('user')),PB_USERNAME_MAX)","pbClip(pbCleanText(q.get('bio')),PB_BIO_MAX)",'snapUser=pbClip(pbUser,PB_USERNAME_MAX)','bio:pbClip(profile.bio,PB_BIO_MAX)']:
   self.assertIn(s,js)
  self.assertNotIn('.slice(0,24)',app+js);self.assertNotIn('.slice(0,80)',app+js)
 def test_version(self):
  self.assertIn('?v=547',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v547'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
