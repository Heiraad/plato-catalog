import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V348(unittest.TestCase):
 def test_frame_proportional_avatar_previous(self):
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  tail=css[css.index('/* v354 Plato screenshot proportions'):]
  self.assertIn('width:37.52cqw!important;height:37.52cqw!important',tail)
  self.assertIn('margin-top:-18.76cqw!important;margin-bottom:0.31cqw!important',tail)
  self.assertIn('#view-profile .pb2-avatarImg{width:69.65%!important;height:69.65%!important}',tail)
  self.assertAlmostEqual(26.61*112/78,38.21,places=2)
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  self.assertIn('W*0.3752',js);self.assertIn('W*0.2613',js)
 def test_accordion_wrapper_and_editor(self):
  html=(R/'index.html').read_text(encoding='utf-8')
  self.assertEqual(html.count('class="pb-pop-inner"'),2)
  for x in ['avatarEditor','avatarStage','avatarZoom','avatarRotateLeft','avatarRotateRight','avatarFlipH','avatarFlipV','avatarReset','avatarKeepGif','avatarApply','pbAvatarEdit']:
   self.assertIn(x,html)
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  for x in ['openAvatarEditor','applyAvatarEditor','setPbAvatarBlob(e.file)','pointermove','wheel','flipX','flipY']:
   self.assertIn(x,js)
  app=(R/'app.js').read_text(encoding='utf-8')
  for lang in ['en','fa','es','fr','ar']:
   self.assertIn(lang+':{',app)
  self.assertEqual(app.count('keepGif:'),5)
 def test_version(self):
  self.assertIn('?v=545',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v545'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
