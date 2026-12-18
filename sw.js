/* Plato Catalog service worker v155.
   F28: required core is atomic (cache.addAll) - if any required file fails,
   install fails, this worker never activates and the old cache keeps serving.
   Old core caches are deleted only in activate, after the new core is
   complete and optional files have been fetched or copied from the old cache.
   F29: optional JSON precaches in the background of activation; CDN images
   and fonts runtime-cache with entry caps; navigations/data fall back to
   cache (then a JSON 503 for data) when offline. */
const VERSION='v155';
const C='plato-catalog-'+VERSION;
const IMG_CACHE='plato-catalog-runtime-images-v1';
const FONT_CACHE='plato-catalog-runtime-fonts-v1';
const KEEP=new Set([C,IMG_CACHE,FONT_CACHE]);
const IMG_CAP=250, FONT_CAP=40;
const REQUIRED=['index.html','styles.css?v=155','app.js?v=155','data/items.json','data/events.json','assets/logo.png','assets/logo-icon.png','assets/default-avatar.jpg','assets/coin.png','assets/pip.png','manifest.webmanifest'];
const OPTIONAL=['data/details.json','data/profile-assets.json','data/id-colors.json','assets/social-preview.png'];

async function trim(cacheName,cap){
  try{
    const cache=await caches.open(cacheName);
    const keys=await cache.keys(); /* insertion order: oldest first */
    for(let i=0;i<keys.length-cap;i++)await cache.delete(keys[i]);
  }catch(e){}
}
const cacheable=r=>!!r&&(r.ok||r.type==='opaque');

self.addEventListener('install',e=>{
  /* Atomic: addAll rejects if any required request fails or is not 2xx,
     so a half-downloaded release can never replace a working one. */
  e.waitUntil((async()=>{
    const cache=await caches.open(C);
    await cache.addAll(REQUIRED.map(u=>new Request(u,{cache:'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate',e=>{
  e.waitUntil((async()=>{
    const cache=await caches.open(C);
    /* Optional precache: never blocks or fails activation. If the network
       is gone, copy the file from an old cache before that cache is deleted. */
    await Promise.allSettled(OPTIONAL.map(async u=>{
      try{await cache.add(new Request(u,{cache:'no-cache'}));}
      catch(err){
        const old=await caches.match(u,{ignoreSearch:true});
        if(old)await cache.put(u,old.clone()).catch(()=>{});
      }
    }));
    /* New core is complete: now, and only now, drop old core caches.
       Runtime image/font caches survive version bumps. */
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith('plato-catalog-')&&!KEEP.has(k)).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message',e=>{
  if(e.data&&e.data.type==='SKIP_WAITING')self.skipWaiting();
});

const OFFLINE_IMG='<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240"><rect width="100%" height="100%" fill="#16161c"/><text x="50%" y="52%" fill="#a3a3ad" font-family="sans-serif" font-size="15" text-anchor="middle">Offline</text></svg>';

async function runtimeCacheFirst(e,cacheName,cap){
  const cache=await caches.open(cacheName);
  const hit=await cache.match(e.request);
  if(hit)return hit;
  try{
    const r=await fetch(e.request);
    if(cacheable(r)){
      const cl=r.clone();
      e.waitUntil(cache.put(e.request,cl).then(()=>trim(cacheName,cap)).catch(()=>{}));
    }
    return r;
  }catch(err){
    if(e.request.destination==='image')
      return new Response(OFFLINE_IMG,{status:200,headers:{'Content-Type':'image/svg+xml'}});
    return Response.error();
  }
}

async function fontCss(e){
  /* Google Fonts CSS: stale-while-revalidate so a font update still lands. */
  const cache=await caches.open(FONT_CACHE);
  const hit=await cache.match(e.request);
  const net=fetch(e.request).then(async r=>{
    if(cacheable(r)){await cache.put(e.request,r.clone()).catch(()=>{});trim(FONT_CACHE,FONT_CAP);}
    return r;
  });
  if(hit){e.waitUntil(net.catch(()=>{}));return hit;}
  try{return await net;}catch(err){return Response.error();}
}

self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||e.request.headers.has('range'))return;
  const url=new URL(e.request.url);

  if(url.origin!==location.origin){
    if(url.hostname==='fonts.googleapis.com'){e.respondWith(fontCss(e));return;}
    if(url.hostname==='fonts.gstatic.com'){e.respondWith(runtimeCacheFirst(e,FONT_CACHE,FONT_CAP));return;}
    /* mode!=='cors': never serve an opaque cached image to a CORS request
       (drawer freeze-frame canvas, profile PNG download) - it would fail. */
    const isCdnImg=e.request.mode!=='cors'&&(url.hostname==='profile.platocdn.com'||url.hostname.endsWith('.platocdn.com'))&&
      (e.request.destination==='image'||/\.(?:png|jpe?g|webp|gif|svg|avif)$/i.test(url.pathname));
    if(isCdnImg){e.respondWith(runtimeCacheFirst(e,IMG_CACHE,IMG_CAP));return;}
    return; /* everything else cross-origin: plain browser handling */
  }

  const nav=e.request.mode==='navigate'||/\/(?:index\.html)?$/.test(url.pathname);
  const isData=url.pathname.includes('/data/');
  if(nav||isData){
    /* stale-while-revalidate, with a real offline fallback */
    e.respondWith((async()=>{
      const cache=await caches.open(C);
      let hit=await cache.match(e.request,{ignoreSearch:nav});
      if(!hit&&nav)hit=await cache.match('index.html');
      const net=fetch(e.request,{cache:'no-cache'}).then(async r=>{
        if(r.ok)await cache.put(e.request,r.clone()).catch(()=>{});
        return r;
      });
      if(hit){e.waitUntil(net.catch(()=>{}));return hit;}
      try{return await net;}
      catch(err){
        if(nav){
          const shell=await cache.match('index.html');
          if(shell)return shell;
        }
        if(isData)return new Response(JSON.stringify({error:'offline'}),
          {status:503,headers:{'Content-Type':'application/json'}});
        return Response.error();
      }
    })());
    return;
  }

  /* cache-first for versioned app/styles/assets: URL version busts cache.
     Match only this version's cache so a not-yet-deleted old cache can
     never serve stale code during an update. */
  e.respondWith((async()=>{
    const cache=await caches.open(C);
    const hit=await cache.match(e.request);
    if(hit)return hit;
    try{
      const r=await fetch(e.request);
      if(r.ok&&r.status===200){
        const cl=r.clone();
        e.waitUntil(cache.put(e.request,cl).catch(()=>{}));
      }
      return r;
    }catch(err){
      if(e.request.destination==='image')
        return new Response(OFFLINE_IMG,{status:200,headers:{'Content-Type':'image/svg+xml'}});
      return Response.error();
    }
  })());
});
