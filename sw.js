const C='plato-catalog-v124';
const CORE=['index.html','styles.css?v=124','app.js?v=124','data/items.json','data/details.json','assets/logo.png','assets/default-avatar.jpg','assets/logo-white.png','assets/coin.png','assets/pip.png','manifest.webmanifest'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>Promise.allSettled(CORE.map(u=>c.add(u)))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('plato-catalog-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const url=new URL(e.request.url);
  const sameOrigin=url.origin===location.origin;
  e.respondWith(fetch(e.request).then(r=>{
    if(sameOrigin&&r.ok&&r.status===200){const cl=r.clone();e.waitUntil(caches.open(C).then(c=>c.put(e.request,cl)).catch(()=>{}));}
    return r;
  }).catch(async()=>{
    const hit=await caches.match(e.request,{ignoreSearch:true});
    if(hit)return hit;
    if(e.request.mode==='navigate')return caches.match('index.html');
    return Response.error();
  }));
});
