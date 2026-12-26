import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V375(unittest.TestCase):
 def test_avatar_editor_download_button(self):
  html=(R/'index.html').read_text(encoding='utf-8')
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  app=(R/'app.js').read_text(encoding='utf-8')
  self.assertIn('id="avatarDownload"',html)
  self.assertIn('data-i18n="downloadPicture"',html)
  self.assertIn('avatar-tool-icon',html)
  self.assertIn('function avatarEditorCanvas(size)',js)
  self.assertIn('avatarEditorCanvas(1024)',js)
  self.assertIn("a.download='plato-avatar.png'",js)
  self.assertIn("$('#avatarDownload').addEventListener('click',downloadAvatarEditor)",js)
  self.assertEqual(app.count('downloadPicture:'),5)
  self.assertEqual(app.count('avatarDownloaded:'),5)
 def test_version(self):
  self.assertIn('?v=562',(R/'index.html').read_text(encoding='utf-8'))
  self.assertIn("VERSION='v562'",(R/'sw.js').read_text(encoding='utf-8'))
if __name__=='__main__':unittest.main()
