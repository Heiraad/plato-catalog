/* Plato Catalog service worker v162.
   F28: required core is atomic (cache.addAll) - if any required file fails,
   install fails, this worker never activates and the old cache keeps serving.
   Old core caches are deleted only in activate, after the new core is
   complete and optional files have been fetched or copied from the old cache.
   F29: optional JSON precaches in the background of activation; CDN images
   and fonts runtime-cache with entry caps; data falls back to cache (then a
   JSON 503) when offline.
   Navigations: the home shell is a fallback only for the home path itself
   (scope root or its index.html). Category/other pages are network-first,
   fall back to their exact cached page offline, and otherwise get a
   self-contained offline page - never the home shell under a category URL,
   where its relative assets would resolve in the wrong directory.
   CDN images: only CORS-readable copies are ever stored (verified before
   caching), so one runtime cache safely answers both no-cors and CORS
   requests; an opaque response is never stored or replayed. */
const VERSION='v234';
const C='plato-catalog-'+VERSION;
const IMG_CACHE='plato-catalog-runtime-images-v1';
const KEEP=new Set([C,IMG_CACHE]);
const IMG_CAP=300;
const REQUIRED=['index.html','styles.css?v=234','app.js?v=234','data/items.json','assets/logo.jpg','assets/logo-icon.png','assets/default-avatar.jpg','assets/coin.png','assets/pip.png','manifest.webmanifest','assets/fonts/inter-latin.woff2'];
/* Small files the app needs soon: warmed at activation.
   Large/rare files (extra fonts, social preview): copied from the old
   cache at activation if present, network-warmed only on idle via
   WARM_OPTIONAL message, never competing with first paint. Item
   details are sharded and fetched on demand, never precached whole. */
const OPTIONAL=['assets/logo-icon-192.png','assets/logo-maskable-512.png','data/events.json','data/profile-assets.json','data/id-colors.json'];
const DEFERRED=['assets/social-preview.png','assets/fonts/inter-latin-ext.woff2','assets/fonts/vazirmatn-arabic.woff2','assets/fonts/vazirmatn-latin.woff2','assets/fonts/notosansarabic-arabic.woff2','assets/fonts/notosansarabic-latin.woff2'];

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

