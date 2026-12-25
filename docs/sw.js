const CACHE='treino360-v1';
const FILES=['./','./index.html','./style.css','./app.js','./config.js','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('treino360-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==self.location.origin||u.search)return;
 // Não intercepte dados/autenticação; cache somente arquivos do aplicativo.
 if(!FILES.some(f=>new URL(f,self.registration.scope).pathname===u.pathname))return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const clone=r.clone();caches.open(CACHE).then(c=>c.put(e.request,clone));}return r;}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||Response.error())));
});
self.addEventListener('push',e=>{let data={title:'Treino 360',body:'Você tem um compromisso na agenda.'};try{data={...data,...e.data.json()}}catch{}e.waitUntil(self.registration.showNotification(data.title,{body:data.body,icon:'./icons/icon-192.png',badge:'./icons/icon-192.png',tag:data.tag||'treino360',data:{url:new URL('./#agenda',self.registration.scope).href}}));});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async clients=>{const url=e.notification.data.url;const client=clients.find(c=>c.url.startsWith(self.registration.scope));if(client){await client.focus();await client.navigate(url);}else await self.clients.openWindow(url);}));});
