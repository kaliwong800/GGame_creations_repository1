const CACHE='apotheosis-studio-0.1.1-kingdom-throne-room-floor-one-v12';
self.addEventListener('install',event=>{event.waitUntil(self.skipWaiting());});
self.addEventListener('activate',event=>{event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(key=>(key.startsWith('gore-island-studio-')||key.startsWith('apotheosis-studio-'))&&key!==CACHE).map(key=>caches.delete(key)));await self.clients.claim();})());});
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET')return;
 const url=new URL(request.url);
 if(url.origin!==self.location.origin)return;
 // Godot packs are mutable fixed-name outputs. Never serve a stale cached PCK/WASM/JS
 // after a deploy: that can boot a placeholder and then reveal an older Hell world.
 if(url.pathname.includes('/game/')){
  event.respondWith(fetch(request,{cache:'no-store'}));
  return;
 }
 // The complete Creator scene is stored in IndexedDB, not localStorage's ~5 MB quota.
 if(url.pathname.endsWith('/__apotheosis_scene')){
  event.respondWith((async()=>{
   try{
    const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('apotheosis-creator-local',3);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
    const scene=await new Promise((resolve,reject)=>{const req=db.transaction('projects').objectStore('projects').get('gameScene');req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);});
    db.close();
    if(typeof scene!=='string'||!scene.length)return new Response('Scene not found',{status:404});
    return new Response(scene,{status:200,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
   }catch(error){return new Response('Scene storage unavailable',{status:503});}
  })());
  return;
 }
 // Binary Creator assets are served from IndexedDB without expanding them into localStorage.
 const assetMatch=url.pathname.match(/\/__apotheosis_asset\/([a-zA-Z0-9_-]+)$/);
 if(assetMatch){
  event.respondWith((async()=>{
   try{
    const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('apotheosis-creator-local',3);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
    const tx=db.transaction(['assets','assetBlobs']);
    const metaRequest=tx.objectStore('assets').get(assetMatch[1]);
    const blobRequest=tx.objectStore('assetBlobs').get(assetMatch[1]);
    const [record,blob]=await Promise.all([
     new Promise((resolve,reject)=>{metaRequest.onsuccess=()=>resolve(metaRequest.result||null);metaRequest.onerror=()=>reject(metaRequest.error);}),
     new Promise((resolve,reject)=>{blobRequest.onsuccess=()=>resolve(blobRequest.result||null);blobRequest.onerror=()=>reject(blobRequest.error);})
    ]);
    db.close();
    if(!record||!blob)return new Response('Asset not found',{status:404});
    return new Response(blob,{status:200,headers:{'Content-Type':record.type||'model/gltf-binary','Content-Length':String(record.size),'Cache-Control':'no-store','Accept-Ranges':'bytes'}});
   }catch(error){return new Response('Asset storage unavailable',{status:503});}
  })());
  return;
 }
 // Godot's index.wasm and index.pck are fixed-name build outputs; cache-first binaries can leave the iframe blank after an update.
 const freshAsset=request.mode==='navigate'||/\.(?:html|js|css|json|wasm|pck)$/i.test(url.pathname);
 if(freshAsset){
  event.respondWith(fetch(request,{cache:'no-store'}).then(response=>{if(response.ok)caches.open(CACHE).then(cache=>cache.put(request,response.clone()));return response;}).catch(()=>caches.match(request).then(hit=>hit||caches.match('./'))));
  return;
 }
 event.respondWith(caches.match(request).then(hit=>hit||fetch(request).then(response=>{if(response.ok)caches.open(CACHE).then(cache=>cache.put(request,response.clone()));return response;})));
});
