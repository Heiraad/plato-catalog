const C='plato-catalog-v151';
const CORE=['index.html','styles.css?v=151','app.js?v=151','data/items.json','data/events.json','assets/logo.png','assets/logo-icon.png','assets/default-avatar.jpg','assets/coin.png','assets/pip.png','manifest.webmanifest'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>Promise.allSettled(CORE.map(u=>c.add(new Request(u,{cache:'reload'}))))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('plato-catalog-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const url=new URL(e.request.url);
  if(url.origin!==location.origin)return; /* cross-origin (CDN images, fonts): browser cache, never SW */
  const nav=e.request.mode==='navigate'||/\/(index\.html)?$/.test(url.pathname);
  const swr=nav||url.pathname.includes('/data/');
  if(swr){
    /* stale-while-revalidate: serve cache instantly, refresh it in the background */
    e.respondWith((async()=>{
      const cache=await caches.open(C);
      let hit=await cache.match(e.request,{ignoreSearch:nav});
      if(!hit&&nav)hit=await cache.match('index.html');
      const net=fetch(e.request,{cache:'no-cache'}).then(r=>{
        if(r.ok)return cache.put(e.request,r.clone()).catch(()=>{}).then(()=>r);
        return r;
      });
      if(hit){e.waitUntil(net.catch(()=>{}));return hit;}
      try{return await net;}catch(err){return Response.error();}
    })());
    return;
  }
  /* cache-first for versioned app/styles/assets: URL version busts cache */
  e.respondWith(caches.match(e.request).then(hit=>{
    if(hit)return hit;
    return fetch(e.request).then(r=>{
      if(r.ok&&r.status===200){const cl=r.clone();e.waitUntil(caches.open(C).then(c=>c.put(e.request,cl)).catch(()=>{}));}
      return r;
    });
  }));
});
