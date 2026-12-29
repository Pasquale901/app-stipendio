// Prima la rete, così gli importi nuovi arrivano subito; senza internet usa la copia salvata.
const C="netto-v16",F=["./","index.html","manifest.webmanifest","titoli.woff2","icon-180.png","icon-192.png","icon-512.png"];
self.addEventListener("install",e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(F)))});
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("netto-")&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin||u.pathname==="/dati")return;
 const copia=()=>caches.match(e.request);
 e.respondWith(fetch(e.request).then(async r=>{if(r.status>=500)return await copia()||r;if(r.ok&&!r.redirected){const k=r.clone();e.waitUntil(caches.open(C).then(c=>c.put(e.request,k)))}return r}).catch(async()=>await copia()||Response.error()))});
