const V='money-v2';
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(V).then(c=>c.addAll(['./','config.js','online.js','gold.js','plus.js','manifest.json','icon.svg','https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js'])))});
self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
 if(e.request.method!=='GET'||![location.host,'cdn.jsdelivr.net','fonts.googleapis.com','fonts.gstatic.com'].includes(u.host))return;
 e.respondWith(fetch(e.request).then(r=>{const copy=r.clone();caches.open(V).then(c=>c.put(e.request,copy));return r}).catch(()=>caches.match(e.request)))});
