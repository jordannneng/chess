/* Offline cache. build.py fills in VERSION and FILES, so every deploy gets a fresh cache. */
const VERSION='__VERSION__',CACHE='opening-trainer-'+VERSION,FILES=__FILES__;
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('opening-trainer-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('message',e=>{if(e.data==='update')self.skipWaiting()});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  e.respondWith(caches.open(CACHE).then(async c=>{
    if(r.mode==='navigate')return (await c.match('./'))||fetch(r);
    return (await c.match(r,{ignoreSearch:true}))||fetch(r);
  }));
});
