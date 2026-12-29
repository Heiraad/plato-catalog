import re
import unittest
from pathlib import Path
R=Path(__file__).resolve().parents[1]
class V355(unittest.TestCase):
 def test_avatar_editor_icon_labels_and_zoom_percent(self):
  html=(R/'index.html').read_text(encoding='utf-8')
  js=((R/'assets/app-profile.js').read_text(encoding='utf-8')+(R/'assets/app-views.js').read_text(encoding='utf-8'))
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertEqual(html.count('avatar-tool-icon'),8)
  for key in ['rotateLeft','rotateRight','flipHorizontal','flipVertical','reset','cancel','apply']:
   self.assertIn(f'<span data-i18n="{key}">',html)
  self.assertIn('id="avatarZoomValue"',html);self.assertIn('>100%</output>',html)
  self.assertIn("fmt(Math.round(e.zoom*100))+'%'",js)
  self.assertIn('grid-template-columns:auto 1fr 52px',css)
 def test_version(self):
  self.assertRegex((R/'index.html').read_text(encoding='utf-8'),r'\?h=[0-9a-f]{16}')
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
