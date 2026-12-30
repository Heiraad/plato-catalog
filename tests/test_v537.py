import re
import pathlib,unittest,subprocess
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V537Tests(unittest.TestCase):
 def test_g5_validator_behavior(self):
  script="""
const fs=require('fs');
const load=p=>JSON.parse(fs.readFileSync(p,'utf8'));
/* SW shape validator */
const sw=fs.readFileSync('sw.js','utf8');
eval(sw.slice(sw.indexOf('const SHAPE_MARK'),sw.indexOf('const trimLocks')).replace(/^const (\\w+)=/gm,'globalThis.$1='));
/* app validator (same bounds, throws) */
const app=fs.readFileSync('app.js','utf8');
eval(app.slice(app.indexOf('const SAFE_URI_RE'),app.indexOf('/* One cached formatter')).replace(/^const (\\w+)=/gm,'globalThis.$1='));
const items=load('data/items.json');
if(!dataShapeOk('data/items.json',items))process.exit(2);
if(validateItemsData(JSON.parse(JSON.stringify(items)))!==true)process.exit(3);
const badItems=[
 d=>d.meta.image_base='https://evil.example/',
 d=>d.meta.audio_base='https://profile.platocdn.com/',
 d=>d.meta.coins+=1,d=>d.meta.pips+=1,d=>d.meta.dual+=1,d=>d.meta.animated+=1,
 d=>d.meta.visual_unknown=1,d=>d.meta.images_missing=1,
 d=>{const k=Object.keys(d.meta.discounts)[0];d.meta.discounts[k]=[1,0]},
 d=>{const k=Object.keys(d.meta.discounts)[0];d.meta.discounts[k]=['x',0]},
 d=>d.meta.discounts['999999999']=[5000,0],
 d=>{const k=Object.keys(d.meta.price999)[0];d.meta.price999[k]='free'},
 d=>{const k=Object.keys(d.meta.bundleParents)[0];d.meta.bundleParents[k]=d.items[0][0]},
 d=>{const k=Object.keys(d.meta.bundleParents)[0];delete d.meta.price999[k]},
];
for(const f of badItems){const c=JSON.parse(JSON.stringify(items));f(c);
 if(dataShapeOk('data/items.json',c)){console.error('sw accepted bad items');process.exit(4)}
 let threw=false;try{validateItemsData(c)}catch{threw=true}
 if(!threw){console.error('app accepted bad items');process.exit(5)}}
const bads=[
 ['data/events.json',{releaseHourUtc:24,events:[{title:'x',date:'2027-01-06'}]}],
 ['data/events.json',{events:[{title:'x',date:'2027-02-30'}]}],
 ['data/events.json',{events:[{title:'x'.repeat(201),date:'2027-01-06'}]}],
 ['data/profile-assets.json',{banner:{1:'../evil.webp'},frame:{},bubble:{},badge:{}}],
 ['data/profile-assets.json',{banner:{},frame:{1:['a.webp','../x']},bubble:{},badge:{}}],
 ['data/profile-assets.json',{banner:{},frame:{},bubble:{1:['a.png','b.webp','red']},badge:{}}],
 ['data/profile-assets.json',{banner:{x:'a.webp'},frame:{},bubble:{},badge:{}}],
 ['data/id-colors.json',[['Red','#ff0000','extra']]],
 ['data/details/00.json',{1:['x'.repeat(4001)]}],
 ['data/details/00.json',{1:['info',[['a','../evil.mp3']]]}],
 ['data/details/00.json',{1:['info',[]]}],
 ['data/details/00.json',{x:'info'}],
 ['manifest.webmanifest',{name:'PlatoDex',icons:[{src:'https://evil.example/i.png'}]}],
 ['manifest.webmanifest',{name:'PlatoDex',icons:[{src:'../i.png'}]}],
];
for(const [path,d] of bads)
 if(dataShapeOk(path,d)){console.error('bad accepted',path,JSON.stringify(d).slice(0,80));process.exit(6)}
const goods=['data/events.json','data/profile-assets.json','data/id-colors.json',
 'data/details.json','data/details/00.json','manifest.webmanifest'];
for(const f of goods)if(!dataShapeOk(f,load(f))){console.error('good rejected',f);process.exit(7)}
console.log('VALIDATOR-OK')"""
  r=subprocess.run(['node','-e',script],cwd=R,capture_output=True,text=True)
  self.assertIn('VALIDATOR-OK',r.stdout,r.stdout+r.stderr)
 def test_g6_png_parallel(self):
  v=read('assets/app-views.js')
  self.assertIn('const loadsP=Promise.all([',v)
  self.assertIn('const [bannerIm,frameIm,avatarIm,sim,badgeIm,miniIm,bubbleIm,coinIm,pipIm]=await loadsP;',v)
  self.assertNotIn("await need('banner'",v)
  self.assertNotIn('await drawAvatar()',v)
  # missing-layer priority preserved: banner before frame before avatar
  self.assertLess(v.index("missing=t('banner')"),v.index("missing=t('frame')"))
  self.assertLess(v.index("missing=t('frame')"),v.index("missing=snapAvatar?t('uploadAvatar')"))
 def test_g6_preview_buttons(self):
  h,v=read('index.html'),read('assets/app-views.js')
  for frag in ['id="pbBanner" role="button" tabindex="0"','id="pbFrame" role="button" tabindex="0"',
               'id="pbName" dir="auto" role="button" tabindex="0"',
               'id="pbStars" data-count="0" role="button" tabindex="0"',
               'id="pbBadgeArt" role="button" tabindex="0"',
               'id="pbBubble" role="button" tabindex="0"']:
   self.assertIn(frag,h)
  self.assertIn("e.key==='Enter'||e.key===' '",v)
 def test_g6_modal_inert(self):
  js=read('app.js')
  self.assertIn("document.querySelectorAll('.skip-link,#backTop,#installPrompt,#langMenu')",js)
  self.assertIn('#reportCenter,.skip-link,#backTop,#installPrompt,#langMenu,#toast',js)
  self.assertIn('inerted.forEach(el=>el.removeAttribute(\'inert\'));syncDialogInert();',js)
  self.assertIn("const dc=$('#darkConfirm')",js)
 def test_g6_fa_note_time(self):
  js,v=read('app.js'),read('assets/app-views.js')
  self.assertIn('({time} به وقت تهران)',js)
  self.assertNotIn('۲۰:۳۰ به وقت تهران',js)
  self.assertIn("esc(t('eventsNote',{tz,time}))",v)
 def test_g4_one_liners(self):
  js,v=read('app.js'),read('assets/app-views.js')
  self.assertIn('el.tabIndex>=0&&!el.hidden&&(el.offsetParent!==null||el.getClientRects().length)',v)
  self.assertIn("seek.setAttribute('aria-valuetext',time.textContent)",js)
  self.assertIn("||!!($('#darkConfirm')&&!$('#darkConfirm').hidden); /* v537 G4",v)
  self.assertIn('ta.readOnly=true',v)
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'))
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
  self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  self.assertIn('v537: audit G4/G5/G6',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
