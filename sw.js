/* PlatoDex service worker.
   Required core install is all-or-nothing: every required file is staged
   (fetched fresh or copied from the previous cache) before any of it is
   stored, so a failed install never activates and the old cache keeps
   serving. Old core caches are deleted only in activate, after the new
   core is complete and optional files have been fetched or copied over.
   Optional files warm at activation; CDN images runtime-cache with entry
   and byte caps; data falls back to cache (then a JSON 503) when offline.
   Only responses with the expected content type are ever stored, so an
   HTML error page served with status 200 cannot poison a JSON/image slot.
   Data/manifest JSON must also pass its shape check before any store
   (v536 G2): a shape-invalid 200 is served uncached, never overwrites a
   good cached copy, and a shape-invalid legacy entry is evicted.
   Navigations: the home shell is a fallback only for the home path itself
   (scope root or its index.html). Category/other pages are network-first,
   fall back to their exact cached page offline, and otherwise get a
   self-contained offline page - never the home shell under a category URL,
   where its relative assets would resolve in the wrong directory.
   CDN images: only CORS-readable copies are ever stored (verified before
   caching), so one runtime cache safely answers both no-cors and CORS
   requests; an opaque response is never stored or replayed. */
const VERSION='v686';
const ASSET_H={'app.js':'e5373e41b942a5f3','assets/app-views.js':'ae0a11a6e251f7ec','assets/app-profile.js':'9a433c481ab0d8ff','styles.css':'3e62cb274ed6e94c','assets/styles-views.css':'0fe928d7553f1873','assets/styles-profile.css':'38de531498481f33'};
const assetUrl=p=>p+'?h='+ASSET_H[p];
const C='plato-catalog-'+VERSION;
const IMG_CACHE='plato-catalog-runtime-images-v1';
const KEEP=new Set([C,IMG_CACHE]);
const IMG_CAP=200; /* v425: 200 entries / 40MiB runtime image cache (was 300/60MiB) */
/* logo-icon 512 (52 KB, install/apple-touch only); the 192 favicon is precached and default-avatar (profile only) runtime-cache on first real use, not in the required precache. */
const REQUIRED=['index.html',assetUrl('styles.css'),assetUrl('assets/styles-views.css'),assetUrl('app.js'),assetUrl('assets/app-views.js'),'data/items.json','assets/logo-icon-192.png','assets/logo-header-v420.png','assets/coin.png','assets/pip.png','manifest.webmanifest']; /* v645 Inter not precached for FA/AR */
/* v573 audit B1: the lazy profile pair is NOT precached at install
   (~70KB gzip speculative download competing with first catalog
   paint on every version bump). The page idle-warms it after the
   catalog is ready (never Data Saver), so the first tab switch is
   normally still instant; an immediate tap loads it on demand via
   the loader, and the fetch handler below runtime-caches the exact
   ?v= pair. It is never OPTIONAL/preserved either: copying a
   previous version under the new ?v= key was the v544 mismatched-
   builder bug. PROFILE only marks the pair protected from trim()
   eviction once cached. Trade-off, accepted: a first-ever visit
   that goes offline before idle warm / first profile open cannot
   open the builder until back online (catalog stays offline). */
const PROFILE=[assetUrl('assets/app-profile.js'),assetUrl('assets/styles-profile.css')];
const PROFILE_DATA=['data/profile-assets.json','data/id-colors.json']; /* v607 byte-warm only */
/* Small files the app needs soon: warmed at activation.
   Large/rare files (extra fonts, social preview): copied from the old
   cache at activation if present, network-warmed only on idle via
   WARM_OPTIONAL message, never competing with first paint. Item
   details are sharded and fetched on demand, never precached whole. */
const OPTIONAL=['data/events.json']; /* v630 audit: maskable 51KB gzip install-only, DEFERRED preserve-only, never idle-warmed */ /* v544/v573: lazy profile code/styles are never OPTIONAL: preserveOptional copies by ignoreSearch, so a version change stored the previous version's profile JS/CSS under the new ?v= key - mismatched builder code on refresh, tabs over the bio. See PROFILE above. */ /* profile-assets (143 KB) + id-colors fetch on first profile open and cache then, not for every catalog visitor */
const DEFERRED=['assets/logo-maskable-512.png','assets/fonts/inter-latin-ext.woff2','assets/fonts/vazirmatn-arabic.woff2','assets/fonts/vazirmatn-latin.woff2','assets/fonts/notosansarabic-arabic.woff2','assets/fonts/notosansarabic-latin.woff2']; /* social-preview is crawler-only, never warmed for users */
const LANG_FONTS={fa:['assets/fonts/vazirmatn-arabic.woff2','assets/fonts/vazirmatn-latin.woff2'],ar:['assets/fonts/notosansarabic-arabic.woff2','assets/fonts/notosansarabic-latin.woff2'],es:['assets/fonts/inter-latin.woff2'],fr:['assets/fonts/inter-latin.woff2'] /* v660: latin-ext loads on demand via unicode-range, not idle-warmed (~85KB gz) */,en:['assets/fonts/inter-latin.woff2']};

/* Scope is the repo root on GitHub Pages (/plato-catalog/) or / on a custom
   domain. Home is exactly that root, the root without its trailing slash,
   or its index.html - nothing else may fall back to the home shell. */
const SCOPE_PATH=(()=>{
  try{
    const p=new URL((self.registration&&self.registration.scope)||'./',self.location.href).pathname;
    return p.endsWith('/')?p:p+'/';
  }catch(err){return '/';}
})();
const isHomePath=p=>p===SCOPE_PATH||p===SCOPE_PATH+'index.html'||p===SCOPE_PATH.slice(0,-1);

