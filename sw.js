const C='plato-catalog-v126';
const CORE=['index.html','styles.css?v=126','app.js?v=126','data/items.json','data/details.json','assets/logo.png','assets/default-avatar.jpg','assets/logo-white.png','assets/coin.png','assets/pip.png','manifest.webmanifest'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>Promise.allSettled(CORE.map(u=>c.add(new Request(u,{cache:'reload'}))))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('plato-catalog-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const url=new URL(e.request.url);
  if(url.origin!==location.origin)return; /* CDN images: browser cache, never SW */
  const fresh=e.request.mode==='navigate'||/\/(index\.html)?$/.test(url.pathname)||url.pathname.includes('/data/');
  if(fresh){
    /* network-first, bypass HTTP cache so Pages max-age cannot pin stale index/data */
    e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{
      if(r.ok){const cl=r.clone();e.waitUntil(caches.open(C).then(c=>c.put(e.request,cl)).catch(()=>{}));}
      return r;
    }).catch(async()=>{
      const hit=await caches.match(e.request,{ignoreSearch:true});
      if(hit)return hit;
      if(e.request.mode==='navigate')return caches.match('index.html');
      return Response.error();
    }));
    return;
  }
  /* stale-while-revalidate for versioned app/styles/assets */
  e.respondWith(caches.match(e.request,{ignoreSearch:false}).then(hit=>{
    const net=fetch(e.request).then(r=>{
      if(r.ok&&r.status===200){const cl=r.clone();e.waitUntil(caches.open(C).then(c=>c.put(e.request,cl)).catch(()=>{}));}
      return r;
    }).catch(()=>hit||Response.error());
    return hit||net;
  }));
});
