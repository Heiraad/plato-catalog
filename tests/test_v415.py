import re
import hashlib,pathlib,struct,unittest
R=pathlib.Path(__file__).resolve().parent.parent
class V415BannerInstallPromptTests(unittest.TestCase):
 def test_improved_banner_applied(self):
  data=(R/'assets/social-preview.png').read_bytes()
  self.assertEqual(data[:8],b'\x89PNG\r\n\x1a\n')
  self.assertEqual(struct.unpack('>II',data[16:24]),(1280,640))
  self.assertLess(len(data),250000)  # v424 restored the old blue banner (195,852 bytes)
  html=(R/'index.html').read_text(encoding='utf-8')
  self.assertIn('assets/social-preview.png',html);self.assertRegex(html,r'\?h=[0-9a-f]{16}')
  self.assertIn('<h1>Plato<span class="brand-dex">Dex</span></h1>',html)
  self.assertIn('.brand-dex', ((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8')))
 def test_install_prompt_swipe_down_session_dismissal(self):
  html=(R/'index.html').read_text(encoding='utf-8')
  js=(R/'app.js').read_text(encoding='utf-8')
  css=((R/'assets/styles-profile.css').read_text(encoding='utf-8')+(R/'assets/styles-views.css').read_text(encoding='utf-8'))
  self.assertIn('id="installPrompt"',html)
  self.assertIn("addEventListener('beforeinstallprompt'",js)
  self.assertIn("sessionStorage.setItem(INSTALL_DISMISS_KEY,'1')",js)
  self.assertIn('dy>=56',js);self.assertIn('hideInstallPrompt(true)',js)
  self.assertRegex((R/'sw.js').read_text(encoding='utf-8'),r"VERSION='v\d+'")
  self.assertIn('.install-prompt',css);self.assertIn('touch-action:none',css)
  for lang in ('en','fa','es','fr','ar'):
   self.assertIn(f'I18N.{lang},{{installText:',js)
if __name__=='__main__': unittest.main()