const PROTECTED=new Set([...REQUIRED,...PROFILE,...OPTIONAL,...DEFERRED,...PROFILE_DATA].map(u=>new URL(u,self.location.href).href));
const typeOf=r=>(r.headers.get('content-type')||'').toLowerCase();
const isJson=r=>typeOf(r).includes('json');
const isImage=r=>typeOf(r).startsWith('image/');
function expectedType(u,r){
  const type=typeOf(r);
  if(!type)return true; /* header absent: status already checked */
  if(u==='index.html'||u.endsWith('.html'))return type.includes('text/html');
  if(u.endsWith('.txt'))return type.includes('text/plain');
  if(u.endsWith('.xml'))return type.includes('xml');
  if(/\.css(\?|$)/.test(u))return type.includes('text/css');
  if(/\.js(\?|$)/.test(u))return type.includes('javascript')||type.includes('ecmascript');
  if(u.endsWith('.json')||u.endsWith('.webmanifest'))return isJson(r);
  if(u.endsWith('.woff2'))return type.includes('font')||type.includes('woff');
  return isImage(r);
}
/* v536 audit G2: content-type alone let a shape-invalid 200 JSON
   (corrupt deploy / JSON error payload) into the cache, where
   stale-while-revalidate replayed it on every load and the app's
   v531 validator could only fail closed against the same poisoned
   copy; retry could never recover while validators stayed put.
   Every data/manifest store is shape-checked first. A shape-invalid
   network copy is returned uncached (the app fails closed and a
   later retry can succeed) and never overwrites a good cached copy.
   Valid stored copies carry x-platodex-shape so the 1.1MB items
   parse is not repeated on every SWR hit; the mark is trusted only
   on copies read back from a cache, never on a network response.
   Unmarked legacy copies are checked once, then rewritten marked
   (or evicted when invalid). Items bounds mirror validateItemsData
   in app.js; bump both together. */
