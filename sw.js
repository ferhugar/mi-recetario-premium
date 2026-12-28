const CACHE="recetario-ferhugar-v15";
const ASSETS=["./","./index.html","./assets/app.js?v=15","./assets/app.css?v=15","./cloud-config.js","./icon-192.png","./icon-512.png","./icon.svg","./apple-icon.png","./hero.webp","./manifest-recetario.json?v=15"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS.map(url=>new Request(url,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("recetario-ferhugar-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
function saveIncoming(id,value){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open("recetario-share-inbox",1);
  request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains("shares"))request.result.createObjectStore("shares")};
  request.onerror=()=>reject(request.error);
  request.onsuccess=()=>{
   const db=request.result,transaction=db.transaction("shares","readwrite");
   transaction.objectStore("shares").put(value,id);
   transaction.oncomplete=()=>{db.close();resolve()};
   transaction.onerror=()=>{db.close();reject(transaction.error)};
  };
 });
}
self.addEventListener("fetch",e=>{
 const target=new URL("share-inbox",self.registration.scope);
 if(e.request.method==="POST"&&new URL(e.request.url).pathname===target.pathname&&new URL(e.request.url).origin===target.origin){
  // Handle all shared content locally: no text, link or image is posted to GitHub.
  e.respondWith((async()=>{
   try{
    const data=await e.request.formData();
    const images=data.getAll("files").filter(f=>f instanceof File&&f.type.startsWith("image/"));
    const files=images.filter(f=>f.size<=15000000).slice(0,1);
    const id=crypto.randomUUID();
    await saveIncoming(id,{title:String(data.get("title")||"").slice(0,1000),text:String(data.get("text")||"").slice(0,50000),url:String(data.get("url")||"").slice(0,5000),files,warning:images.length>files.length?"Solo se importará la primera imagen válida de hasta 15 MB.":""});
    const redirect=new URL("./",self.registration.scope);redirect.searchParams.set("shared",id);return Response.redirect(redirect.href,303);
   }catch{const redirect=new URL("./",self.registration.scope);redirect.searchParams.set("share_error","1");return Response.redirect(redirect.href,303)}
  })());return;
 }
 if(e.request.method!=="GET"||!e.request.url.startsWith(self.registration.scope))return;
 if(new URL(e.request.url).pathname.endsWith("/version.json")){e.respondWith(fetch(e.request,{cache:"no-store"}));return;}
 e.respondWith(fetch(e.request,{cache:"no-cache"}).catch(async()=>{const cache=await caches.open(CACHE);return await cache.match(e.request)||(e.request.mode==="navigate"?await cache.match("./index.html"):Response.error());}));
});