const PROTECTED=new Set([...REQUIRED,...OPTIONAL,...DEFERRED].map(u=>new URL(u,self.location.href).href));
async function trim(cacheName,cap){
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
      /* byte cap too: 300 animated images can be far heavier than
         300 badges. content-length is absent on opaque responses,
         those count as a conservative 250KB each. */
      const CAP=60*1024*1024; let total=0; const sized=[];
      for(const k of await cache.keys()){
        const r=await cache.match(k);
        const len=r?Number(r.headers.get('content-length'))||250*1024:0;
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
  /* Atomic: addAll rejects if any required request fails or is not 2xx,
     so a half-downloaded release can never replace a working one. */
  e.waitUntil((async()=>{
    const cache=await caches.open(C);
    /* Unchanged heavy core (items data, fonts, icons, manifest) is
       copied from the previous cache instead of re-downloaded on
       every version bump; only shell/code is fetched fresh. If no
       old copy exists it is fetched, so first install is complete. */
    const fresh=new Set(['index.html','styles.css?v=234','app.js?v=234']);
    const staged=await Promise.all(REQUIRED.map(async u=>{
      if(!fresh.has(u)){
        const old=await caches.match(u,{ignoreSearch:true});
        if(old)return [u,old.clone()];
      }
      const r=await fetch(new Request(u,{cache:'reload'}));
      if(!r.ok)throw new Error(u+' '+r.status);
      return [u,r];
    }));
    for(const [u,r] of staged)await cache.put(u,r);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate',e=>{
  e.waitUntil((async()=>{
    const cache=await caches.open(C);
    /* Optional precache: never blocks or fails activation. If the network
       is gone, copy the file from an old cache before that cache is deleted. */
    const saver=!!(self.navigator&&self.navigator.connection&&self.navigator.connection.saveData);
    const warm=async u=>{
      try{const r=await fetch(u,{cache:'no-cache'});if(!r.ok)throw new Error(r.status);await cache.put(u,r);}
      catch(err){
        const old=await caches.match(u,{ignoreSearch:true});
        if(old)await cache.put(u,old.clone()).catch(()=>{});
      }
    };
    await Promise.allSettled((saver?[]:OPTIONAL).map(warm));
    /* Deferred: preserve an old copy, do not download now. */
    await Promise.allSettled(DEFERRED.map(async u=>{
      if(await cache.match(u))return;
      const old=await caches.match(u,{ignoreSearch:true});
      if(old)await cache.put(u,old.clone()).catch(()=>{});
    }));
    /* New core is complete: now, and only now, drop old core caches.
       Runtime image/font caches (opaque and CORS alike) survive bumps. */
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith('plato-catalog-')&&!KEEP.has(k)).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message',e=>{
  if(e.data&&e.data.type==='SKIP_WAITING')self.skipWaiting();
  if(e.data&&e.data.type==='WARM_OPTIONAL'){
    const saver=!!(self.navigator&&self.navigator.connection&&self.navigator.connection.saveData);
    if(saver)return;
    e.waitUntil((async()=>{
      const cache=await caches.open(C);
      for(const u of DEFERRED){ /* sequential idle warm, no burst */
        if(await cache.match(u))continue;
        try{const r=await fetch(u,{cache:'no-cache'});
          if(r.ok)await cache.put(u,r)}catch(err){}
      }
    })());
  }
});

const OFFLINE_IMG='<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240"><rect width="100%" height="100%" fill="#16161c"/><text x="50%" y="52%" fill="#a3a3ad" font-family="sans-serif" font-size="15" text-anchor="middle">Offline</text></svg>';

/* Self-contained offline page for navigations with no exact cached copy:
   inline styles only, no relative assets to resolve in the wrong directory,
   and an absolute link back to the catalog home (the scope root). */
function offlinePage(){
  const home=SCOPE_PATH.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
  const html='<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'+
    '<meta name="viewport" content="width=device-width, initial-scale=1">'+
    '<meta name="color-scheme" content="dark"><title>Offline | Plato Catalog</title>'+
    '<style>:root{color-scheme:dark}*{box-sizing:border-box}'+
    'body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;'+
    'font-family:system-ui,-apple-system,\'Segoe UI\',Roboto,sans-serif;background:#0e0f13;color:#f2f0e6;line-height:1.55}'+
    'main{max-width:34rem;background:#171922;border:1px solid #2a2d3d;border-radius:16px;padding:28px}'+
    'h1{margin:0 0 .35em;font-size:1.6rem}p{color:#cfc9b8}'+
    '.actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:20px}'+
    'a,button{font:inherit;font-weight:700;border-radius:12px;padding:11px 20px;cursor:pointer}'+
    'a{background:#f5c542;color:#171307;text-decoration:none}'+
    'button{background:transparent;color:#f5c542;border:1px solid #f5c542}</style></head>'+
    '<body><main><h1>You are offline</h1>'+
    '<p>This page has not been saved on this device yet, so it cannot be shown without a connection. '+
    'Pages you have already opened, and the catalog home, still work offline.</p>'+
    '<div class="actions"><a href="'+home+'">Open Plato Catalog</a>'+
    '<button type="button" onclick="location.reload()">Try again</button></div>'+
    '</main></body></html>';
  return new Response(html,{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
}

async function runtimeCacheFirst(e,cacheName,cap,corsOnly){
  const cache=await caches.open(cacheName);
  const hit=await cache.match(e.request);
  if(hit&&(!corsOnly||hit.type==='cors'))return hit;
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
    const keep=r.ok&&r.type==='cors';
    if(keep){
      const cl=r.clone();
      e.waitUntil(cache.put(e.request,cl).then(()=>trim(cacheName,cap)).catch(()=>{}));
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
    const type=(r.headers.get('content-type')||'').toLowerCase();
    if(type&&!type.includes('text/html'))return;
    await cache.put(home?'index.html':key,r.clone()).catch(()=>{});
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
  catch(err){return exact||offlinePage();}
  if(r.ok)e.waitUntil(store(r));
  else if(r.status>=500&&exact)return exact;
  return r;
}

async function data(e){
  /* stale-while-revalidate, with a JSON 503 when offline and uncached.
     Query variants share one entry: cache-bust params cannot pile up. */
  const cache=await caches.open(C);
  const key=new URL(e.request.url); key.search='';
  const hit=await cache.match(key.href);
  const net=fetch(e.request,{cache:'no-cache'}).then(async r=>{
    if(r.ok)await cache.put(key.href,r.clone()).catch(()=>{});
    return r;
  });
  if(hit){e.waitUntil(net.catch(()=>{}));return hit;}
  try{return await net;}
  catch(err){
    return new Response(JSON.stringify({error:'offline'}),
      {status:503,headers:{'Content-Type':'application/json'}});
  }
}

self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||e.request.headers.has('range'))return;
  const url=new URL(e.request.url);

  if(url.origin!==location.origin){
    const isCdnImg=(url.hostname==='profile.platocdn.com'||url.hostname.endsWith('.platocdn.com')||url.hostname==='images.weserv.nl')&&
      (e.request.destination==='image'||/\.(?:png|jpe?g|webp|gif|svg|avif)$/i.test(url.pathname));
    if(isCdnImg&&e.request.mode==='cors'){
      /* Credentialed requests keep plain browser handling: a public cached
         copy must not answer them, and their response must not be cached. */
      if(e.request.credentials==='include')return;
      e.respondWith(runtimeCacheFirst(e,IMG_CACHE,IMG_CAP,true));return;
    }
    if(isCdnImg&&(e.request.mode==='no-cors'||e.request.mode==='navigate')){
      e.respondWith(runtimeCacheFirst(e,IMG_CACHE,IMG_CAP));return;
    }
    return; /* everything else cross-origin: plain browser handling */
  }

  if(e.request.mode==='navigate'){e.respondWith(navigation(e,url));return;}
  if(url.pathname.startsWith(SCOPE_PATH+'data/')){e.respondWith(data(e));return;}

  /* cache-first for versioned app/styles/assets: URL version busts cache.
     Match only this version's cache so a not-yet-deleted old cache can
     never serve stale code during an update. Exact URL only: a fetch for
     a page or asset never gets a different page substituted. */
  e.respondWith((async()=>{
    const cache=await caches.open(C);
    const hit=await cache.match(e.request);
    if(hit)return hit;
    try{
      const r=await fetch(e.request);
      if(r.ok&&r.status===200){
        const cl=r.clone();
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
