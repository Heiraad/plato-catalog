import re
import pathlib,unittest
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V528Tests(unittest.TestCase):
 def test_image_dedupe_and_anim_cap(self):
  app=read('app.js');views=read('assets/app-views.js');html=read('index.html')
  # F4 animated cap: card/picker animated thumbs w<=288 q70, frames kept
  self.assertIn("const weservAnim=(url,w=360)=>weservDown()?url:weserv(url,Math.min(w,288),70)+'&n=-1';",app)
  # thumbUrl/v443 path and first-row priority unchanged
  self.assertIn("const thumbUrl=(it,w=360)=>hypeIcon(it)||(it[8]?weservAnim(imgUrl(it),w):weserv(imgUrl(it),w));",app)
  self.assertIn("const prioN=newWeekVisible?(innerWidth>860?6:2):(innerWidth>860?12:6);",app)
  self.assertIn("fresh.slice(0,16).forEach((it,i)=>frag.appendChild(card(it,i<4)))",app)
  # preload pumps skip URLs a DOM img already owns, at queue and dequeue
  self.assertIn("function domImageUrls()",app)
  self.assertIn("if(!pdxPreloadSeen.has(url)&&!inDom.has(url))pdxPreloadQueue.push(url);",app)
  self.assertIn("if(pdxPreloadSeen.has(url)||domImageUrls().has(url))continue;",app)
  self.assertIn("if(!pbPreloadSeen.has(url)&&!inDom.has(url))pbPreloadQueue.push(url);",views)
  self.assertIn("if(pbPreloadSeen.has(url)||domImageUrls().has(url))continue;",views)
  # one shared animated preload per URL+CORS mode, CORS mode matched
  self.assertIn("const animPreloadByKey=new Map();",app)
  self.assertIn("const key=target+'|'+(img.crossOrigin||'');",app)
  self.assertIn("if(img.crossOrigin)im.crossOrigin=img.crossOrigin;",app)
  self.assertIn("entry.waiters.add(img);animPreloads.set(img,entry);",app)
  # hidden install prompt icon deferred until the prompt shows
  self.assertIn('<img class="install-prompt-icon" data-src="assets/logo-icon-192.png"',html)
  self.assertIn("icon.src=icon.dataset.src;",app)
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'))
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
  self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  self.assertIn('v528: image dedupe',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
