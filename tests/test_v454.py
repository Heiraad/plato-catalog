import re
import pathlib, subprocess, unittest
R = pathlib.Path(__file__).resolve().parent.parent

SW_HARNESS = r"""
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const code=fs.readFileSync(process.argv[1],'utf8');
const ORIGIN='https://heiraad.github.io',SCOPE=ORIGIN+'/plato-catalog/';
const CORE='plato-catalog-'+(code.match(/const VERSION='([^']+)'/)||[])[1];
class Resp{constructor(body,ct){this._blob=(typeof Blob!=='undefined'&&body instanceof Blob)?body:null;
 this._b=this._blob?'':String(body??'');
 if(ct&&typeof ct==='object'){this.status=ct.status??200;this.headers=new Headers(ct.headers||{})}
 else{this.status=200;this.headers=new Headers({'content-type':ct})}
 this.ok=this.status>=200&&this.status<300;this.type='basic';this.redirected=false}
 clone(){const r=new Resp(this._blob||this._b,{status:this.status,headers:Object.fromEntries(this.headers.entries())});return r}
 async text(){return this._blob?await this._blob.text():this._b}
 async json(){return JSON.parse(await this.text())}
 async blob(){return this._blob||new Blob([this._b])}
 static error(){const r=new Resp('','text/plain');r.status=0;r.ok=false;return r}}
const key=u=>typeof u==='string'?new URL(u,SCOPE).href:u.url;
class Cache{constructor(){this.m=new Map()}
 async match(req,opts){let k=key(req);if(this.m.has(k))return this.m.get(k).clone();
   if(opts&&opts.ignoreSearch){const base=k.split('?')[0];for(const [kk,v] of this.m)if(kk.split('?')[0]===base)return v.clone()}return undefined}
 async put(req,res){this.m.set(key(req),res.clone?res.clone():res)}
 async delete(req){return this.m.delete(key(req))} async keys(){return [...this.m.keys()].map(u=>({url:u}))}}
let fetchMode='hang-optional',fetchCalls=[];
const cachesMap=new Map();
const caches={async open(n){if(!cachesMap.has(n))cachesMap.set(n,new Cache());return cachesMap.get(n)},
 async keys(){return [...cachesMap.keys()]},async delete(n){return cachesMap.delete(n)},
 async match(req,opts){for(const c of cachesMap.values()){const h=await c.match(req,opts);if(h)return h}return undefined}};
let claimed=false;const listeners={};
const self={registration:{scope:SCOPE},location:{href:SCOPE+'sw.js',origin:ORIGIN},navigator:{},
 addEventListener:(t,f)=>listeners[t]=f,skipWaiting:async()=>{},
 clients:{claim:async()=>{claimed=true}}};
const fetchMock=async u=>{const url=key(u);fetchCalls.push(url);
 if(fetchMode==='hang-optional'&&(url.includes('logo-maskable')||url.includes('events.json')))return new Promise(()=>{});
 if(fetchMode==='offline')throw new Error('offline');
 const ct=url.endsWith('.js')?'text/javascript':url.endsWith('.css')?'text/css':url.endsWith('.json')?'application/json':'image/png';
 const body=url.endsWith('events.json')?'{"events":[]}':'NET:'+url.split('/').pop();
 return new Resp(body,ct)};
const ctx={self,location:self.location,navigator:self.navigator,caches,fetch:fetchMock,URL,Headers,Response:Resp,console,setTimeout,clearTimeout,Promise,AbortController};
ctx.globalThis=ctx;vm.createContext(ctx);vm.runInContext(code,ctx);
const ev=data=>{let p;return{data,waitUntil(x){p=x},get done(){return p}}};
(async()=>{
 // seed previous cache v453 with exact versioned assets + optional events
 const old=await caches.open('plato-catalog-v453');
 await old.put(SCOPE+'app.js?v=453',new Resp('OLD-APP','text/javascript'));
 await old.put(SCOPE+'styles.css?v=453',new Resp('OLD-CSS','text/css'));
 await old.put(SCOPE+'data/events.json',new Resp('{"events":[]}','application/json') /* v536 G2: shape-valid */);
 await caches.open(CORE);
 // 1) activate must finish + claim even though OPTIONAL fetch would hang
 let e=ev();listeners.activate(e);
 const raced=await Promise.race([e.done.then(()=>'done'),new Promise(r=>setTimeout(()=>r('timeout'),1500))]);
 assert.strictEqual(raced,'done','activate blocked by optional warming');
 assert(claimed,'clients.claim not called');
 assert(!fetchCalls.some(u=>u.includes('logo-maskable')||u.includes('events.json')),'optional fetched during activate: '+fetchCalls);
 // preserved old events copy present in new cache (no network)
 const cur=await caches.open(CORE);
 assert(await cur.match('data/events.json'),'old events not preserved');
 // 2) old tab exact versioned asset served from previous cache while offline
 fetchMode='offline';
 const fetchEv={request:{url:SCOPE+'app.js?v=453',method:'GET',mode:'cors',destination:'script',credentials:'same-origin',headers:new Headers()},
   respondWith(p){this.resp=p},waitUntil(){}};
 listeners.fetch(fetchEv);const res=await fetchEv.resp;
 assert(res&&await res.text()==='OLD-APP','old app.js not served from prev cache');
 // wrong version must NOT be substituted
 const fetchEv2={request:{url:SCOPE+'app.js?v=999',method:'GET',mode:'cors',destination:'script',credentials:'same-origin',headers:new Headers()},
   respondWith(p){this.resp=p},waitUntil(){}};
 listeners.fetch(fetchEv2);const res2=await fetchEv2.resp;
 assert(!res2||res2.status===0,'unknown version substituted');
 // 3) idle message warms OPTIONAL over network
 fetchMode='ok';fetchCalls=[];
 let m=ev({type:'WARM_OPTIONAL',lang:'en'});listeners.message(m);await m.done;
 assert(!fetchCalls.some(u=>u.includes('logo-maskable')),'maskable must not idle-warm (v630)');
 assert(!(await cur.match('assets/logo-maskable-512.png')),'maskable cached by warm (v630)');
 console.log('SW-OK');
})().catch(e=>{console.error(e);process.exit(1)});
"""

