#!/usr/bin/env python3
"""v306 Gemini audit verified fixes."""
import base64,hashlib,os,re,sys,unittest
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));sys.path.insert(0,ROOT)
import build_data
def read(n):
 with open(os.path.join(ROOT,n),encoding='utf-8') as f:return f.read()
def hashes(html,tag):
 return ['sha256-'+base64.b64encode(hashlib.sha256(m.group(1).encode()).digest()).decode()
  for m in re.finditer(r'<%s[^>]*>(.*?)</%s>'%(tag,tag),html,re.S)]
class V306(unittest.TestCase):
 def test_csp_hashes_match_inline(self):
  for name in ('index.html','404.html'):
   h=read(name)
   for x in hashes(h,'style'):self.assertIn(x,h,name)
   for m in re.finditer(r'<script(?![^>]*src)(?![^>]*ld\+json)[^>]*>(.*?)</script>',h,re.S):
    x='sha256-'+base64.b64encode(hashlib.sha256(m.group(1).encode()).digest()).decode()
    self.assertIn(x,h,name)
   self.assertNotIn("script-src 'self' 'unsafe-inline'",h)
 def test_badge_hue_chromatic_beats_white(self):
  # Gold Star shape: white 85.8%, yellow 8%
  entry=[['x',0,0,0,0,0,0,0,0,0,0,0],0,'fp']
  # build totals via real sidecar sample if present
  import json
  items=json.load(open(os.path.join(ROOT,'data/items.json'),encoding='utf-8'))['items']
  gold=next(i for i in items if i[0]=='450')
  self.assertNotEqual(gold[7],9)  # not white
 def test_seo_cap_and_csp(self):
  h=read('categories/banner.html')
  self.assertIn('prefers-reduced-data',h);self.assertIn("connect-src 'none'",h)
  self.assertNotIn('blob:',h.split('Content-Security-Policy')[1].split('>')[0])
 def test_sw_cross_version_guard(self):
  self.assertIn(r"app\.js\?v=",read('sw.js'))
 def test_boot_parse_before_render(self):
  js=read('assets/app-views.js')
  self.assertIn('applyHash(true)',js);self.assertIn('TYPE_SLUGS',js)
 def test_view_switching_specificity(self):
  css=read('assets/styles-views.css')
  self.assertIn('html[data-liquid-glass] body.view-switching .pb-bar',css)
  self.assertNotIn('body[data-view="profile"] .topbar{background:#0a0a0c!important}',css)
 def test_weserv_timed_breaker(self):
  js=read('app.js');self.assertIn('weservDownUntil',js);self.assertIn("addEventListener('online'",js)
if __name__=='__main__':unittest.main()
