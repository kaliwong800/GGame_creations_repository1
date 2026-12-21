const CACHE='islandfall-creator-v2';
const SHELL=['./','./manifest.webmanifest','./icon.svg'];
const THREE='https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.js';

self.addEventListener('install',e=>{
 e.waitUntil((async()=>{
  const c=await caches.open(CACHE);
  await c.addAll(SHELL);
  try{
   const r=await fetch(THREE,{mode:'cors'});
   if(r.ok)await c.put(THREE,r);
  }catch{}
  await self.skipWaiting();
 })());
});

self.addEventListener('activate',e=>{
 e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k!==CACHE)await caches.delete(k);
  await self.clients.claim();
 })());
});

self.addEventListener('fetch',e=>{
 const req=e.request,u=new URL(req.url);
 if(req.method!=='GET')return;
 if(u.origin!==location.origin&&u.href!==THREE)return;
 e.respondWith((async()=>{
  const c=await caches.open(CACHE);
  const isPage=req.mode==='navigate'||u.pathname.endsWith('.html')||u.pathname.endsWith('/');
  if(isPage){
   try{
    const fresh=await fetch(req,{cache:'no-store'});
    if(fresh.ok)await c.put(req,fresh.clone());
    return fresh;
   }catch{
    return (await c.match(req))||(await c.match('./'))||Response.error();
   }
  }
  const hit=await c.match(req);
  if(hit)return hit;
  try{
   const fresh=await fetch(req);
   if(fresh.ok)await c.put(req,fresh.clone());
   return fresh;
  }catch{return Response.error();}
 })());
});
