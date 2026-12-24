const base = self.registration.scope
const prefix = 'pentas-web-' + base + '-'
const cacheName = prefix + '__BUILD__'
const assets = __ASSETS__.map(name => new URL(name,base).href)
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(assets))))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const keys=await caches.keys()
 await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cacheName).map(k=>caches.delete(k)))
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return
 const u=new URL(e.request.url)
 u.search='';u.hash=''
 const url=u.href===base?assets[0]:u.href
 if(!assets.includes(url))return
 e.respondWith((async()=>{
  try{
   const response=await fetch(e.request)
   if(response.ok||response.status<500)return response
   return (await (await caches.open(cacheName)).match(url))||response
  }catch(error){
   const cached=await (await caches.open(cacheName)).match(url)
   if(cached)return cached
   throw error
  }
 })())
})
