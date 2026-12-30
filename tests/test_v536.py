import re
import pathlib,unittest,subprocess
R=pathlib.Path(__file__).resolve().parent.parent
def read(p):
 s=(R/p).read_text(encoding='utf-8')
 return (R/'assets/app-profile.js').read_text(encoding='utf-8')+s if p=='assets/app-views.js' else (R/'assets/styles-profile.css').read_text(encoding='utf-8')+s if p=='assets/styles-views.css' else s
class V536Tests(unittest.TestCase):
 def test_g2_sw_shape_behavior(self):
  script="""
const fs=require('fs');const src=fs.readFileSync('sw.js','utf8');
eval(src.slice(src.indexOf('const SHAPE_MARK'),src.indexOf('const trimLocks')).replace(/^const (\\w+)=/gm,'globalThis.$1='));
const resp=(d,headers)=>new Response(typeof d==='string'?d:JSON.stringify(d),
 {headers:Object.assign({'content-type':'application/json'},headers||{})});
const load=p=>JSON.parse(fs.readFileSync(p,'utf8'));
(async()=>{
 const good=[['data/items.json','/plato-catalog/data/items.json'],
  ['data/events.json','data/events.json'],
  ['data/profile-assets.json','data/profile-assets.json'],
  ['data/id-colors.json','data/id-colors.json'],
  ['data/details.json','data/details.json'],
  ['data/details/00.json','/plato-catalog/data/details/00.json'],
  ['manifest.webmanifest','manifest.webmanifest']];
 for(const [file,path] of good)
  if(!await shapeOk(path,resp(load(file)))){console.error('good rejected',file);process.exit(2)}
 const items=load('data/items.json');
 const badItems=[d=>d.meta.count=1,d=>d.items[0][2]=99,d=>d.items[1][0]=d.items[0][0],
  d=>d.items[0][6]='https://evil/x.webp',d=>{d.items[0].push(1);d.items[0][4]=1}];
 for(const f of badItems){const c=JSON.parse(JSON.stringify(items));f(c);
  if(await shapeOk('data/items.json',resp(c))){console.error('bad items accepted');process.exit(3)}}
 const bads=[['data/events.json',{events:'nope'}],
  ['data/events.json',{events:[{title:'x',date:'soon'}]}],
  ['data/profile-assets.json',{banner:{},frame:{},bubble:{}}],
  ['data/profile-assets.json',{}],
  ['data/id-colors.json',[]],
  ['data/id-colors.json',[['Red','red']]],
  ['data/details/00.json',{1:42}],
  ['data/details.json',[1,2]],
  ['manifest.webmanifest',{name:'PlatoDex'}],
  ['data/health.json','error'],
  ['data/items.json',{error:'offline'}]];
 for(const [path,d] of bads)
  if(await shapeOk(path,resp(d))){console.error('bad accepted',path,JSON.stringify(d));process.exit(4)}
 if(await shapeOk('data/items.json',resp('not json{')))process.exit(5);
 /* mark: trusted only read back from cache, never from network */
 const m=await marked(resp(load('data/events.json')));
 if(m.headers.get(SHAPE_MARK)!=='1')process.exit(6);
 if(!await shapeOk('data/events.json',m,true))process.exit(7);
 const forged=resp({events:'nope'},{[SHAPE_MARK]:'1'});
 if(await shapeOk('data/events.json',forged))process.exit(8); /* network: no trust */
 if(!await shapeOk('data/events.json',forged,true))process.exit(9);
 if(!await shapeOk('assets/fonts/inter-latin.woff2',resp('x')))process.exit(10);
 console.log('SHAPE-OK')})().catch(e=>{console.error(e);process.exit(1)})"""
  r=subprocess.run(['node','-e',script],cwd=R,capture_output=True,text=True)
  self.assertIn('SHAPE-OK',r.stdout,r.stdout+r.stderr)
 def test_g2_sw_wiring(self):
  sw=read('sw.js')
  # install: soft items/manifest, valid-old fallback, no store when invalid
  self.assertIn("const soft=u==='data/items.json'||u==='manifest.webmanifest'",sw)
  self.assertIn("if(!r.ok||!expectedType(u,r)||!(await shapeOk(u,r))||!(await bodyOk(u,r))){",sw)
  self.assertIn("for(const [u,r] of staged)if(r)await cache.put(u,r);",sw)
  # preserve/warm + generic manifest store/revalidate shape-checked
  self.assertIn("if(old&&expectedType(u,old)&&await shapeOk(u,old,true)&&await bodyOk(u,old))",sw)
  self.assertIn("if(!r.ok||!expectedType(u,r)||!(await shapeOk(u,r))||!(await bodyOk(u,r)))throw new Error(r.status);",sw)
  self.assertIn("&&await shapeOk(rel,r)&&await bodyOk(rel,r)){ /* v536 G2 + v664 hash verify */",sw)
  # data(): invalid legacy evicted everywhere, invalid network never stored
  self.assertIn("if((cached&&!hit)||(hit&&!(await shapeOk(key.pathname,hit,true)))){",sw)
  self.assertIn("await (await caches.open(name)).delete(key.href).catch(()=>{});",sw)
  self.assertIn("else{netShapeInvalid=true;await markLegacy();}",sw)
  self.assertIn("if(hit&&(!(r.ok&&isJson(r))||netShapeInvalid))return hit;",sw)
  self.assertNotIn("cache.put(key.href,r.clone())",sw)
 def test_g3_cart_alias_behavior(self):
  script="""
const fs=require('fs');const src=fs.readFileSync('app.js','utf8');
let stored=['888002','888001','888020','888004','123'];
const arrStore=()=>stored.slice();
const store={set:(k,v)=>{stored=v.slice();return true}};
const CART_MAX=200;let cart=[];let cartSet=new Set();
const refreshCartSet=()=>{cartSet=new Set(cart)};
eval(src.slice(src.indexOf('const ITEM_ALIASES'),src.indexOf('let cart=')).replace(/^const (\\w+)=/gm,'globalThis.$1='));
eval(src.match(/function latestCart\\(\\)\\{[^}]*\\}/)[0]);
eval(src.match(/function saveCart\\(\\)\\{[^}]*\\}/)[0]);
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
/* storage re-read: alias+canonical collapse, share export canonical */
if(!eq(latestCart(),['888001','888003','123'])){console.error(latestCart());process.exit(2)}
if(latestCart().join(',').includes('888002'))process.exit(3);
/* save choke point: hand-built alias cart persists canonical+deduped */
cart=['888002','888001','888004','888006'];
if(!saveCart()||!eq(stored,['888001','888003','888005'])||!eq(cart,stored)){
 console.error(stored,cart);process.exit(4)}
if(!cartSet.has('888001')||cartSet.has('888002'))process.exit(5);
console.log('CART-ALIAS-OK')"""
  r=subprocess.run(['node','-e',script],cwd=R,capture_output=True,text=True)
  self.assertIn('CART-ALIAS-OK',r.stdout,r.stdout+r.stderr)
 def test_g3_cart_wiring(self):
  js,views=read('app.js'),read('assets/app-views.js')
  self.assertIn("arrStore('plato-cart').map(canonicalId)",js)  # latestCart + first load
  self.assertIn("cart=[...new Set(cart.map(canonicalId))].slice(0,CART_MAX);refreshCartSet();",js)
  self.assertIn(".filter(id=>id&&byId.has(id)).map(canonicalId)",views)  # profile-set add
  self.assertIn("const valid=parts.map(canonicalId).filter(id=>byId.has(id));",js)  # hash import kept
 def test_version(self):
  self.assertIn('platodex-version',read('app.js'))
  self.assertRegex(read('index.html'),r'\?h=[0-9a-f]{16}')
  self.assertRegex(read('sw.js'),r"VERSION='v\d+'")
  self.assertIn('v536: audit G2/G3',read('CHANGELOG.md'))
if __name__=='__main__':unittest.main()
