"use client";
import {useEffect,useState,useMemo,useRef,FormEvent} from "react";
import {ChefHat,BookOpen,Heart,CalendarDays,ShoppingBasket,Plus,Search,Clock,Users,ArrowUpRight,Trash2,Pencil,X,Check,Cloud,ImagePlus,Menu,Utensils,Timer,Download,Smartphone,RefreshCw,Blender,CookingPot,Flame,Microwave,Fan,FileText,ScanLine,ClipboardPaste,Video,Crop,Share2,Copy} from "lucide-react";
type InstallPrompt=Event & {prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>};
declare global {interface Window {__recetarioInstallPrompt?:InstallPrompt|null}}
import {type Rec, getConfig,getSession,connect,disconnect,saveLocal,localRecords,sync,importLocal} from "./cloud";
import {parseRecipe,identifyMethod} from "./recipeImport";
import {getSourceMethod,normalizeShared,readShared} from "./shareImport";
import {scanVideo,mergeFrames,extractOcrText,cleanIngredientText} from "./mediaOcr";
import CropEditor from "./CropEditor";
const APP_VERSION=15;
const cats=["Todas","Entrantes","Carnes","Pescados","Arroces y pasta","Verduras","Legumbres","Sopas y cremas","Postres","Salsas","Otros"];
const methods=[
 {name:"Thermomix",icon:Blender,description:"Robot de cocina"},
 {name:"Olla de cocción lenta",icon:CookingPot,description:"Cocción a baja temperatura"},
 {name:"Vitrocerámica",icon:Flame,description:"Cocina en placa"},
 {name:"Horno",icon:Microwave,description:"Asados y horneados"},
 {name:"Air fryer",icon:Fan,description:"Freidora de aire"}
];
const methodChoices=[...methods.map(m=>m.name),"Tradicional","Olla a presión","Plancha","Barbacoa","Robot de cocina"];
function methodName(value:any):string{
 const original=String(value||"Tradicional").trim();
 const normalized=original.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
 if(["olla lenta","olla de coccion lenta","olla coccion lenta","slow cooker"].includes(normalized))return "Olla de cocción lenta";
 if(["freidora de aire","air fryer","airfryer","air fliyer"].includes(normalized))return "Air fryer";
 return methods.find(m=>m.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")===normalized)?.name||original;
}
function recipeShareText(r:Rec):string {
 const clean=(v:unknown)=>String(v??"").trim();
 const title=clean(r.title)||"Receta";
 const meta=[methodName(r.method),clean(r.time)?clean(r.time)+" min":"",clean(r.servings)?clean(r.servings)+" personas":"",clean(r.difficulty)].filter(Boolean).join(" · ");
 const ingredients=clean(r.ingredients),steps=clean(r.steps),notes=clean(r.notes);
 const source=/^https?:\/\//i.test(clean(r.sourceUrl))?clean(r.sourceUrl):"";
 return [title,meta,ingredients?"INGREDIENTES\n"+ingredients:"",steps?"PREPARACIÓN\n"+steps:"",notes?"NOTAS\n"+notes:"",!ingredients&&!steps?clean(r.sourceText):"",source?"Fuente: "+source:""].filter(Boolean).join("\n\n");
}
const tabs=[{name:"Mis recetas",icon:BookOpen},{name:"Favoritas",icon:Heart},{name:"Menú semanal",icon:CalendarDays},{name:"Lista de compra",icon:ShoppingBasket}];
const blank={title:"",category:"Carnes",time:"",servings:"2",difficulty:"Fácil",ingredients:"",steps:"",notes:"",method:"Tradicional",photo:"",favorite:false};
const sample={...blank,title:"Pollo al limón y romero",time:"55",category:"Carnes",ingredients:"4 muslos de pollo\n1 limón\n2 dientes de ajo\n2 ramas de romero\nAceite de oliva\nSal y pimienta",steps:"Precalienta el horno a 200 °C.\nMezcla el aceite con el zumo de limón, ajo y romero.\nColoca el pollo en una fuente y pincela con la mezcla.\nHornea hasta que esté dorado y alcance 74 °C en el centro.",notes:"Acompaña con patatas o una ensalada."};
const days=["Lunes","Martes","Miércoles","Jueves","Viernes","Sábado","Domingo"];
function weekDate(offset:number){let d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7)+offset*7);return d;}
function dateKey(d:Date){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")}
export default function Home(){
 const [records,setRecords]=useState<Rec[]>([]),[tab,setTab]=useState("Mis recetas"),[query,setQuery]=useState(""),[cat,setCat]=useState("Todas"),[form,setForm]=useState<any>(null),[detail,setDetail]=useState<Rec|null>(null),[busy,setBusy]=useState(false),[status,setStatus]=useState("Guardado local"),[notice,setNotice]=useState(""),[mobile,setMobile]=useState(false),[shop,setShop]=useState(""),[week,setWeek]=useState(0),[checks,setChecks]=useState<string[]>([]),[step,setStep]=useState<number|null>(null),[sort,setSort]=useState("recent"),[timer,setTimer]=useState(0);
 const [installPrompt,setInstallPrompt]=useState<InstallPrompt|null>(()=>window.__recetarioInstallPrompt||null),[installGuide,setInstallGuide]=useState(false),[installed,setInstalled]=useState(false);
 const [cloudOpen,setCloudOpen]=useState(false),[cloudConfig,setCloudConfig]=useState(getConfig),[cloudEmail,setCloudEmail]=useState(getSession()?.email||""),[cloudPass,setCloudPass]=useState(""),[cloudError,setCloudError]=useState(""),[cloudBusy,setCloudBusy]=useState(false),[connected,setConnected]=useState(Boolean(getSession()));
 const [importOpen,setImportOpen]=useState(false),[importText,setImportText]=useState(""),[importTitle,setImportTitle]=useState(""),[importUrl,setImportUrl]=useState(""),[importPhoto,setImportPhoto]=useState(""),[keepCapture,setKeepCapture]=useState(false),[ocrBusy,setOcrBusy]=useState(false),[ocrProgress,setOcrProgress]=useState(0),[importError,setImportError]=useState("");
 const [shareDraft,setShareDraft]=useState<{title:string;text:string}|null>(null);
 const [cropDraft,setCropDraft]=useState<{source:File|string;target:"recipe"|"capture"}|null>(null);
 const [newVersion,setNewVersion]=useState<number|null>(null),[checkingUpdate,setCheckingUpdate]=useState(false),[updatingApp,setUpdatingApp]=useState(false);
 const pending=useRef(0),mutation=useRef(0),loadSeq=useRef(0),importRef=useRef<HTMLInputElement>(null);
 async function checkVersion(manual=false){
  if(manual)setCheckingUpdate(true);
  try{
   const url=new URL("./version.json",window.location.href);url.searchParams.set("t",String(Date.now()));
   const response=await fetch(url,{cache:"no-store"});
   if(!response.ok)throw Error();
   const data=await response.json();const latest=Number(data.version);
   if(!Number.isInteger(latest)||latest<1)throw Error();
   if(latest>APP_VERSION){setNewVersion(latest);if(manual)setNotice("Hay una nueva versión disponible.");}
   else{setNewVersion(null);if(manual)setNotice(latest===APP_VERSION?"Ya tienes la última versión (v"+APP_VERSION+").":"Tienes una versión más reciente que la publicada.");}
  }catch{if(manual)setNotice("No se pudo comprobar. Comprueba tu conexión e inténtalo de nuevo.");}
  finally{if(manual)setCheckingUpdate(false)}
 }
 async function applyUpdate(){
  if(!newVersion)return;
  if(form||importOpen||cropDraft||ocrBusy||cloudOpen||busy||pending.current){setNotice("Guarda o cierra la edición antes de actualizar.");return;}
  if(!navigator.onLine){setNotice("Conéctate a internet para actualizar.");return;}
  setUpdatingApp(true);
  try{
   if("serviceWorker" in navigator){
    const registration=await navigator.serviceWorker.getRegistration();
    if(registration)await Promise.race([registration.update().catch(()=>{}),new Promise(resolve=>setTimeout(resolve,3000))]);
   }
   const url=new URL(window.location.href);url.searchParams.set("v",String(newVersion));url.searchParams.set("_update",String(Date.now()));window.location.replace(url.href);
  }catch{setUpdatingApp(false);setNotice("No se pudo actualizar. Inténtalo otra vez.");}
 }
 useEffect(()=>{
  void checkVersion();const onFocus=()=>void checkVersion();const onVisible=()=>{if(document.visibilityState==="visible")void checkVersion();};
  window.addEventListener("focus",onFocus);document.addEventListener("visibilitychange",onVisible);
  const t=setInterval(()=>{if(document.visibilityState==="visible")void checkVersion()},60000);
  return()=>{clearInterval(t);window.removeEventListener("focus",onFocus);document.removeEventListener("visibilitychange",onVisible)}
 },[]);
 async function load(){if(pending.current)return;const seq=++loadSeq.current,rev=mutation.current;try{const local=await localRecords();if(seq===loadSeq.current&&rev===mutation.current)setRecords(local);if(!getSession()){setStatus("Guardado local · sin nube");return;}setStatus("Sincronizando…");const rows=await sync();if(seq===loadSeq.current&&rev===mutation.current){setRecords(rows);setStatus("Sincronizado")}}catch{setStatus("Sin conexión · guardado local")}}
 async function cloudLogin(e:FormEvent){e.preventDefault();setCloudBusy(true);setCloudError("");try{await connect(cloudConfig.url,cloudConfig.key,cloudEmail,cloudPass);setCloudPass("");const rows=await sync();setRecords(rows);setStatus("Sincronizado");setConnected(true);setCloudOpen(false);setNotice("Nube familiar conectada.");}catch(e){disconnect();setConnected(false);setCloudError(e instanceof Error?e.message:"No se pudo conectar")}finally{setCloudBusy(false)}}
 async function backupImport(file?:File){if(!file)return;try{const data=JSON.parse(await file.text());if(!Array.isArray(data))throw Error();const list=data.filter((r:any)=>r&&typeof r.id==="string"&&r.id.length<=120&&["recipe","shop","plan"].includes(r.kind)&&JSON.stringify(r).length<=800000&&(r.kind!=="recipe"||typeof r.title==="string"));if(!list.length)throw Error();if(!confirm("¿Importar "+list.length+" registros? Los identificadores existentes se conservan."))return;setRecords(await importLocal(list));setNotice("Copia importada");load()}catch{setNotice("No se pudo importar el archivo JSON")}finally{if(importRef.current)importRef.current.value=""}}
 useEffect(()=>{
  const media=window.matchMedia("(display-mode: standalone)");
  const update=()=>setInstalled(media.matches||Boolean((navigator as any).standalone));
  const prompt=(event:Event)=>{event.preventDefault();window.__recetarioInstallPrompt=event as InstallPrompt;setInstallPrompt(event as InstallPrompt)};
  const done=()=>{window.__recetarioInstallPrompt=null;setInstalled(true);setInstallPrompt(null);setInstallGuide(false)};
  update();window.addEventListener("beforeinstallprompt",prompt);window.addEventListener("appinstalled",done);media.addEventListener?.("change",update);
  if(window.__recetarioInstallPrompt)setInstallPrompt(window.__recetarioInstallPrompt);
  if("serviceWorker" in navigator)navigator.serviceWorker.register("./sw.js",{scope:"./",updateViaCache:"none"}).then(r=>r.update()).catch(e=>console.warn("No se pudo registrar la aplicación sin conexión",e));
  return()=>{window.removeEventListener("beforeinstallprompt",prompt);window.removeEventListener("appinstalled",done);media.removeEventListener?.("change",update)}
 },[]);
 async function installApp(){
  if(installed){setNotice("La aplicación ya está instalada");return;}
  const prompt=window.__recetarioInstallPrompt||installPrompt;
  if(!prompt){setInstallGuide(true);return;}
  window.__recetarioInstallPrompt=null;setInstallPrompt(null);
  try{await prompt.prompt();const choice=await prompt.userChoice;if(choice.outcome==="accepted"){setInstallGuide(false);setNotice("Instalación aceptada en el navegador.");}else setInstallGuide(true);}
  catch{setInstallGuide(true);setNotice("El navegador no ha abierto el instalador. Usa su menú de instalación.");}
 }
 useEffect(()=>{load();const h=()=>load();const v=()=>{if(document.visibilityState==="visible")load()};window.addEventListener("focus",h);document.addEventListener("visibilitychange",v);const i=setInterval(()=>{if(document.visibilityState==="visible")load()},10000);return()=>{window.removeEventListener("focus",h);document.removeEventListener("visibilitychange",v);clearInterval(i)}},[]);
 useEffect(()=>{if(!notice)return;const id=setTimeout(()=>setNotice(""),4000);return()=>clearTimeout(id)},[notice]);
 useEffect(()=>{if(timer<=0)return;const id=setInterval(()=>setTimer(t=>Math.max(0,t-1)),1000);return()=>clearInterval(id)},[timer]);
 const recipes=records.filter(r=>r.kind==="recipe"),shopping=records.filter(r=>r.kind==="shop"),plans=records.filter(r=>r.kind==="plan");
 async function save(rec:Rec,remove=false){pending.current++;mutation.current++;setBusy(true);try{const rows=await saveLocal(rec,remove);setRecords(rows);setStatus(getSession()?"Pendiente de sincronizar":"Guardado local · sin nube");return true}catch{setNotice("No se pudo guardar en el dispositivo.");return false}finally{pending.current--;mutation.current++;setBusy(pending.current>0);if(!pending.current)void load()}}
 function changeTab(t:string){setTab(t);setQuery("");setCat("Todas");setMobile(false)}
 const activeMethod=methods.find(m=>m.name===tab);
 const visible=useMemo(()=>recipes.filter(r=>(!activeMethod||methodName(r.method)===activeMethod.name)&&(tab!=="Favoritas"||r.favorite)&&(cat==="Todas"||r.category===cat)&&[r.title,r.ingredients,r.category,r.method,methodName(r.method)].join(" ").toLowerCase().includes(query.toLowerCase())).sort((a,b)=>sort==="az"?a.title.localeCompare(b.title):sort==="time"?Number(a.time||999)-Number(b.time||999):Number(b.created||0)-Number(a.created||0)),[recipes,tab,cat,query,sort]);
 function openImporter(){
  setImportText("");setImportTitle("");setImportUrl("");setImportPhoto("");setKeepCapture(false);setImportError("");setOcrProgress(0);setImportOpen(true);setMobile(false);
 }
 useEffect(()=>{
  const address=new URL(window.location.href),id=address.searchParams.get("shared"),failed=address.searchParams.has("share_error");
  if(!id&&!failed)return;
  address.searchParams.delete("shared");address.searchParams.delete("share_error");
  window.history.replaceState(null,"",address.href);
  openImporter();
  if(failed){setImportError("No se pudo recibir el contenido compartido. Puedes pegar el enlace aquí.");return;}
  if(id)readShared(id).then(item=>{
   if(!item){setImportError("No se encontró el contenido compartido.");return;}
   const share=normalizeShared(item);
   setImportTitle(share.title);setImportText(share.text);setImportUrl(share.url);setImportError(share.warning);
   if(share.files[0])void scanRecipes(share.files);
  }).catch(()=>setImportError("Error al leer el contenido compartido. Puedes pegarlo manualmente."));
 },[]);
 // External recipe transfers use a URL fragment, not a server query.
 useEffect(()=>{
  const receiveText=()=>{
   const address=new URL(window.location.href),params=new URLSearchParams(address.hash.slice(1));
   if(!params.has("receta"))return;
   const content=params.get("receta")||"",title=params.get("titulo")||"",source=params.get("origen")||"";
   address.hash="";window.history.replaceState(null,"",address.href);
   if(!content.trim())return;
   openImporter();setImportText(content.slice(0,45000));setImportTitle(title.slice(0,160));setImportUrl(source.slice(0,5000));
   if(content.length>45000)setImportError("El texto era demasiado largo. Revisa la receta antes de guardar.");
   else setNotice("Receta recibida. Revisa y clasifica para guardarla.");
  };
  receiveText();window.addEventListener("hashchange",receiveText);
  return()=>window.removeEventListener("hashchange",receiveText);
 },[]);
 async function scanRecipes(files:File[]){
  if(!files.length||ocrBusy)return;
  const images=files.filter(f=>f.type.startsWith("image/")&&f.size<=15000000).slice(0,8);
  if(!images.length){setImportError("Selecciona capturas o fotos de hasta 15 MB cada una.");return;}
  setOcrBusy(true);setImportError("");setOcrProgress(0);
  let worker:any,completed=0,failed=0;const frames:string[]=[];
  try{
   const tesseract=await import(new URL("./tesseract.esm.min.js",import.meta.url).href);
   const createWorker=tesseract.createWorker||tesseract.default?.createWorker;
   worker=await createWorker("spa",1,{workerPath:new URL("./ocr-worker.min.js",import.meta.url).href,workerBlobURL:false,logger:(m:any)=>{if(m.status==="recognizing text")setOcrProgress(Math.round((completed+(m.progress||0))*100/images.length));}});
   for(const file of images){
    try{
     const bitmap=await createImageBitmap(file);
     if(completed===0){const preview=document.createElement("canvas"),ratio=Math.min(1,1000/Math.max(bitmap.width,bitmap.height));preview.width=Math.max(1,Math.round(bitmap.width*ratio));preview.height=Math.max(1,Math.round(bitmap.height*ratio));preview.getContext("2d")!.drawImage(bitmap,0,0,preview.width,preview.height);setImportPhoto(preview.toDataURL("image/jpeg",.6));}
     bitmap.close();
     const result=await worker.recognize(file,{}, {text:true,blocks:true}),recognized=extractOcrText(result.data).trim();
     if(!recognized)throw Error("No se encontró texto legible.");
     frames.push(recognized);
    }catch{failed++;}
    completed++;setOcrProgress(Math.round(completed*100/images.length));
   }
   const recognized=mergeFrames(frames);if(recognized)setImportText(old=>old.trim()?old.trim()+"\n\n"+recognized:recognized);
   if(failed||images.length<files.length)setImportError(`${images.length-failed} capturas leídas. ${files.length-images.length+failed} no se pudieron importar. Revisa el texto y vuelve a seleccionar las que falten (máximo 8 capturas, 15 MB cada una).`);
  }catch(e){setImportError("No se pudo iniciar el lector de capturas. Comprueba la conexión e inténtalo otra vez. "+(e instanceof Error?e.message:""))}
  finally{if(worker)await worker.terminate().catch(()=>{});setOcrBusy(false)}
 }
 async function scanRecording(file?:File){
  if(!file||ocrBusy)return;
  setOcrBusy(true);setImportError("");setOcrProgress(0);let worker:any,index=0,total=1;
  try{
   const tesseract=await import(new URL("./tesseract.esm.min.js",import.meta.url).href);
   const createWorker=tesseract.createWorker||tesseract.default?.createWorker;
   worker=await createWorker("spa",1,{workerPath:new URL("./ocr-worker.min.js",import.meta.url).href,workerBlobURL:false,logger:(m:any)=>{if(m.status==="recognizing text")setOcrProgress(Math.round((index+(m.progress||0))*100/total));}});
   const result=await scanVideo(file,async(canvas,i,n)=>{index=i;total=n;return extractOcrText((await worker.recognize(canvas,{}, {text:true,blocks:true})).data)},setOcrProgress);
   setImportText(old=>old.trim()?old.trim()+"\n\n"+result.text:result.text);
   setImportError(result.failed?"Algunos fotogramas no eran legibles. Revisa si falta algún paso.":"Revisa que estén todos los ingredientes y pasos; la lectura automática puede omitir texto durante el desplazamiento.");
  }catch(e){setImportError(e instanceof Error?e.message:"No se pudo convertir el vídeo. Prueba con capturas.")}
  finally{if(worker)await worker.terminate().catch(()=>{});setOcrBusy(false)}
 }
 async function pasteRecipe(){
  try{const text=await navigator.clipboard.readText();if(text.trim()){const incoming=normalizeShared({title:"",text,url:""});if(incoming.url){setImportUrl(incoming.url);if(incoming.title)setImportTitle(incoming.title);if(incoming.text)setImportText(old=>old.trim()?old+"\n"+incoming.text:incoming.text);}else setImportText(old=>old.trim()?old+"\n"+text:text);}else setImportError("El portapapeles no contiene texto.");}
  catch{setImportError("Mantén pulsado el cuadro de texto y elige Pegar.");}
 }
 function reviewImported(){
  if(!importText.trim()&&!importUrl.trim()){setImportError("Añade el texto, una captura o el enlace de una receta.");return;}
  if(importText.length>45000){setImportError("La receta es demasiado extensa. Importa una receta cada vez.");return;}
  let url=importUrl.trim();
  if(url){try{const u=new URL(url);if(!["http:","https:"].includes(u.protocol))throw Error();url=u.href;}catch{setImportError("Introduce una dirección web válida o deja el origen vacío.");return;}}
  const known=getSourceMethod(url);const fallback=known||activeMethod?.name||"Tradicional";
  const parsed=parseRecipe(importText,url,fallback);
  if(known&&parsed.methodConfidence==="baja"){parsed.method=known;parsed.methodConfidence="alta";}
  const title=importTitle.trim()||parsed.title;
  const linkOnly=!!url&&!parsed.ingredients.trim()&&!parsed.steps.trim();
  setForm({...blank,...parsed,title,photo:keepCapture?importPhoto:"",difficulty:"Sin indicar",imported:true,linkOnly,servings:parsed.servings});
  setImportOpen(false);setDetail(null);
 }
 function add(){setForm({...blank,method:activeMethod?.name||blank.method});setDetail(null)}
 function open(r:Rec){setDetail(r);setChecks([]);setStep(null);setTimer(0)}
 async function submit(e:FormEvent){e.preventDefault();if(!form.title.trim())return;const rec={...form,id:form.id||crypto.randomUUID(),kind:"recipe",created:form.created||Date.now()};if(JSON.stringify(rec).length>800000){setNotice("La receta ocupa demasiado. Reduce la imagen o el texto.");return;}if(await save(rec)){setForm(null);setNotice("Receta guardada");}}
 async function toggle(r:Rec){const n={...r,favorite:!r.favorite};if(await save(n)){if(detail?.id===r.id)setDetail(n);setNotice(n.favorite?"Añadida a favoritas":"Eliminada de favoritas")}}
 function photo(file?:File){if(!file)return;if(!file.type.startsWith("image/")||file.size>30_000_000){setNotice("Selecciona una imagen de hasta 30 MB.");return;}setCropDraft({source:file,target:"recipe"});}
 function applyPhotoCrop(data:string){if(cropDraft?.target==="capture"){setImportPhoto(data);setKeepCapture(true);}else setForm((f:any)=>f?{...f,photo:data}:f);setCropDraft(null);}

 async function addShop(text:string){if(!text.trim())return;await save({id:crypto.randomUUID(),kind:"shop",title:text.trim(),done:false});setShop("")}
 async function ingredients(r:Rec){for(const i of String(r.ingredients||"").split("\n").map(x=>x.trim()).filter(Boolean)){if(!shopping.some(s=>!s.done&&s.title.toLowerCase()===i.toLowerCase()))await save({id:crypto.randomUUID(),kind:"shop",title:i,done:false})}setNotice("Lista de compra actualizada")}
 async function shareRecipe(r:Rec){
  const draft={title:String(r.title||"Receta"),text:recipeShareText(r)};
  try{if(typeof navigator.share==="function"&&(!navigator.canShare||navigator.canShare(draft))){await navigator.share(draft);return;}}catch(e){if(e instanceof Error&&e.name==="AbortError")return;}
  setShareDraft(draft);
 }
 async function copySharedRecipe(){
  if(!shareDraft)return;
  try{await navigator.clipboard.writeText(shareDraft.text);setNotice("Receta copiada. Ya puedes pegarla en cualquier aplicación.");}catch{const field=document.getElementById("share-recipe-text") as HTMLTextAreaElement|null;field?.focus();field?.select();setNotice("Texto seleccionado. Cópialo con Ctrl+C o mantén pulsado.");}
 }
 function downloadSharedRecipe(){
  if(!shareDraft)return;
  const url=URL.createObjectURL(new Blob([shareDraft.text],{type:"text/plain;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download=(shareDraft.title.replace(/[^\p{L}\p{N} _-]/gu,"").trim().slice(0,100)||"receta")+".txt";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
 }
 function exportRecipes(){const b=new Blob([JSON.stringify(records,null,2)],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="mi-recetario-respaldo.json";a.click();URL.revokeObjectURL(a.href)}
 const weekday=weekDate(week);
 return <div className="shell">
 <aside className={mobile?"sidebar show":"sidebar"}><div className="brand"><div className="brandicon"><ChefHat size={27}/></div><div><strong>Mi Recetario</strong><small>PREMIUM EDITION</small></div></div><div className="profile"><div className="avatar">FH</div><div><b>Ferhugar</b><span>Recetario familiar</span></div></div><nav>{tabs.map(t=><button key={t.name} className={tab===t.name?"nav active":"nav"} onClick={()=>changeTab(t.name)}><t.icon size={20}/>{t.name}{t.name==="Mis recetas"&&<span className="count">{recipes.length}</span>}</button>)}</nav><div className="sidebottom">{!installed&&<button className="nav installNav" onClick={()=>{setMobile(false);installApp()}}><Smartphone size={19}/>Instalar aplicación</button>}<button className="nav importNav" onClick={openImporter}><ScanLine size={19}/>Importar receta / captura / vídeo</button><button className="nav" onClick={()=>{setMobile(false);setCloudOpen(true)}}><Cloud size={19}/> Nube familiar</button><button className="nav" onClick={exportRecipes}><Download size={19}/>Copia de seguridad</button><button className="nav" onClick={()=>importRef.current?.click()}><ImagePlus size={19}/>Importar copia</button><input type="file" accept=".json,application/json" hidden ref={importRef} onChange={e=>backupImport(e.target.files?.[0])}/><button className="nav versionNav" disabled={checkingUpdate} onClick={()=>checkVersion(true)}><RefreshCw size={18}/><span>{checkingUpdate?"Buscando…":"Buscar actualización"}<small>Versión {APP_VERSION}</small></span>{newVersion&&<i className="updateDot"/>}</button><button className="sync syncBtn" onClick={()=>load()} title="Sincronizar ahora"><Cloud size={18}/>{status}<RefreshCw size={14}/></button></div></aside>
 <main><header><button className="mobileMenu" onClick={()=>setMobile(!mobile)} aria-label="Abrir menú"><Menu/></button><div className="breadcrumbs">Nuestra cocina <span>/</span> {tab}</div><button className="versionBadge" onClick={()=>checkVersion(true)} disabled={checkingUpdate} aria-label="Buscar actualización, versión instalada" title="Buscar actualización"><RefreshCw size={14}/><span>v{APP_VERSION}</span>{newVersion&&<i className="updateDot"/>}</button>{!installed&&<button className="outline installHeader" onClick={installApp}><Smartphone size={17}/> Instalar</button>}<button className="gold small" onClick={add}><Plus size={19}/> Nueva receta</button></header>
 {newVersion&&<div className="updateBanner" role="status"><div><strong>Nueva versión {newVersion} disponible</strong><small>Versión instalada: {APP_VERSION} · Tus datos se conservan.</small></div><button className="gold" disabled={updatingApp} onClick={applyUpdate}>{updatingApp?"Actualizando…":"Actualizar ahora"}</button></div>}
 <section className="content">
 {tab==="Mis recetas"&&<div className="hero"><div className="herotext"><span className="eyebrow"><Utensils size={16}/> COCINA FAMILIAR</span><h1>Tu cocina,<br/><em>tu estilo.</em></h1><p>Compartid vuestras recetas y tenedlas siempre a mano.</p><div className="heroActions"><button className="gold" onClick={add}><Plus size={20}/> Añadir receta</button><button className="gold" onClick={openImporter}><ScanLine size={19}/> Importar receta / captura / vídeo</button></div></div><div className="heromark"><ChefHat size={100}/><span>FH</span></div></div>}
 {(tab==="Mis recetas"||activeMethod)&&<section className="methodSection"><div className="methodHead"><h2>Recetas por tipo de cocción</h2>{activeMethod&&<button className="outline" onClick={()=>changeTab("Mis recetas")}>Todas las recetas</button>}</div><div className="methodGrid">{methods.map(m=><button key={m.name} className={"methodCard "+(tab===m.name?"chosen":"")} onClick={()=>changeTab(m.name)} aria-pressed={tab===m.name}><span className="methodIcon"><m.icon size={25}/></span><strong>{m.name}</strong><span className="methodDescription">{m.description}</span><span className="methodCount">{recipes.filter(r=>methodName(r.method)===m.name).length} recetas</span></button>)}</div></section>}
 {(tab==="Mis recetas"||tab==="Favoritas"||activeMethod)&&<><div className="stats"><div><BookOpen/><div><strong>{recipes.length}</strong><span>Recetas guardadas</span></div></div><div><Heart/><div><strong>{recipes.filter(r=>r.favorite).length}</strong><span>Favoritas</span></div></div><div><ShoppingBasket/><div><strong>{shopping.filter(r=>!r.done).length}</strong><span>En la compra</span></div></div></div><div className="sectionhead"><div><h2>{activeMethod?"Recetas con "+activeMethod.name:tab==="Favoritas"?"Mis favoritas":"Mi colección"}</h2><p>{visible.length} {visible.length===1?"receta":"recetas"}</p></div><select value={sort} onChange={e=>setSort(e.target.value)} aria-label="Ordenar"><option value="recent">Más recientes</option><option value="az">Nombre A–Z</option><option value="time">Menor tiempo</option></select></div><div className="filters"><label className="search"><Search size={20}/><input placeholder="Buscar receta o ingrediente…" value={query} onChange={e=>setQuery(e.target.value)}/></label><div className="chips">{cats.map(c=><button className={cat===c?"chip selected":"chip"} onClick={()=>setCat(c)} key={c}>{c}</button>)}</div></div>
 {visible.length>0?<div className="cards">{visible.map(r=><article key={r.id} className="recipe"><button className="cover" onClick={()=>open(r)}>{r.photo?<img src={r.photo} alt={r.title}/>:<div className="placeholder"><ChefHat size={52}/></div>}<span className="category">{r.category}</span></button><button className={"heart "+(r.favorite?"liked":"")} onClick={()=>toggle(r)} aria-label="Favorita"><Heart size={20} fill={r.favorite?"currentColor":"none"}/></button><button className="recipebody" onClick={()=>open(r)}><h3>{r.title}</h3><div className="meta"><span><Clock size={15}/>{r.time||"—"} min</span><span><Users size={15}/>{r.servings||"—"} pers.</span><span>{r.difficulty}</span></div><div className="methodTag">{methodName(r.method)}{r.sourceUrl&&!r.ingredients&&!r.steps?" · Enlazada":""}</div></button></article>)}</div>:<div className="empty"><ChefHat size={43}/><h3>{activeMethod?"Aún no hay recetas con "+activeMethod.name:recipes.length?"No hay recetas que coincidan":"Tu recetario empieza aquí"}</h3><p>{activeMethod?"Añade una receta a este apartado o cambia los filtros.":recipes.length?"Prueba con otros filtros o añade una receta.":"Añade los platos que cocinas habitualmente para crear tu colección."}</p><button className="gold" onClick={add}><Plus size={18}/> Nueva receta</button>{!recipes.length&&!activeMethod&&<button className="link" onClick={()=>setForm({...sample})}>Probar con una receta de ejemplo</button>}</div>}</>}
 {tab==="Lista de compra"&&<><div className="pageheading"><h1>Lista de compra</h1><p>{shopping.filter(x=>x.done).length} de {shopping.length} productos comprados</p></div><form className="inlineform" onSubmit={e=>{e.preventDefault();addShop(shop)}}><input placeholder="Añadir producto…" value={shop} onChange={e=>setShop(e.target.value)}/><button className="gold" disabled={busy}><Plus size={20}/> Añadir</button></form><div className="listpanel">{!shopping.length?<p className="muted">No hay productos. Añade ingredientes desde una receta o escribe uno arriba.</p>:shopping.map(r=><div className="listrow" key={r.id}><button className={"checkbox "+(r.done?"done":"")} onClick={()=>save({...r,done:!r.done})} aria-label="Marcar producto">{r.done&&<Check size={18}/>}</button><span className={r.done?"strike":""}>{r.title}</span><button className="iconbtn" aria-label="Eliminar producto" onClick={()=>save(r,true)}><Trash2 size={18}/></button></div>)}</div></>}
 {tab==="Menú semanal"&&<><div className="pageheading"><h1>Menú semanal</h1><p>Organiza tus comidas y cenas con tus propias recetas.</p></div><div className="weeknav"><button className="outline" onClick={()=>setWeek(week-1)}>Anterior</button><strong>{weekday.toLocaleDateString("es-ES",{day:"numeric",month:"long"})} – {new Date(weekday.getTime()+6*86400000).toLocaleDateString("es-ES",{day:"numeric",month:"long"})}</strong><button className="outline" onClick={()=>setWeek(week+1)}>Siguiente</button></div><div className="weekgrid">{days.map((day,index)=>{let d=new Date(weekday);d.setDate(d.getDate()+index);let key=dateKey(d);return <div className="day" key={key}><h3>{day} <span>{d.getDate()}</span></h3>{["Comida","Cena"].map(meal=>{const id="plan-"+key+"-"+meal;const p=plans.find(x=>x.id===id);return <label key={meal}>{meal}<select value={p?.recipeId||""} onChange={e=>e.target.value?save({id,kind:"plan",recipeId:e.target.value}):p&&save(p,true)}><option value="">Sin planificar</option>{recipes.map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select></label>})}</div>})}</div></>}
 </section><footer>FERHUGAR <span>·</span> MI RECETARIO PREMIUM <span>·</span> VERSIÓN {APP_VERSION}</footer></main>
 {importOpen&&<div className="overlay"><div className="modal importModal"><div className="modalhead"><div><span className="eyebrow">IMPORTACIÓN INTELIGENTE</span><h2>Importar receta</h2></div><button className="iconbtn" disabled={ocrBusy} onClick={()=>setImportOpen(false)} aria-label="Cerrar"><X/></button></div><p>Sube hasta 8 capturas en orden o un vídeo de pantalla de hasta 60 segundos (100 MB). El lector convierte el texto en tu dispositivo. Desplaza despacio y detente en cada apartado para obtener mejores resultados.</p><div className="importActions"><label className={"gold importPhotoButton "+(ocrBusy?"disabled":"")}><ScanLine size={20}/>{ocrBusy?"Convirtiendo a texto…":"Subir capturas y convertir a texto"}<input type="file" accept="image/*" multiple disabled={ocrBusy} onChange={e=>{const files=Array.from(e.target.files||[]);e.target.value="";void scanRecipes(files)}}/></label><label className={"gold importPhotoButton "+(ocrBusy?"disabled":"")}><Video size={20}/> Subir vídeo y convertir a texto<input type="file" accept="video/*,.mp4,.mov,.webm,.m4v" disabled={ocrBusy} onChange={e=>{const file=e.target.files?.[0];e.target.value="";void scanRecording(file)}}/></label><button className="outline" onClick={pasteRecipe} disabled={ocrBusy}><ClipboardPaste size={20}/> Pegar texto o enlace</button></div>{ocrBusy&&<div className="ocrProgress"><span>{ocrProgress?("Reconociendo texto · "+ocrProgress+"%"):"Preparando lector de texto…"}</span><progress value={ocrProgress||undefined} max={100}/></div>}{importPhoto&&<div className="importPreview"><img src={importPhoto} alt="Captura de la receta"/><label><input type="checkbox" checked={keepCapture} onChange={e=>setKeepCapture(e.target.checked)}/> Guardar también la primera captura como foto</label><button type="button" className="outline" disabled={ocrBusy} onClick={()=>setCropDraft({source:importPhoto,target:"capture"})}><Crop size={17}/> Recortar</button></div>}<label className="importField">Nombre de la receta (opcional)<input value={importTitle} onChange={e=>setImportTitle(e.target.value)} placeholder="Ej. Crema de calabacín"/></label><label className="importField">Texto de la receta<textarea rows={10} value={importText} onChange={e=>setImportText(e.target.value)} placeholder={"Nombre de la receta\nIngredientes…\nPreparación…"}/></label>{importText.trim()&&<button className="outline" disabled={ocrBusy} onClick={async()=>{try{await navigator.clipboard.writeText(importText);setNotice("Texto copiado")}catch{setImportError("Selecciona el texto y cópialo manualmente.")}}}><ClipboardPaste size={18}/> Copiar texto reconocido</button>}<label className="importField">Enlace de origen (opcional)<input type="url" value={importUrl} onChange={e=>setImportUrl(e.target.value)} placeholder="https://…"/></label>{importUrl.trim()&&!importText.trim()&&<p className="muted">Se guardará una ficha con el enlace original. Para incluir ingredientes y pasos, pega el texto o sube una captura. Puede que la aplicación de origen solicite iniciar sesión.</p>}{(importText.trim()||importUrl.trim())&&<div className="importSuggestion"><strong>Tipo detectado: {getSourceMethod(importUrl)||identifyMethod(importText,importTitle,activeMethod?.name||"Tradicional").method}</strong><p>Podrás revisarlo y cambiarlo antes de guardar.</p></div>}{importError&&<p className="cloudError" role="alert">{importError}</p>}<div className="modalactions"><button className="outline" disabled={ocrBusy} onClick={()=>setImportOpen(false)}>Cancelar</button><button className="gold" disabled={ocrBusy||(!importText.trim()&&!importUrl.trim())} onClick={reviewImported}><Check size={18}/> Revisar y clasificar</button></div></div></div>}
 {form&&<div className="overlay"><div className="modal"><div className="modalhead"><div><span className="eyebrow">MI RECETARIO</span><h2>{form.id?"Editar receta":form.imported?"Revisar receta importada":"Nueva receta"}</h2></div><button className="iconbtn" onClick={()=>setForm(null)} aria-label="Cerrar"><X/></button></div><form onSubmit={submit}>{form.imported&&<div className="importSuggestion"><strong>Tipo sugerido: {methodName(form.method)}</strong><p>{form.linkOnly?"Se guardará como receta enlazada. Puedes añadir ingredientes y pasos cuando los tengas.":form.methodConfidence==="alta"?"Comprueba los datos reconocidos antes de guardar.":form.methodAlternatives?.length>1?"Se han detectado varios métodos. Selecciona el apartado correcto.":"No se ha podido identificar con seguridad el método. Revisa y selecciona el correcto."}</p></div>}<label className="upload">{form.photo?<img src={form.photo} alt="Foto de receta"/>:<><ImagePlus size={28}/><span>Añadir foto del plato</span></>}<input type="file" accept="image/*" onChange={e=>{const file=e.target.files?.[0];e.target.value="";photo(file)}}/></label>{form.photo&&<div className="photoTools"><button type="button" className="outline" onClick={()=>setCropDraft({source:form.photo,target:"recipe"})}><Crop size={18}/> Recortar imagen</button></div>}<div className="fields"><label className="full">Nombre de la receta<input required value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Ej. Lentejas estofadas"/></label><label>Categoría<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{cats.slice(1).map(c=><option key={c}>{c}</option>)}</select></label><label>Tipo de cocción<select value={methodName(form.method)} onChange={e=>setForm({...form,method:e.target.value})}>{[...new Set([...methodChoices,methodName(form.method)])].map(x=><option key={x}>{x}</option>)}</select></label><label>Tiempo (min)<input type="number" min="0" value={form.time} onChange={e=>setForm({...form,time:e.target.value})}/></label><label>Personas<input type="number" min="1" value={form.servings} onChange={e=>setForm({...form,servings:e.target.value})}/></label><label>Dificultad<select value={form.difficulty} onChange={e=>setForm({...form,difficulty:e.target.value})}>{["Fácil","Media","Difícil","Sin indicar"].map(x=><option key={x}>{x}</option>)}</select></label><label className="full">Ingredientes (uno por línea)<textarea rows={5} value={form.ingredients} onChange={e=>setForm({...form,ingredients:e.target.value})} placeholder="200 g de arroz…"/><button type="button" className="outline" onClick={()=>setForm({...form,ingredients:cleanIngredientText(form.ingredients,true)})}><ScanLine size={16}/> Limpiar símbolos de ingredientes</button></label><label className="full">Preparación (un paso por línea)<textarea rows={5} value={form.steps} onChange={e=>setForm({...form,steps:e.target.value})} placeholder="Preparar los ingredientes…"/></label><label className="full">Notas y trucos<textarea rows={3} value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></label><label className="full">Enlace de origen (opcional)<input type="url" placeholder="https://…" value={form.sourceUrl||""} onChange={e=>setForm({...form,sourceUrl:e.target.value})}/></label>{form.imported&&form.sourceText&&<details className="full sourceText"><summary>Texto original importado</summary><pre>{form.sourceText}</pre></details>}</div><div className="modalactions"><button type="button" className="outline" onClick={()=>setForm(null)}>Cancelar</button><button className="gold" disabled={busy}><Check size={19}/> Guardar receta</button></div></form></div></div>}
 {detail&&<div className="overlay"><div className="modal detail"><div className="modalhead"><div><span className="eyebrow">{detail.category}</span><h2>{detail.title}</h2></div><button className="iconbtn" onClick={()=>setDetail(null)} aria-label="Cerrar"><X/></button></div>{detail.photo&&<img className="detailphoto" src={detail.photo} alt={detail.title}/>}<div className="meta big"><span><Clock size={17}/>{detail.time||"—"} min</span><span><Users size={17}/>{detail.servings||"—"} personas</span><span>{methodName(detail.method)}</span></div><div className="actions"><button className="gold" onClick={()=>shareRecipe(detail)}><Share2 size={18}/> Compartir receta</button><button className="outline" onClick={()=>toggle(detail)}><Heart size={18} fill={detail.favorite?"currentColor":"none"}/> Favorita</button><button className="outline" onClick={()=>{setForm({...detail});setDetail(null)}}><Pencil size={18}/> Editar</button><button className="outline" onClick={async()=>{if(confirm("¿Eliminar esta receta?")&&await save(detail,true))setDetail(null)}}><Trash2 size={17}/> Eliminar</button></div>{detail.sourceUrl&&!detail.ingredients&&!detail.steps&&<div className="importSuggestion"><strong>Receta enlazada</strong><p>Abre la fuente original para ver la receta completa. Puedes editar esta ficha para añadir los ingredientes y la preparación.</p></div>}<h3>Ingredientes</h3>{String(detail.ingredients||"").split("\n").filter(Boolean).map((s,i)=><div className="listrow" key={i}><button className={"checkbox "+(checks.includes("i"+i)?"done":"")} onClick={()=>setChecks(c=>c.includes("i"+i)?c.filter(x=>x!=="i"+i):[...c,"i"+i])} aria-label="Marcar ingrediente">{checks.includes("i"+i)&&<Check size={16}/>}</button><span className={checks.includes("i"+i)?"strike":""}>{s}</span></div>)}<button className="outline space" onClick={()=>ingredients(detail)}><ShoppingBasket size={19}/> Añadir a la compra</button><h3>Preparación</h3>{String(detail.steps||"").split("\n").filter(Boolean).map((s,i)=><div className={"step "+(step===i?"current":"")} key={i}><button onClick={()=>setStep(step===i?null:i)}>{i+1}</button><p>{s}</p></div>)}{detail.notes&&<><h3>Notas y trucos</h3><p className="notes">{detail.notes}</p></>}{typeof detail.sourceUrl==="string"&&/^https?:\/\//i.test(detail.sourceUrl)&&<p className="sourceLink"><a href={detail.sourceUrl} target="_blank" rel="noopener noreferrer">Abrir receta original{getSourceMethod(detail.sourceUrl)==="Thermomix"?" en Cookidoo / Thermomix":""}</a></p>}{detail.sourceText&&<details className="sourceText"><summary>Texto original importado</summary><pre>{detail.sourceText}</pre></details>}<div className="timer"><Timer/><strong>{Math.floor(timer/60)}:{String(timer%60).padStart(2,"0")}</strong><button className="outline" onClick={()=>{const m=Number(prompt("Minutos del temporizador","5"));if(m>0&&m<=1440)setTimer(Math.round(m*60))}}>Temporizador</button>{timer>0&&<button className="iconbtn" onClick={()=>setTimer(0)} aria-label="Detener temporizador"><X/></button>}</div></div></div>}
 {shareDraft&&<div className="overlay"><div className="modal" role="dialog" aria-modal="true" aria-label="Compartir receta"><div className="modalhead"><div><h2>Compartir receta</h2><p>Copia el texto para enviarlo por WhatsApp, correo u otra aplicación.</p></div><button className="iconbtn" onClick={()=>setShareDraft(null)} aria-label="Cerrar compartir"><X/></button></div><div className="fields"><label className="full">Texto de la receta<textarea id="share-recipe-text" readOnly rows={10} value={shareDraft.text} onFocus={e=>e.currentTarget.select()}/></label></div><div className="modalactions"><button className="outline" onClick={downloadSharedRecipe}><Download size={18}/> Descargar texto</button><button className="gold" onClick={copySharedRecipe}><Copy size={18}/> Copiar receta</button></div></div></div>}
 {cloudOpen&&<div className="overlay"><div className="modal installModal"><div className="modalhead"><div><span className="eyebrow">SINCRONIZACIÓN PRIVADA</span><h2>Nube familiar</h2></div><button className="iconbtn" onClick={()=>setCloudOpen(false)} aria-label="Cerrar"><X/></button></div>{connected?<><p>Sesión iniciada como {getSession()?.email}. Las recetas se sincronizan mientras la aplicación está abierta y hay conexión.</p><div className="modalactions"><button className="outline" onClick={()=>{disconnect();setConnected(false);setStatus("Guardado local · sin nube")}}>Cerrar sesión</button><button className="gold" onClick={()=>{load();setCloudOpen(false)}}>Sincronizar ahora</button></div></>:<form onSubmit={cloudLogin}><p>Conecta una cuenta familiar. Si todavía no hay una base de datos configurada, tus recetas se guardan en este dispositivo.</p><div className="fields"><label className="full">URL del proyecto Supabase<input type="url" required placeholder="https://tu-proyecto.supabase.co" value={cloudConfig.url} onChange={e=>setCloudConfig({...cloudConfig,url:e.target.value})}/></label><label className="full">Clave publicable (anon o publishable)<input required placeholder="sb_publishable_…" value={cloudConfig.key} onChange={e=>setCloudConfig({...cloudConfig,key:e.target.value})}/></label><label className="full">Correo electrónico<input autoComplete="email" type="email" required value={cloudEmail} onChange={e=>setCloudEmail(e.target.value)}/></label><label className="full">Contraseña<input autoComplete="current-password" type="password" required value={cloudPass} onChange={e=>setCloudPass(e.target.value)}/></label></div>{cloudError&&<p role="alert" className="cloudError">{cloudError}</p>}<div className="modalactions"><button className="gold" disabled={cloudBusy}>{cloudBusy?"Conectando…":"Conectar con la nube"}</button></div></form>}</div></div>}
 {installGuide&&<div className="overlay"><div className="modal installModal"><div className="modalhead"><div><span className="eyebrow">PREMIUM EDITION</span><h2>Instalar Mi Recetario</h2></div><button className="iconbtn" onClick={()=>setInstallGuide(false)} aria-label="Cerrar"><X/></button></div><img src="./icon-192.png" width="72" height="72" alt="Icono Mi Recetario" className="installIcon"/><p>Abre esta página desde Chrome, Edge o Safari. No necesitas ChatGPT ni una suscripción para utilizarla.</p><div className="installSteps"><div><h3>Android · Chrome</h3><p>Menú de los tres puntos → Instalar aplicación o Añadir a pantalla de inicio.</p></div><div><h3>PC · Google Chrome</h3><p>Abre el enlace en una pestaña normal (no de incógnito). Pulsa ⋮ arriba a la derecha → Enviar, guardar y compartir → Instalar página como aplicación. También puedes pulsar el icono de instalar de la barra de direcciones si aparece.</p><h3>PC · Microsoft Edge</h3><p>Menú ⋯ → Aplicaciones → Instalar este sitio como una aplicación.</p></div><div><h3>iPhone · Safari</h3><p>Pulsa Compartir → Añadir a pantalla de inicio.</p></div></div>{installPrompt&&<button className="gold" onClick={installApp}>Instalar ahora</button>}<button className="outline" onClick={async()=>{try{await navigator.clipboard.writeText(new URL("./",location.href).href);setNotice("Enlace copiado. Ábrelo en Chrome o Edge.")}catch{setNotice("Copia la dirección desde la barra del navegador.")}}}>Copiar enlace de instalación</button><button className="gold" onClick={()=>setInstallGuide(false)}>Entendido</button></div></div>}
 {cropDraft&&<CropEditor source={cropDraft.source} onCancel={()=>setCropDraft(null)} onApply={applyPhotoCrop}/>}
 {notice&&<div className="toast" role="status">{notice}</div>}
 </div>
}
