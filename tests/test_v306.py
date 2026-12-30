#!/usr/bin/env python3
"""v306 Gemini audit verified fixes."""
import base64,hashlib,os,sys,unittest
from html.parser import HTMLParser
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));sys.path.insert(0,ROOT)
import build_data
def read(n):
 with open(os.path.join(ROOT,n),encoding='utf-8') as f:s=f.read()
 if n=='assets/app-views.js':
  with open(os.path.join(ROOT,'assets/app-profile.js'),encoding='utf-8') as f:s+=f.read()
 if n=='assets/styles-views.css':
  with open(os.path.join(ROOT,'assets/styles-profile.css'),encoding='utf-8') as f:s+=f.read()
 return s
class Inline(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=False);self.blocks=[];self.current=None
 def handle_starttag(self,tag,attrs):
  attrs=dict(attrs)
  if tag in ('script','style') and 'src' not in attrs and attrs.get('type')!='application/ld+json':
   self.current=[tag,'']
 def handle_data(self,data):
  if self.current is not None:self.current[1]+=data
 def handle_endtag(self,tag):
  if self.current is not None and self.current[0]==tag:
   self.blocks.append(tuple(self.current));self.current=None
def inline_blocks(html):
 parser=Inline();parser.feed(html);parser.close();return parser.blocks
def hashes(html,tag):
 return ['sha256-'+base64.b64encode(hashlib.sha256(body.encode()).digest()).decode()
  for name,body in inline_blocks(html) if name==tag]
class V306(unittest.TestCase):
 def test_csp_hashes_match_inline(self):
  for name in ('index.html','404.html'):
   h=read(name)
   for x in hashes(h,'style'):self.assertIn(x,h,name)
   for x in hashes(h,'script'):self.assertIn(x,h,name)
   self.assertNotIn("script-src 'self' 'unsafe-inline'",h)
 def test_badge_hue_chromatic_beats_white(self):
  # Gold Star shape: white 85.8%, yellow 8%
  entry=[['x',0,0,0,0,0,0,0,0,0,0,0],0,'fp']
  # build totals via real sidecar sample if present
  import json
  with open(os.path.join(ROOT,'data/items.json'),encoding='utf-8') as f:items=json.load(f)['items']
  gold=next(i for i in items if i[0]=='450')
  self.assertNotEqual(gold[7],9)  # not white
 def test_seo_cap_and_csp(self):
  h=read('categories/banner.html')
  self.assertIn('prefers-reduced-data',h);self.assertIn("connect-src https://cloudflareinsights.com",h)
  self.assertNotIn('blob:',h.split('Content-Security-Policy')[1].split('>')[0])
 def test_sw_cross_version_guard(self):
  self.assertIn("bodyOk('index.html',r)",read('sw.js'))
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
