export type SharedRecipe={title:string;text:string;url:string;files?:File[];warning?:string};
export function getSourceMethod(url:string){
 try{
  const host=new URL(url).hostname.toLowerCase().replace(/^www\./,"");
  if(/^(?:[a-z0-9-]+\.)*cookidoo\.(?:[a-z]{2}|com(?:\.[a-z]{2})?)$/.test(host)||/^(?:[a-z0-9-]+\.)*thermomix\.(?:[a-z]{2}|com(?:\.[a-z]{2})?)$/.test(host))return "Thermomix";
 }catch{}
 return "";
}
export function normalizeShared(share:SharedRecipe){
 const maybeLink=(share.url||"").trim()||share.text.match(/https?:\/\/[^\s<>]+/i)?.[0]||"";
 let url=maybeLink.replace(/[),.;]+$/,"");
 try{const u=new URL(url);if(!["http:","https:"].includes(u.protocol))url="";}catch{url=""}
 let text=(share.text||"").split(/\r?\n/).map(line=>line.replace(/https?:\/\/[^\s<>]+/gi,"").trim()).filter(Boolean).join("\n");
 let title=(share.title||"").trim();
 if(/^(?:cookidoo(?:®)?|thermomix(?:®)?|compartir receta|receta)$/i.test(title))title="";
 text=text.replace(/^(?:mira (?:esta )?receta que he encontrado en cookidoo(?:®)?|echa un vistazo a esta receta(?: en cookidoo(?:®)?)?|he encontrado esta receta en cookidoo(?:®)?)\s*[:!.-]*\s*/i,"").trim();
 if(!title&&text.length<=160&&!text.includes("\n")){title=text;text="";}
 return {title:title.slice(0,160),text:text.slice(0,45000),url,files:share.files||[],warning:share.warning||""};
}
export function readShared(id:string):Promise<SharedRecipe|null>{
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open("recetario-share-inbox",1);
  request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains("shares"))request.result.createObjectStore("shares");};
  request.onerror=()=>reject(request.error);
  request.onsuccess=()=>{
   const db=request.result;const tx=db.transaction("shares","readwrite"),store=tx.objectStore("shares"),get=store.get(id);let value:SharedRecipe|null=null;
   get.onsuccess=()=>{value=get.result||null;if(value)store.delete(id)};
   tx.oncomplete=()=>{db.close();resolve(value)};tx.onerror=()=>{db.close();reject(tx.error)}
  };
 });
}
