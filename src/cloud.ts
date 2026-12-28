export type Rec={id:string;kind:string;[key:string]:any};
type Change={id:string;record:Rec|null;revision:string};
type Snapshot={records:Rec[];changes:Change[]};
type Config={url:string;key:string};
type Session={access_token:string;refresh_token:string;expires_at:number;email:string};
const KEY="mi-recetario-premium";
const blank:Snapshot={records:[],changes:[]};
export function getConfig():Config {
 const defaults=(window as any).RECETARIO_CLOUD_CONFIG||{};
 try{return JSON.parse(localStorage.getItem(KEY+":cloud")||"null")||{url:defaults.url||"",key:defaults.key||""}}catch{return {url:defaults.url||"",key:defaults.key||""}}
}
export function getSession():Session|null{try{return JSON.parse(localStorage.getItem(KEY+":session")||"null")}catch{return null}}
let dbPromise:Promise<IDBDatabase>|null=null;
function db(){if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{let r=indexedDB.open(KEY,1);r.onupgradeneeded=()=>r.result.createObjectStore("data");r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});return dbPromise}
async function read():Promise<Snapshot>{let d=await db();return new Promise((resolve,reject)=>{let t=d.transaction("data"),r=t.objectStore("data").get("snapshot");r.onsuccess=()=>resolve(r.result||blank);r.onerror=()=>reject(r.error)})}
async function write(value:Snapshot){let d=await db();await new Promise<void>((resolve,reject)=>{let t=d.transaction("data","readwrite");t.objectStore("data").put(value,"snapshot");t.oncomplete=()=>resolve();t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}
let tail:Promise<any>=Promise.resolve();
function locked<T>(f:()=>Promise<T>):Promise<T>{const run=tail.then(f,f);tail=run.catch(()=>{});return run}
export function localRecords(){return locked(async()=>(await read()).records)}
export function saveLocal(rec:Rec,remove=false){return locked(async()=>{let s=await read();s={records:[...s.records.filter(x=>x.id!==rec.id),...(remove?[]:[rec])],changes:[...s.changes.filter(x=>x.id!==rec.id),{id:rec.id,record:remove?null:rec,revision:crypto.randomUUID()}]};await write(s);return s.records})}
export function importLocal(list:Rec[]){return locked(async()=>{let s=await read();let map=new Map(s.records.map(r=>[r.id,r])),changes=new Map(s.changes.map(c=>[c.id,c]));for(const r of list){if(map.has(r.id))continue;map.set(r.id,r);changes.set(r.id,{id:r.id,record:r,revision:crypto.randomUUID()})}s={records:[...map.values()],changes:[...changes.values()]};await write(s);return s.records})}
function parseConfig(url:string,key:string){let u=new URL(url.trim());if(u.protocol!=="https:"||!u.hostname.endsWith(".supabase.co")||u.pathname!=="/"||u.search||u.hash)throw Error("La URL debe ser la dirección HTTPS del proyecto Supabase.");const k=key.trim();if(!k||k.startsWith("sb_secret_"))throw Error("Introduce únicamente la clave publicable (publishable o anon). Nunca la clave secreta.");if(k.split(".").length===3){try{let v=JSON.parse(atob(k.split(".")[1].replace(/-/g,"+").replace(/_/g,"/")));if(v.role!=="anon")throw Error()}catch{throw Error("Solo se admite una clave anon pública.")}}else if(!k.startsWith("sb_publishable_"))throw Error("Clave publicable no válida.");return {url:u.origin,key:k}}
async function json(url:string,opts:RequestInit){const r=await fetch(url,opts);if(!r.ok){let msg="Error de conexión ("+r.status+")";try{const e=await r.json();msg=e.msg||e.message||e.error_description||msg}catch{}throw Error(msg)}let raw=await r.text();return raw?JSON.parse(raw):null}
function authHeaders(c:Config){return {"apikey":c.key,"Content-Type":"application/json"}}
function storeSession(result:any,email:string){if(!result.access_token||!result.refresh_token)throw Error("Sesión no válida.");let s={access_token:result.access_token,refresh_token:result.refresh_token,expires_at:Date.now()+Number(result.expires_in||3600)*1000,email:result.user?.email||email};localStorage.setItem(KEY+":session",JSON.stringify(s));return s}
export async function connect(url:string,key:string,email:string,password:string){let c=parseConfig(url,key);let old=getConfig();if(old.url&&old.url!==c.url){const local=await localRecords();if(local.length)throw Error("Este dispositivo ya contiene recetas de otro proyecto. Exporta una copia antes de cambiar de base de datos.")}let r=await json(c.url+"/auth/v1/token?grant_type=password",{method:"POST",headers:authHeaders(c),body:JSON.stringify({email:email.trim(),password})});localStorage.setItem(KEY+":cloud",JSON.stringify(c));return storeSession(r,email)}
let refresh:Promise<Session>|null=null;
async function session(c:Config){const s=getSession();if(!s)throw Error("Inicia sesión");if(s.expires_at>Date.now()+60000)return s;if(!refresh)refresh=json(c.url+"/auth/v1/token?grant_type=refresh_token",{method:"POST",headers:authHeaders(c),body:JSON.stringify({refresh_token:s.refresh_token})}).then(x=>storeSession(x,s.email)).finally(()=>{refresh=null});return refresh}
export function disconnect(){localStorage.removeItem(KEY+":session")}
async function request(path:string,init:RequestInit={}){const c=getConfig();if(!c.url||!c.key)throw Error("Configura la nube familiar");const s=await session(c);return json(c.url+"/rest/v1/"+path,{...init,headers:{apikey:c.key,Authorization:"Bearer "+s.access_token,"Content-Type":"application/json",...init.headers}})}
let inFlight:Promise<Rec[]>|null=null;
export function sync():Promise<Rec[]>{if(inFlight)return inFlight;inFlight=(async()=>{
 if(!getSession())return localRecords();
 const memberships=await request("recetario_members?select=user_id&limit=1");if(!Array.isArray(memberships)||!memberships.length)throw Error("La cuenta no pertenece al recetario familiar.");
 // Send only changed records, never overwrite the complete family collection.
 const queue=await locked(async()=>(await read()).changes);
 for(const ch of queue){
   if(ch.record)await request("recetario_records?on_conflict=id",{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({id:ch.id,kind:ch.record.kind,payload:ch.record,updated_at:new Date().toISOString()})});
   else await request("recetario_records?id=eq."+encodeURIComponent(ch.id),{method:"DELETE",headers:{Prefer:"return=minimal"}});
   await locked(async()=>{let s=await read();await write({...s,changes:s.changes.filter(x=>x.revision!==ch.revision)})});
 }
 const result:Rec[]=[];let offset=0;
 for(;;){let rows=await request("recetario_records?select=id,kind,payload&order=id&limit=100&offset="+offset);if(!Array.isArray(rows))throw Error("Respuesta de nube incorrecta");for(const row of rows)result.push({...row.payload,id:row.id,kind:row.kind});if(rows.length<100)break;offset+=rows.length;}
 return locked(async()=>{let s=await read(),map=new Map(result.map(r=>[r.id,r]));for(const ch of s.changes){if(ch.record)map.set(ch.id,ch.record);else map.delete(ch.id)}s={records:[...map.values()],changes:s.changes};await write(s);return s.records});
 })().finally(()=>{inFlight=null});return inFlight}