const SHAPE_MARK='x-platodex-shape';
const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const SAFE_URI_RE=/^[A-Za-z0-9][A-Za-z0-9_.-]*(\/[A-Za-z0-9][A-Za-z0-9_.-]*)*$/;
function itemsShapeOk(d){
  if(!isObj(d)||!isObj(d.meta)||!Array.isArray(d.types)||!Array.isArray(d.hues)
    ||!Array.isArray(d.items)
    ||d.meta.image_base!=='https://profile.platocdn.com/'
    ||d.meta.audio_base!=='https://game-assets-prod.platocdn.com/')return false;
  /* v537 audit G5: exact builder media bases + meta cross-checks,
     mirroring validateItemsData in app.js; bump both together. */
  const {types,hues,items,meta}=d;
  if(!types.length||!hues.length||!items.length)return false;
  if(!types.every(x=>typeof x==='string'&&x)||new Set(types).size!==types.length)return false;
  if(!hues.every(x=>typeof x==='string'&&x)||new Set(hues).size!==hues.length)return false;
  if(meta.count!==items.length)return false;
  const seen=new Set();
  for(const i of items){
    if(!Array.isArray(i)||(i.length!==9&&i.length!==10))return false;
    if(typeof i[0]!=='string'||!/^\d{1,12}$/.test(i[0])||seen.has(i[0]))return false;
    seen.add(i[0]);
    if(typeof i[1]!=='string'||!i[1]||i[1].length>200)return false;
    if(!Number.isInteger(i[2])||i[2]<0||i[2]>=types.length)return false;
    if(!Number.isInteger(i[3])||i[3]<0||i[3]>100000000)return false;
    if(i[4]!==0&&i[4]!==1)return false;
    if(!Number.isInteger(i[5])||i[5]<0||i[5]>=64)return false;
    if(i[6]!==''&&(typeof i[6]!=='string'||i[6].length>300||i[6].includes('..')||!SAFE_URI_RE.test(i[6])))return false;
    if(!Number.isInteger(i[7])||i[7]<0||i[7]>=hues.length)return false;
    if(i[8]!==0&&i[8]!==1)return false;
    if(i.length===10&&(i[4]!==0||!Number.isInteger(i[9])||i[9]<0||i[9]>100000000))return false;
  }
  for(const k of ['discounts','price999','bundleParents'])
    if(meta[k]!==undefined&&!isObj(meta[k]))return false;
  const byIdV=new Map(items.map(i=>[i[0],i]));
  let dual=0,animated=0,coins=0,pips=0,missingImg=0;
  for(const i of items){
    if(i.length===10)dual++;
    animated+=i[8]; if(!i[6])missingImg++;
    if(i[4]===0&&i[3]!==99999&&i[3]!==999999)coins++;
    if((i[4]===1&&i[3]!==999)||(i.length===10&&i[9]!==999))pips++;
  }
  if(meta.dual!==dual||meta.animated!==animated||meta.coins!==coins||meta.pips!==pips)return false;
  if(!Number.isInteger(meta.visual_known)||!Number.isInteger(meta.visual_unknown)
    ||meta.visual_known<0||meta.visual_unknown<0
    ||meta.visual_known+meta.visual_unknown!==items.length)return false;
  if(meta.images_present!==items.length-missingImg||meta.images_missing!==missingImg)return false;
  for(const [id,old] of Object.entries(meta.discounts||{})){
    const i=byIdV.get(id);
    if(!i||!(i[5]&2)||!Array.isArray(old)||old.length!==2
      ||!Number.isInteger(old[0])||old[0]<=i[3]||old[0]>100000000||old[1]!==i[4])return false;
  }
  for(const [id,v] of Object.entries(meta.price999||{})){
    const i=byIdV.get(id);
    if(v!=='bundle'||!i||i[4]!==1||i[3]!==999)return false;
  }
  for(const [id,parent] of Object.entries(meta.bundleParents||{})){
    const p=byIdV.get(parent);
    if(!(meta.price999&&id in meta.price999)||!p||types[p[2]]!=='Bundle')return false;
  }
  return true;
}
function dataShapeOk(path,d){
  const base=String(path).split('/').pop().split('?')[0];
  if(base==='items.json')return itemsShapeOk(d);
  /* v537 audit G5: per-file entry shapes, not just containers. A
     garbage entry that passes here is cached and replayed; the app
     concatenates profile-asset uris onto the CDN base and renders
     details/audio, so unsafe uri / oversized text must not store. */
  if(base==='events.json')return isObj(d)&&Array.isArray(d.events)&&d.events.length<=500 /* v614 cap, bump with app eventsShapeOk */
    &&(d.releaseHourUtc===undefined
      ||(Number.isInteger(d.releaseHourUtc)&&d.releaseHourUtc>=0&&d.releaseHourUtc<=23))
    &&d.events.every(e=>isObj(e)&&typeof e.title==='string'&&!!e.title&&e.title.length<=200
      &&/^\d{4}-\d{2}-\d{2}$/.test(e.date||'')
      &&(()=>{const[y,m,dd]=e.date.split('-').map(Number);
        const dt=new Date(Date.UTC(y,m-1,dd));
        return dt.getUTCFullYear()===y&&dt.getUTCMonth()===m-1&&dt.getUTCDate()===dd})());
  if(base==='profile-assets.json'){
    const uriOk=u=>typeof u==='string'&&!!u&&u.length<=300&&!u.includes('..')&&SAFE_URI_RE.test(u);
    const entryOk=v=>uriOk(v)||(Array.isArray(v)&&v.length>=1&&v.length<=3&&uriOk(v[0])
      &&(v[1]===undefined||v[1]===''||v[1]==='u'||uriOk(v[1]))
      &&(v[2]===undefined||v[2]===''||v[2]==='under'||v[2]==='over'
        ||/^#[0-9a-f]{6}$/i.test(v[2]||'')));
    return isObj(d)&&['banner','frame','bubble','badge'].every(k=>isObj(d[k])
      &&Object.entries(d[k]).every(([id,v])=>/^\d{1,12}$/.test(id)&&entryOk(v)));
  }
  if(base==='id-colors.json')return Array.isArray(d)&&d.length>0&&d.length<=1000 /* v614 cap, bump with app idColorsShapeOk */
    &&d.every(x=>Array.isArray(x)&&x.length===2&&typeof x[0]==='string'&&!!x[0].trim()&&x[0].length<=120
      &&/^#[0-9a-f]{6}$/i.test(x[1]||''));
  if(base==='details.json'||/(^|\/)details\/\d\d\.json$/.test(path))
    return isObj(d)&&Object.entries(d).every(([id,v])=>/^\d{1,12}$/.test(id)
      &&((typeof v==='string'&&!!v&&v.length<=4000)
        ||(Array.isArray(v)&&v.length===2&&typeof v[0]==='string'&&v[0].length<=4000
          &&Array.isArray(v[1])&&v[1].length>=1&&v[1].length<=40
          &&v[1].every(a=>Array.isArray(a)&&a.length===2
            &&typeof a[0]==='string'&&!!a[0]&&a[0].length<=120
            &&typeof a[1]==='string'&&a[1].length<=300&&!a[1].includes('..')
            &&SAFE_URI_RE.test(a[1])))));
  if(base==='manifest.webmanifest')return isObj(d)
    &&((typeof d.name==='string'&&!!d.name)
      ||(typeof d.short_name==='string'&&!!d.short_name))
    &&Array.isArray(d.icons)&&d.icons.length>0
    &&d.icons.every(i=>isObj(i)&&typeof i.src==='string'&&!!i.src&&i.src.length<=300
      &&!i.src.includes('..')&&!/^[a-z][a-z0-9+.-]*:/i.test(i.src));
  return isObj(d)||Array.isArray(d); /* unknown data file: real JSON structure, not a scalar/error string */
}
const isShapePath=p=>/\.json($|\?)/.test(p)||/\.webmanifest($|\?)/.test(p);
async function shapeOk(path,r,trustMark){
  if(!isShapePath(path))return true;
  if(trustMark&&r.headers.get(SHAPE_MARK))return true;
  try{return dataShapeOk(path,await r.clone().json())}catch(err){return false}
}
async function marked(r){
  const headers=new Headers(r.headers);headers.set(SHAPE_MARK,'1');
  return new Response(await r.clone().blob(),
    {status:r.status,statusText:r.statusText,headers});
}
const storeCopy=async(path,r)=>isShapePath(path)?marked(r):r.clone();
/* v664 audit: verify before store. Hash key must equal body hash;
   shell must carry this version marker + this version's asset refs.
   A deploy-race/stale-CDN body can no longer poison the cache. */
const SHELL_ASSETS=['styles.css','assets/styles-views.css','app.js','assets/app-views.js'];
async function bodyOk(rel,r){
  rel=String(rel).split('?')[0];
  try{
    if(rel==='index.html'){
      const text=await r.clone().text();
      return text.includes('name="platodex-version" content="'+VERSION+'"')
        &&SHELL_ASSETS.every(p=>new RegExp(p.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\?(?:v=\\d+&)?h='+ASSET_H[p]+'(?![0-9a-f])').test(text));
    }
    const want=ASSET_H[rel];if(!want)return true;
    if(!(self.crypto&&crypto.subtle))return true;
    const buf=await (await r.clone().blob()).arrayBuffer();
    const dig=await crypto.subtle.digest('SHA-256',buf);
    return [...new Uint8Array(dig)].map(b=>b.toString(16).padStart(2,'0')).join('').slice(0,16)===want;
  }catch(err){return false}
}
const trimLocks=new Map(),trimPending=new Set();
function trim(cacheName,cap){ /* merge concurrent trims: one run + at most one rerun */
  if(trimLocks.has(cacheName)){trimPending.add(cacheName+'|'+cap);return trimLocks.get(cacheName)}
  const run=(async()=>{await trimInner(cacheName,cap);
    while(trimPending.has(cacheName+'|'+cap)){trimPending.delete(cacheName+'|'+cap);await trimInner(cacheName,cap)}})()
    .catch(()=>{}).finally(()=>trimLocks.delete(cacheName));
  trimLocks.set(cacheName,run);
  return run;
}
async function trimInner(cacheName,cap){
  /* Start one put short of a byte-cap scan, so the first image put
     after each worker start enforces the cap even if this worker
     never sees 25 puts; steady state then scans every 25. */
  if(trim.puts===undefined)trim.puts=24;
  try{
    const cache=await caches.open(cacheName);
    const keys=await cache.keys(); /* insertion order: oldest first */
    let excess=keys.length-cap;
    for(const k of keys){
      if(excess<=0)break;
      if(cacheName===C&&PROTECTED.has(k.url))continue; /* never evict the core */
      await cache.delete(k); excess--;
    }
    if(cacheName!==C){
      /* Byte-cap scan reads every entry header; running it on every
         image put made scrolling O(n^2) in the worker. Entry cap runs
         every put, byte cap every 25 puts. Gating the scan on being
         over the entry cap defeated that: once the cache is full,
         every new image is momentarily over cap, so the full scan
         ran on every scroll put in steady state. */
      if(!(keys.length>=27))return; /* 26 max-size (1.5MiB) entries cannot exceed the 40MiB byte cap: no scan needed */
      if((++trim.puts%25)!==0)return;
      /* byte cap too: 200 animated images can be far heavier than
         200 badges. A missing content-length is measured from the
         stored body instead of guessed: counting every headerless
         entry as 250KB evicted small thumbs far below the real cap.
         Legacy opaque entries (never stored now) keep the guess,
         since their body size is not readable. */
      const CAP=40*1024*1024; let total=0; const sized=[];
      for(const k of await cache.keys()){
        const r=await cache.match(k);
        let len=0;
        if(r){
          const cl=Number(r.headers.get('x-cache-bytes')||r.headers.get('content-length'));
          if(Number.isFinite(cl)&&cl>0)len=cl;
          else if(r.type==='opaque')len=250*1024;
          else{try{len=(await r.blob()).size}catch(err){len=250*1024}}
        }
        sized.push([k,len]); total+=len;
      }
      for(const [k,len] of sized){
        if(total<=CAP)break;
        await cache.delete(k); total-=len;
      }
    }
  }catch(e){}
}

self.addEventListener('install',e=>{
  /* All required files are staged before the first store, so a
     half-downloaded release can never replace a working one. */
  e.waitUntil((async()=>{
    const existed=(await caches.keys()).includes(C);
    const cache=await caches.open(C);
    try{
      /* Unchanged heavy core (items data, font) is copied from the
         previous cache instead of re-downloaded on every version
         bump; items data still revalidates via stale-while-revalidate.
         Shell/code plus the small manifest and brand/currency icons
         are fetched fresh: copying those forward meant a manifest or
         icon change never shipped, however many versions passed. If
         no old copy exists it is fetched, so first install is complete. */
      const fresh=new Set(['index.html',assetUrl('styles.css'),assetUrl('assets/styles-views.css'),assetUrl('app.js'),assetUrl('assets/app-views.js'),'assets/logo-icon-192.png','assets/logo-header-v420.png','assets/coin.png','assets/pip.png','manifest.webmanifest']); /* explicit, not a REQUIRED slice: reordering REQUIRED must not silently change what ships fresh */
      /* v544: stage in batches of 4 and consume every body. Many
         parallel fetches with unconsumed bodies deadlocked install
         on HTTP/1.1 (6 sockets/host, bodies held the sockets), so
         the new worker never activated and refresh kept old code. */
      const stageOne=async u=>{
        /* v536 G2 + v572 audit B2: only the catalog shell/code is
           hard at install. Items/manifest/icons/font are soft: a
           shape-invalid or unreachable copy must neither be cached
           nor block the new shell, and a valid old copy is kept as
           fallback. (Profile JS/CSS left REQUIRED in v573/B1.) */
        const soft=u==='data/items.json'||u==='manifest.webmanifest'
          ||u==='assets/logo-icon-192.png'||u==='assets/logo-header-v420.png'
          ||u==='assets/coin.png'||u==='assets/pip.png'
          ||u==='assets/fonts/inter-latin.woff2';
        const softFallback=async()=>await validOld();
        let oldCopy,oldChecked=false;
        const validOld=async()=>{
          if(!oldChecked){oldChecked=true;
            const old=await caches.match(u,{ignoreSearch:true});
            if(old&&expectedType(u,old)&&await shapeOk(u,old,true)&&await bodyOk(u,old))
              oldCopy=await storeCopy(u,new Response(await old.blob(),{status:old.status,statusText:old.statusText,headers:old.headers}));}
          return oldCopy||null;
        };
        if(u.includes('?h=')){const exact=await caches.match(u);if(exact&&expectedType(u,exact)&&await shapeOk(u,exact,true)&&await bodyOk(u,exact))return [u,await storeCopy(u,new Response(await exact.blob(),{status:exact.status,statusText:exact.statusText,headers:exact.headers}))];} /* v609 same hash = same bytes: copy forward, zero network */
        if(!fresh.has(u)){const old=await validOld();if(old)return [u,old];}
        let r;
        try{r=await fetch(new Request(u,{cache:'no-cache'}))} /* revalidate, not reload: page just downloaded these, unchanged bytes come back 304 */
        catch(err){if(soft)return [u,await softFallback()];throw err}
        if(!r.ok||!expectedType(u,r)||!(await shapeOk(u,r))||!(await bodyOk(u,r))){
          if(soft)return [u,await softFallback()];
          throw new Error(u+' '+r.status+' '+typeOf(r));
        }
        const body=await r.blob();
        const resp=new Response(body,{status:r.status,statusText:r.statusText,headers:r.headers});
        return [u,isShapePath(u)?await marked(resp):resp];
      };
      const staged=[];
      for(let i=0;i<REQUIRED.length;i+=4)
        staged.push(...await Promise.all(REQUIRED.slice(i,i+4).map(stageOne)));
      for(const [u,r] of staged)if(r)await cache.put(u,r);
    }catch(err){
      /* A half-stored brand-new cache must not linger and shadow the
         retry; a pre-existing cache of this version is left alone. */
      if(!existed)await caches.delete(C).catch(()=>{});
      throw err;
    }
    await self.skipWaiting();
  })());
});

/* v454: preserve = copy from old cache, no network, safe inside activate.
   warm = preserve then network fetch; only from idle WARM_OPTIONAL message,
   never inside activate waitUntil, so a hung optional fetch cannot delay
   activation/fetch handling. Data Saver: message handler returns early. */
async function preserveOptional(cache,u){
  const cur=await cache.match(u);
  if(cur&&expectedType(u,cur)&&await shapeOk(u,cur,true))return;
  if(cur)await cache.delete(u).catch(()=>{}); /* wrong type/shape: never preserved */
  const old=await caches.match(u,{ignoreSearch:true});
  if(old&&expectedType(u,old)&&await shapeOk(u,old,true)&&await bodyOk(u,old))
    await cache.put(u,await storeCopy(u,old)).catch(()=>{});
}
async function warmFetch(u){const c=new AbortController();const t=setTimeout(()=>c.abort(),20000);try{return await fetch(u,{cache:'no-cache',signal:c.signal})}finally{clearTimeout(t)}} /* v678 bounded warm fetch */
async function warmExact(cache,u){ /* v607 PROFILE pair exact ?h= only, never preserveOptional/ignoreSearch (v544) */
  const cur=await cache.match(u);
  if(cur&&expectedType(u,cur))return;
  if(cur)await cache.delete(u).catch(()=>{});
  /* v673: unchanged hash = same exact URL in the old cache; copy it
     (hash-verified by bodyOk) instead of re-downloading ~79KB gz on
     every unrelated version bump. Exact match only, never ignoreSearch. */
  const old=await caches.match(u);
  if(old&&expectedType(u,old)&&await bodyOk(u,old)){await cache.put(u,await storeCopy(u,old)).catch(()=>{});return}
  try{const r=await warmFetch(u);
    if(!r.ok||r.status!==200||!expectedType(u,r)||!(await bodyOk(u,r)))throw new Error(r.status);
    await cache.put(u,r);}
  catch(err){/* on-demand loader owns recovery; never substitute old version */}
}
async function warmOptional(cache,u){
  await preserveOptional(cache,u);
  const cur=await cache.match(u);
  if(cur&&expectedType(u,cur)&&await shapeOk(u,cur,true))return;
  try{const r=await warmFetch(u);
    if(!r.ok||!expectedType(u,r)||!(await shapeOk(u,r))||!(await bodyOk(u,r)))throw new Error(r.status);
    await cache.put(u,isShapePath(u)?await marked(r):r);}
  catch(err){await preserveOptional(cache,u);}
}
self.addEventListener('activate',e=>{
  e.waitUntil((async()=>{
    const cache=await caches.open(C);
    /* Optional precache: never blocks or fails activation. If the network
       is gone, copy the file from an old cache before that cache is deleted. */
    const saver=!!(self.navigator&&self.navigator.connection&&self.navigator.connection.saveData);
    /* Copying an old file costs no network, and only a copy with the
       expected content type may be stored, same as every other store. */
    const preserve=u=>preserveOptional(cache,u);
    /* saveData: download nothing, but preserve the old OPTIONAL files.
       Skipping them outright deleted them along with the old cache
       below, so a saver upgrade lost icons/events it already had. */
    /* v452: claim first, optional warming never blocks activation;
       keep previous core cache so already-open old tabs can still
       lazy-load their version assets. Older-than-previous deleted. */
    await Promise.allSettled([...DEFERRED,...OPTIONAL,...PROFILE_DATA].map(preserve));
    const keys=await caches.keys();
    const cores=keys.filter(k=>k.startsWith('plato-catalog-')&&k!==IMG_CACHE);
    const prevNum=Math.max(0,...cores.map(k=>{const m=k.match(/^plato-catalog-v(\d+)$/);return m&&k!==C?+m[1]:0}));
    const keepPrev=prevNum?'plato-catalog-v'+prevNum:null;
    await Promise.all(cores.filter(k=>k!==C&&k!==keepPrev).map(k=>caches.delete(k)));
    await self.clients.claim();
    /* v454: OPTIONAL network warming moved to idle WARM_OPTIONAL message. */
  })());
});

let warmRun=null; /* v678 */
self.addEventListener('message',e=>{
  if(e.data&&e.data.type==='SKIP_WAITING')self.skipWaiting();
  if(e.data&&e.data.type==='WARM_OPTIONAL'){
    const saverNow=()=>!!(self.navigator&&self.navigator.connection&&self.navigator.connection.saveData);
    if(saverNow())return;
    if(warmRun){e.waitUntil(warmRun);return} /* v678: multi-tab dedupe */
    warmRun=(async()=>{
      const cache=await caches.open(C);
      for(const u of PROFILE){if(saverNow())break;await warmExact(cache,u)}
      for(const u of [...PROFILE_DATA,...OPTIONAL,...(LANG_FONTS[e.data.lang]||[])]){if(saverNow())break;await warmOptional(cache,u)}
    })().finally(()=>{warmRun=null});
    e.waitUntil(warmRun);
  }
});

const OFFLINE_IMG='<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240"><rect width="100%" height="100%" fill="#16161c"/><text x="50%" y="52%" fill="#a3a3ad" font-family="sans-serif" font-size="15" text-anchor="middle">Offline</text></svg>';

/* Self-contained offline page for navigations with no exact cached copy:
   inline styles only, no relative assets to resolve in the wrong directory,
   and an absolute link back to the catalog home (the scope root). Colours
   are the site's current charcoal tokens (--bg/--card/--line/--text/
   --muted/--gold/--gold2), not the retired navy/bright-gold palette. */
const OFFLINE_TXT={en:['en','ltr','Offline | PlatoDex','You are offline','This page has not been saved on this device yet, so it cannot be shown without a connection. Pages you have already opened, and the catalog home, still work offline.','Open PlatoDex','Try again'],fa:['fa','rtl','آفلاین | PlatoDex','آفلاین هستید','این صفحه هنوز روی این دستگاه ذخیره نشده است، پس بدون اتصال نمایش داده نمی‌شود. صفحه‌هایی که قبلا باز کرده‌اید و صفحه اصلی کاتالوگ، آفلاین هم کار می‌کنند.','باز کردن PlatoDex','دوباره تلاش کنید'],ar:['ar','rtl','غير متصل | PlatoDex','أنت غير متصل','لم تحفظ هذه الصفحة على هذا الجهاز بعد، لذلك لا يمكن عرضها دون اتصال. الصفحات التي فتحتها من قبل والصفحة الرئيسية للكتالوج تعمل دون اتصال.','فتح PlatoDex','حاول مجددا'],es:['es','ltr','Sin conexión | PlatoDex','Estás sin conexión','Esta página aún no se ha guardado en este dispositivo, así que no puede mostrarse sin conexión. Las páginas que ya abriste y el inicio del catálogo siguen funcionando sin conexión.','Abrir PlatoDex','Reintentar'],fr:['fr','ltr','Hors ligne | PlatoDex','Tu es hors ligne','Cette page n’a pas encore été enregistrée sur cet appareil, elle ne peut donc pas s’afficher sans connexion. Les pages déjà ouvertes et l’accueil du catalogue fonctionnent hors ligne.','Ouvrir PlatoDex','Réessayer']};
function offlinePage(req){ /* v668: language from Accept-Language; SW cannot read localStorage */
  let pick='en';try{const al=(req&&req.headers.get('accept-language')||'').toLowerCase();for(const part of al.split(',')){const code=part.trim().slice(0,2);if(OFFLINE_TXT[code]){pick=code;break}}}catch(err){}
  const T=OFFLINE_TXT[pick];
  const home=SCOPE_PATH.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
  const html='<!DOCTYPE html><html lang="'+T[0]+'" dir="'+T[1]+'"><head><meta charset="utf-8">'+
    '<meta name="viewport" content="width=device-width, initial-scale=1">'+
    '<meta name="color-scheme" content="dark"><title>'+T[2]+'</title>'+
    '<style>:root{color-scheme:dark}*{box-sizing:border-box}'+
    'body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;'+
    'font-family:system-ui,-apple-system,\'Segoe UI\',Roboto,sans-serif;background:#0a0a0c;color:#ececec;line-height:1.55}'+
    'main{max-width:34rem;background:#16161c;border:1px solid #2a2a33;border-radius:16px;padding:28px}'+
    'h1{margin:0 0 .35em;font-size:1.6rem}p{color:#a3a3ad}'+
    '.actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:20px}'+
    'a,button{font:inherit;font-weight:700;border-radius:12px;padding:11px 20px;cursor:pointer}'+
    'a{background:#d8c690;color:#171106;text-decoration:none}'+
    'button{background:transparent;color:#d8c690;border:1px solid #b8a15a}</style></head>'+
    '<body><main><h1>'+T[3]+'</h1><p>'+T[4]+'</p>'+
    '<div class="actions"><a href="'+home+'">'+T[5]+'</a>'+
    '<a href="" style="background:transparent;color:#d8c690;border:1px solid #b8a15a">'+T[6]+'</a></div>'+
    '</main></body></html>';
  return new Response(html,{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
}

async function runtimeCacheFirst(e,cacheName,cap,corsOnly){
  const cache=await caches.open(cacheName);
  const hit=await cache.match(e.request.url,{ignoreVary:true});
  if(hit&&(hit.type==='cors'||hit.headers.get('x-cache-bytes'))&&isImage(hit))return hit; /* stored copies lose cors type */ /* opaque/wrong-type entries never replay */
  try{
    let r;
    if(corsOnly){
      r=await fetch(e.request);
    }else{
      /* Verify with a CORS-readable fetch before caching: an opaque 404
         must never be stored and replayed as if it were the image/font.
         If CORS is unavailable, serve the original response uncached. */
      try{
        r=await fetch(e.request.url,{mode:'cors',credentials:'omit'});
        if(!r.ok)return r; /* real HTTP error: one fetch only, never cached */
      }catch(err){
        r=await fetch(e.request);
        return r;
      }
    }
    const keep=r.ok&&r.type==='cors'&&isImage(r);
    if(keep){
      const copy=r.clone(); /* v461: clone before returning; cloning after the browser consumes r throws and the image never caches */
      e.waitUntil((async()=>{
        let len=Number(copy.headers.get('content-length'));
        let body=null;
        if(!Number.isFinite(len)||len<=0){body=await copy.blob();len=body.size}
        if(len>1536*1024)return; /* one huge banner must not evict hundreds of thumbs */
        const headers=new Headers(copy.headers);headers.set('x-cache-bytes',String(len));
        const stored=new Response(body||copy.body,{status:copy.status,statusText:copy.statusText,headers});
        await cache.put(e.request.url,stored);await trim(cacheName,cap);
      })().catch(()=>{}));
    }
    return r;
  }catch(err){
    /* CORS callers have their own fallbacks (skip the layer, keep the
       animation): preserve the failure instead of faking a 200 image that
       would be drawn into the profile PNG. */
    if(!corsOnly&&e.request.destination==='image')
      return new Response(OFFLINE_IMG,{status:200,headers:{'Content-Type':'image/svg+xml'}});
    return Response.error();
  }
}

async function navigation(e,url){
  const cache=await caches.open(C);
  const home=isHomePath(url.pathname);
  /* Static pages: the pathname is the exact page. Query variants share one
     entry instead of piling up, and a cached category page keeps its own
     relative assets because it is only served under its own path. */
  const key=url.origin+url.pathname;
  const exact=await cache.match(key)||await cache.match(e.request,{ignoreSearch:true});
  /* Canonical home shell first, so a stale entry stored under the bare
     scope root by an older worker can never shadow the precached shell. */
  const shell=home?(await cache.match('index.html')||exact):null;
  const store=async r=>{
    if(!r.ok||!url.pathname.startsWith(SCOPE_PATH))return;
    const type=typeOf(r);
    if(type&&!type.includes('text/html'))return;
    if(r.url){ /* a redirect must not store another page under this key */
      try{
        const finalPath=new URL(r.url).pathname;
        if(finalPath!==url.pathname&&!(home&&isHomePath(finalPath)))return;
      }catch(err){return}
    }
    if(home&&!(await bodyOk('index.html',r)))return; /* v664 shell marker+refs verified */
    await cache.put(home?'index.html':key,r.clone()).then(()=>trim(C,140)).catch(()=>{});
  };

  if(shell){
    /* Home only: stale-while-revalidate, shell is the offline fallback. */
    e.waitUntil(fetch(e.request,{cache:'no-cache'}).then(store).catch(()=>{}));
    return shell;
  }

  /* Category/other pages (and home with no shell cached): network-first.
     A real 404/redirect is returned as-is; only a network failure or a
     server error falls back, and then to the exact page or the offline
     page - never to the home shell. */
  let r;
  try{r=await fetch(e.request,{cache:'no-cache'});}
  catch(err){return exact||offlinePage(e.request);}
  if(r.ok)e.waitUntil(store(r));
  else if(r.status>=500&&exact)return exact;
  return r;
}

async function data(e){
  /* stale-while-revalidate, with a JSON 503 when offline and uncached.
     Query variants share one entry: cache-bust params cannot pile up. */
  const cache=await caches.open(C);
  const key=new URL(e.request.url); key.search='';
  let cached=await cache.match(key.href);
  /* v478: detail shards cached under the PREVIOUS version were ignored
     after every update (data() only matched the current cache), so the
     first drawer open per shard waited on network and the audio card
     painted late. Fall back to any cache; background revalidation
     below still refreshes into the current cache. profile-assets
     stays network-first: an old copy is only its offline fallback. */
  if(!cached)cached=await caches.match(key.href).catch(()=>undefined);
  let hit=cached&&isJson(cached)?cached:null; /* poisoned entry: refetch */
  /* v536 G2: a cached copy is only a hit when its shape is valid.
     Marked copies were checked before storing; an unmarked legacy
     copy is checked once here (valid: rewritten marked below, in
     the same chain that decides the final store, so no race with a
     newer network copy; invalid: evicted from every cache so the
     previous-version fallback cannot resurrect it). */
  let legacyHit=false;
  if((cached&&!hit)||(hit&&!(await shapeOk(key.pathname,hit,true)))){
    hit=null;
    for(const name of await caches.keys())
      await (await caches.open(name)).delete(key.href).catch(()=>{});
  }else if(hit&&!hit.headers.get(SHAPE_MARK))legacyHit=true;
  /* v477: profile-assets must never pair stale with fresh items.json.
     SWR let a weekly refresh update items first, then the first
     Profile Builder open served the old asset map, so new frames
     fell back to their _preview marketing image over the avatar.
     Network-first here (143 KB, profile-open only), cache offline. */
  const networkFirst=/\/data\/(?:profile-assets\.json|details\.json|details\/\d\d\.json)$/.test(key.pathname)||e.request.cache==='no-store'; /* v662: shop Refresh (no-store) forces fresh items, SWR must not answer stale */
  const detailsFirst=networkFirst&&e.request.cache!=='no-store'; /* v662 no-store waits for network */ /* v646 bounded wait incl profile-assets: slow link serves cache, fresh lands behind */
  /* v250 weekly data delay root: large data was served blind for 6h
     with no network check, so a weekly refresh could reach a user
     6 hours late. Now every load serves cache instantly and
     revalidates in the background; no-cache sends validators, so an
     unchanged file costs a 304, not the full download. The cache is
     only rewritten when validators/length actually changed. */
  let netShapeInvalid=false;
  const legacyCopy=legacyHit?hit.clone():null; /* clone before the page consumes hit */
  const markLegacy=async()=>{if(legacyCopy)
    await cache.put(key.href,await marked(legacyCopy)).then(()=>trim(C,140)).catch(()=>{})};
  const net=fetch(e.request,{cache:'no-cache'}).then(async r=>{
    if(r.ok&&isJson(r)){
      const hasVal=r.headers.get('etag')||r.headers.get('last-modified')||r.headers.get('content-length');
      const changed=!hit||!hasVal||r.headers.get('etag')!==hit.headers.get('etag')
        ||r.headers.get('last-modified')!==hit.headers.get('last-modified')
        ||r.headers.get('content-length')!==hit.headers.get('content-length');
      if(changed){
        /* v536 G2: shape-invalid network data is never stored and
           never overwrites the good hit; it is only returned (when
           there is no hit to prefer) so the app fails closed. */
        if(await shapeOk(key.pathname,r))
          await cache.put(key.href,await marked(r)).then(()=>trim(C,140)).catch(()=>{});
        else{netShapeInvalid=true;await markLegacy();}
      }else await markLegacy(); /* unchanged validators: same valid body */
    }else await markLegacy();
    return r;
  });
  if(legacyHit)e.waitUntil(net.catch(()=>markLegacy()));
  if(hit&&!networkFirst){e.waitUntil(net.catch(()=>{}));return hit;}
  try{const r=detailsFirst&&hit?await Promise.race([net,new Promise(res=>setTimeout(()=>res(null),2500))]):await net;
    if(r===null){e.waitUntil(net.catch(()=>{}));return hit;} /* stalled network: stale shard now, fresh lands in cache */
    if(hit&&(!(r.ok&&isJson(r))||netShapeInvalid))return hit; /* good cache beats bad network */
    return r;}
  catch(err){
    if(hit)return hit;
    return new Response(JSON.stringify({error:'offline'}),
      {status:503,headers:{'Content-Type':'application/json'}});
  }
}

self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||e.request.headers.has('range'))return;
  const url=new URL(e.request.url);

  if(url.origin!==location.origin){
    /* weserv URLs are /?url=... with no file extension, and a fetch()
       for one has no image destination, so the host alone identifies
       that image proxy; only verified image responses are ever
       stored, so this cannot cache an error page. */
    const isWeserv=url.hostname==='images.weserv.nl';
    const isCdnImg=(isWeserv||url.hostname==='profile.platocdn.com'||url.hostname.endsWith('.platocdn.com'))&&
      (isWeserv||e.request.destination==='image'||/\.(?:png|jpe?g|webp|gif|svg|avif)$/i.test(url.pathname));
    if(isCdnImg&&e.request.mode==='cors'){
      /* Credentialed requests keep plain browser handling: a public cached
         copy must not answer them, and their response must not be cached. */
      if(e.request.credentials==='include')return;
      e.respondWith(runtimeCacheFirst(e,IMG_CACHE,IMG_CAP,true));return;
    }
    if(isCdnImg&&e.request.mode==='no-cors'){
      e.respondWith(runtimeCacheFirst(e,IMG_CACHE,IMG_CAP));return;
    }
    return; /* everything else cross-origin: plain browser handling */
  }

  if(url.pathname===SCOPE_PATH+'sw.js')return; /* v544: update checks must never get a cached worker script */
  /* Shop live pricing config is fetched cache-busted (config.json?t=<now>):
     never serve it from, or store it in, the core cache. Each unique query
     variant used to pile up as its own core entry until trim(140) evicted
     category pages/runtime assets, and a repeated URL could replay stale
     prices cache-first. Plain browser handling (the fetch already sends
     cache:'no-store'). */
  if(url.pathname===SCOPE_PATH+'assets/shop/config.json')return;
  if(e.request.mode==='navigate'){e.respondWith(navigation(e,url));return;}
  if(url.pathname.startsWith(SCOPE_PATH+'data/')){e.respondWith(data(e));return;}

  /* cache-first for versioned app/styles/assets: URL version busts cache.
     Match only this version's cache so a not-yet-deleted old cache can
     never serve stale code during an update. Exact URL only: a fetch for
     a page or asset never gets a different page substituted. */
  e.respondWith((async()=>{
    const cache=await caches.open(C);
    const rel=url.pathname.startsWith(SCOPE_PATH)
      ?url.pathname.slice(SCOPE_PATH.length):'';
    /* v609 content-hash code: exact hash only. Unknown hash = old or
       future shell; never serve current bytes under it. */
    const codeRel=['app.js','assets/app-views.js','assets/app-profile.js','styles.css','assets/styles-views.css','assets/styles-profile.css'].includes(rel);
    const requestedH=url.searchParams.get('h');
    if(codeRel&&requestedH){
      const norm=new URL(e.request.url);norm.searchParams.delete('r');norm.searchParams.delete('v');
      if(requestedH!==ASSET_H[rel]){
        const old=await caches.match(norm.href);
        if(old&&expectedType(rel,old))return old;
        if(e.clientId&&self.clients&&self.clients.get)
          self.clients.get(e.clientId).then(c=>c&&c.postMessage({type:'OLD_VERSION_ASSET'})).catch(()=>{});
        return Response.error();
      }
      const cur=await cache.match(norm.href);
      if(cur&&expectedType(rel,cur))return cur;
      const prev=await caches.match(norm.href);
      if(prev&&expectedType(rel,prev)&&await bodyOk(rel,prev)){await cache.put(norm.href,prev.clone()).catch(()=>{});return prev;}
    }
    /* Old tabs: exact versioned JS/CSS only, never ignore the query. */
    const requested=url.searchParams.get('v');
    const mismatched=['app.js','assets/app-views.js','assets/app-profile.js','styles.css','assets/styles-views.css','assets/styles-profile.css'].includes(rel)
       && /^\d+$/.test(requested||'') && requested!==VERSION.slice(1);
    let futureVersion=false;
    if(mismatched){
      const oldName='plato-catalog-v'+requested;
      if((await caches.keys()).includes(oldName)){
        const old=await (await caches.open(oldName)).match(e.request);
        if(old&&expectedType(rel,old))return old;
      }
      if(+requested<+VERSION.slice(1)){
        /* v605 P2-1: an old tab must never receive current bytes
           under its old URL (mismatched builder in old shell).
           Signal the page so its error card prompts refresh. */
        if(e.clientId&&self.clients&&self.clients.get)
          self.clients.get(e.clientId).then(c=>c&&c.postMessage({type:'OLD_VERSION_ASSET'})).catch(()=>{});
        return Response.error();
      }
      futureVersion=true; /* fresh page, worker not yet updated:
        serve network bytes but never store under this cache */
    }
    const hit=await cache.match(e.request);
    const revalidate=rel==='manifest.webmanifest'||/^assets\/logo-(?:icon|maskable)/.test(rel)||/^assets\/fonts\/[\w-]+\.woff2$/.test(rel); /* v617 P3 same-name font updates reach existing users */
    if(hit&&!futureVersion&&(!revalidate||expectedType(rel,hit))){
      /* The manifest and install icons are unversioned and fetched
         rarely, so revalidate them in the background: a change then
         ships without waiting for the next version bump. Page icons
         (logo/coin/pip) stay pure cache-first here, since a
         background fetch per <img> would multiply requests; those
         are fetched fresh at install instead. */
      if(revalidate){
        e.waitUntil(fetch(e.request,{cache:'no-cache'}).then(async r=>{
          if(r.ok&&r.status===200&&expectedType(rel,r)&&await shapeOk(rel,r))
            await cache.put(e.request,isShapePath(rel)?await marked(r):r);
          else if(!(await shapeOk(rel,hit,true)))
            await cache.delete(e.request).catch(()=>{}); /* v536 G2: legacy shape-invalid manifest evicted, never kept */
        }).catch(()=>{}));
      }
      return hit;
    }
    try{
      const r=await fetch(e.request);
      const storable=rel.startsWith('assets/')||rel.startsWith('categories/')
        ||['index.html','manifest.webmanifest','robots.txt','sitemap.xml',
           'styles.css','app.js'].includes(rel);
      if(r.ok&&r.status===200&&storable&&!futureVersion&&expectedType(rel,r)
         &&await shapeOk(rel,r)&&await bodyOk(rel,r)){ /* v536 G2 + v664 hash verify */
        const cl=isShapePath(rel)?await marked(r):r.clone();
        e.waitUntil(cache.put(e.request,cl).then(()=>trim(C,140)).catch(()=>{}));
      }
      return r;
    }catch(err){
      if(e.request.destination==='image')
        return new Response(OFFLINE_IMG,{status:200,headers:{'Content-Type':'image/svg+xml'}});
      return Response.error();
    }
  })());
});
