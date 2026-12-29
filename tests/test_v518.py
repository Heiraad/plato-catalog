import re
import pathlib,unittest,hashlib,base64,re
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V518Tests(unittest.TestCase):
 def test_boot_header_localized_before_paint(self):
  html=read('index.html')
  # Inline script right after </header> localizes visible shell in the
  # stored language before deferred app.js runs (no EN ghost in FA).
  self.assertIn("کاتالوگ",html.split('</header>')[1].split('<div id="offlineBar"')[0])
  self.assertIn("ایونت ها",html.split('</header>')[1].split('<div id="offlineBar"')[0])
  self.assertIn("جستجوی {n} آیتم…",html)
  self.assertIn("lang-code",html.split('</header>')[1].split('<div id="offlineBar"')[0])
 def test_catalog_shell_hidden_until_ready_all_widths(self):
  css=read('styles.css')
  # Rule must not be trapped inside the desktop media query: mobile
  # refresh painted empty layout + footer nav mid-page, then jumped.
  self.assertIn('html[data-boot-view] body[data-view="catalog"]:not(.data-ready) .layout,html[data-boot-view] body[data-view="catalog"]:not(.data-ready) #categoryNav,html[data-boot-view] body[data-view="catalog"]:not(.data-ready) .site-footer{visibility:hidden}',css)
  self.assertIn(':has(#loadError:not([hidden])) .layout',css)
 def test_csp_hashes_match_inline_scripts(self):
  html=read('index.html')
  csp=re.search(r'Content-Security-Policy" content="([^"]+)"',html).group(1)
  for body in re.findall(r'<script\s*>(.*?)</script\s*>',html,re.S|re.I):
   h=base64.b64encode(hashlib.sha256(body.encode()).digest()).decode()
   self.assertIn(f"'sha256-{h}'",csp)
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'));self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}');self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
if __name__=='__main__':unittest.main()
