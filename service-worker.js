/* CIS Le Chesne Admin : mises à jour réseau prioritaire, hors-ligne en secours. */
const CACHE="cis-admin-vlhr-controle-v15-qr100x150-sans-trait-v9-formation-20261212-dates-v3";
const ASSETS=["./suivi-vsav.js?v=admin-depassement","./qr-pdf-local.js?v=100x150-sans-trait-v9","./qr-lots-admin.js?v=1","./maintenance-client.js","./inventaire-technique.js","./inventaire-technique.css","./fiche-garde.js","./fiche-garde-pdf.js","./fiche-garde.css","./fiche-fin-garde-modele.pdf","./pharmacie-rappels.js","./pharmacie-rappels.css","./formations-commun.js","./formations-import.js?v=dates-20261212-v3","./formations-admin.js","./formations-admin.css","./","./index.html","./controle-technique-vlhr.js?v=12","./controle-technique-vlhr-modele.png","./manifest.json","./travail-equipe.js?v=exports-tous-20261028","./vehicules-admin.js?v=ctech-horaires-v15"];
self.addEventListener("install",event=>{
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(async cache=>{
    await Promise.allSettled(ASSETS.map(asset=>cache.add(new Request(asset,{cache:"reload"}))));
  }));
});
self.addEventListener("activate",event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key.startsWith("cis-admin-")&&key!==CACHE).map(key=>caches.delete(key)));
  await self.clients.claim();
})()));
self.addEventListener("fetch",event=>{
  const request=event.request;
  if(request.method!=="GET")return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;
  // Le document HTML et les contrôles de version doivent toujours interroger le réseau.
  if(request.mode==="navigate"||url.pathname.endsWith("/index.html")||url.searchParams.has("_version")||url.searchParams.has("_maj")){
    event.respondWith((async()=>{
      try{
        const response=await fetch(new Request(request,{cache:"no-store"}));
        if(response.ok){const cache=await caches.open(CACHE);await cache.put("./index.html",response.clone());}
        return response;
      }catch(err){return await caches.match("./index.html")||Response.error();}
    })());
    return;
  }
  event.respondWith((async()=>{
    try{
      const response=await fetch(request);
      if(response.ok&&response.type==="basic"){
        const cache=await caches.open(CACHE);
        await cache.put(request,response.clone());
      }
      return response;
    }catch(err){return await caches.match(request)||Response.error();}
  })());
});
self.addEventListener("message",event=>{if(event.data?.type==="SKIP_WAITING")self.skipWaiting();});