ANIM_HARNESS = r"""
const fs=require('fs'),assert=require('assert');
const src=fs.readFileSync(process.argv[1],'utf8');
const m=src.match(/const done=ok=>\{[\s\S]*?\};/);
assert(m,'done callback found');
// stale callback must not delete the newer preload handle
const img={dataset:{animLoading:'new',animSrc:'new'},isConnected:true};
const oldIm={},newIm={};const animPreloads=new WeakMap();animPreloads.set(img,newIm);
const animGranted=new Set([img]);let applied=0;const applyAnimState=()=>applied++;
const target='old',im=oldIm;
const done=new Function('img','im','target','animPreloads','animGranted','applyAnimState','pumpAnimPreloads',m[0]+';return done;')(img,im,target,animPreloads,animGranted,applyAnimState,()=>{});done(true);
assert.strictEqual(animPreloads.get(img),newIm,'stale done deleted new handle');
assert.strictEqual(img.dataset.animLoading,'new','stale done cleared new loading');
assert.strictEqual(applied,0,'stale done applied');
// current callback still completes normally
const img2={dataset:{animLoading:'t',animSrc:'t'},isConnected:true};
const im2={};animPreloads.set(img2,im2);animGranted.add(img2);
const target2='t';
const done2=new Function('img','im','target','animPreloads','animGranted','applyAnimState','pumpAnimPreloads',m[0]+';return done;')(img2,im2,target2,animPreloads,animGranted,applyAnimState,()=>{});
done2(true);
assert.strictEqual(animPreloads.get(img2),undefined,'current done did not clear');
assert.strictEqual(img2.dataset.animReady,'t','current done did not mark ready');
console.log('ANIM-OK');
"""

class V454Tests(unittest.TestCase):
    def run_node(self, harness, target):
        r = subprocess.run(["node", "-e", harness, str(R / target)],
                           capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        return r.stdout
    def test_version(self):
        self.assertRegex((R/"index.html").read_text(),r'\?h=[0-9a-f]{16}')
        self.assertRegex((R/"sw.js").read_text(),r"VERSION='v\d+'")
    def test_sw_lifecycle_behavioral(self):
        self.assertIn("SW-OK", self.run_node(SW_HARNESS, "sw.js"))
    def test_anim_stale_callback_behavioral(self):
        self.assertIn("ANIM-OK", self.run_node(ANIM_HARNESS, "app.js"))
if __name__ == "__main__":
    unittest.main()
