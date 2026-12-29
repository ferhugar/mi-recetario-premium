import {searchClassic,lookupClassic} from "./classicRecipes";
export type OnlineMeal={id:string;title:string;url:string;source:"Wikilibros"|"TheMealDB"|"Cocina casera";language:"es"|"en";photo?:string;photoCredit?:string;photoLink?:string;time?:number;servings?:number;category?:string;reference?:string};
export type OnlineDetails=OnlineMeal&{ingredients:string;steps:string;revision:string;method:string;originalTitle?:string;translated?:boolean};
const API="https://es.wikibooks.org/w/api.php";
const PREFIX="Artes culinarias/Recetas/";
const clean=(s:string)=>s.replace(/\s+/g," ").trim();
const norm=(s:string)=>clean(s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase());
export function queryTerm(input:string){const q=clean(input).replace(/^(?:hoy\s+|b[uú]scame\s+|recomi[eé]ndame\s+|dame\s+|quiero\s+(?:(?:hacer|cocinar|preparar|comer)\s+)?|una\s+receta\s+de\s+|recetas?\s+(?:de|con)\s+)+/i,"").replace(/^mucha[s]?\s+/i,"").slice(0,100);return /^carnes$/i.test(q)?"carne":q||"pollo"}
async function request(params:Record<string,string>,signal?:AbortSignal){const r=await fetch(API+"?"+new URLSearchParams({format:"json",formatversion:"2",origin:"*",...params}),{signal,credentials:"omit",cache:"no-store"});if(!r.ok)throw Error("Fuente no disponible");const data=await r.json();if(data.error)throw Error("Fuente no disponible");return data}
function entry(row:any):OnlineMeal|null{if(!row||!/^\d+$/.test(String(row.pageid))||typeof row.title!=="string"||!row.title.startsWith(PREFIX))return null;const title=row.title.slice(PREFIX.length);if(!title||title.includes("/"))return null;return {id:"wiki:"+String(row.pageid),title,source:"Wikilibros",language:"es",url:"https://es.wikibooks.org/wiki/"+encodeURIComponent(row.title.replace(/ /g,"_")).replace(/%2F/g,"/")}}
async function searchWiki(query:string,signal?:AbortSignal):Promise<OnlineMeal[]>{
 const q=queryTerm(query).replace(/["|<>:]/g," ").trim()||"pollo",prefix=PREFIX+q.charAt(0).toUpperCase()+q.slice(1).toLowerCase();
 const responses=await Promise.allSettled([request({action:"query",list:"allpages",apprefix:prefix,aplimit:"18"},signal),request({action:"query",list:"search",srsearch:'"'+q+'" prefix:"'+PREFIX+'"',srlimit:"18",srnamespace:"0"},signal)]);
 if(responses.every(r=>r.status==="rejected"))throw Error("Fuente no disponible");
 const rows=responses.flatMap(r=>r.status==="fulfilled"?[...(r.value.query?.allpages||[]),...(r.value.query?.search||[])]:[]);
 const results=new Map<string,OnlineMeal>();for(const row of rows){const e=entry(row);if(e)results.set(e.id,e)}
 return [...results.values()].slice(0,16);
}
const MEAL_API="https://www.themealdb.com/api/json/v1/1/";
const categories:Record<string,string>={pollo:"Chicken",pasta:"Pasta",pescado:"Seafood",verduras:"Vegetarian",legumbres:"Vegetarian",postres:"Dessert",cerdo:"Pork",ternera:"Beef",carne:"Beef"};
const foodTerms:Record<string,string>={pollo:"chicken",pasta:"pasta",arroz:"rice",pescado:"fish",verduras:"vegetables",legumbres:"beans",huevos:"egg",huevo:"egg",patatas:"potato",patata:"potato",garbanzos:"chickpeas",lentejas:"lentils",salmon:"salmon",merluza:"hake",bacalao:"cod",cerdo:"pork",ternera:"beef",carne:"beef",tomate:"tomato",limon:"lemon",queso:"cheese",champiñones:"mushrooms",champiñon:"mushroom",champinones:"mushrooms",espaguetis:"spaghetti",macarrones:"macaroni",tarta:"cake",sopa:"soup",ensalada:"salad",atun:"tuna",calabacin:"zucchini",berenjena:"aubergine",pimiento:"pepper",postres:"dessert",curry:"curry",gambas:"prawns",pan:"bread",tortilla:"omelette",lasaña:"lasagna",lasana:"lasagna"};
function mealImage(input:unknown){try{const u=new URL(String(input||""));return u.protocol==="https:"&&["www.themealdb.com","themealdb.com"].includes(u.hostname)&&u.pathname.startsWith("/images/media/meals/")?u.href:""}catch{return ""}}
async function mealRequest(path:string,signal?:AbortSignal){const r=await fetch(MEAL_API+path,{signal,credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer"});if(!r.ok)throw Error("TheMealDB no disponible");const d=await r.json();return Array.isArray(d.meals)?d.meals:[]}
function mealEntry(row:any):OnlineMeal|null{if(!row||!/^\d+$/.test(String(row.idMeal))||typeof row.strMeal!=="string")return null;const id=String(row.idMeal);return {id:"meal:"+id,title:row.strMeal.slice(0,200),source:"TheMealDB",language:"en",url:"https://www.themealdb.com/meal/"+id,photo:mealImage(row.strMealThumb),photoCredit:"Foto: TheMealDB",photoLink:"https://www.themealdb.com/meal/"+id}}
async function searchMeals(query:string,signal?:AbortSignal,homeStyle=false):Promise<OnlineMeal[]>{
 const q=norm(queryTerm(query));const words=q.split(/\s+/).filter(w=>!["de","con","al","a","la","el","en","y","para"].includes(w));const english=words.map(w=>foodTerms[w]||w).join(" ");const category=categories[q];const term=words.find(w=>foodTerms[w])||words[0]||"chicken";const ingredient=foodTerms[term]||term;
 const paths=["search.php?"+new URLSearchParams({s:english})];if(category){paths.push("filter.php?"+new URLSearchParams({c:category}));if(q==="carne")for(const c of ["Chicken","Pork","Lamb"])paths.push("filter.php?"+new URLSearchParams({c}));}else paths.push("filter.php?"+new URLSearchParams({i:ingredient.replace(/ /g,"_")}));
 const res=await Promise.allSettled(paths.map(p=>mealRequest(p,signal)));if(res.every(r=>r.status==="rejected"))throw Error("TheMealDB no disponible");const found=new Map<string,OnlineMeal>();for(const row of res.flatMap(r=>r.status==="fulfilled"?r.value:[])){const e=mealEntry(row);if(e)found.set(e.id,e)}
 if(homeStyle){const areas=await Promise.allSettled(["Spanish","Italian"].map(a=>mealRequest("filter.php?"+new URLSearchParams({a}),signal)));const allowed=new Set(areas.flatMap(x=>x.status==="fulfilled"?x.value:[]).map(row=>String(row.idMeal)));return [...found.values()].filter(r=>allowed.has(r.id.split(":")[1])).slice(0,18)}
 return [...found.values()].slice(0,18);
}
function deadline<T>(task:(signal:AbortSignal)=>Promise<T>,parent:AbortSignal|undefined,ms:number){const c=new AbortController();const abort=()=>c.abort();if(parent?.aborted)c.abort();parent?.addEventListener("abort",abort,{once:true});const timer=setTimeout(abort,ms);return task(c.signal).finally(()=>{clearTimeout(timer);parent?.removeEventListener("abort",abort)})}
export function searchClassicOnline(query:string,method="Cualquiera"):OnlineMeal[]{return searchClassic(queryTerm(query),method).map(r=>({id:r.id,title:r.title,url:r.url,source:"Cocina casera",language:"es",time:r.time,servings:r.servings,category:r.category,reference:r.reference}))}
export async function searchOnlineRecipes(query:string,signal?:AbortSignal,style:"casera"|"todos"="casera",method="Cualquiera"):Promise<OnlineMeal[]>{
 const classics=searchClassicOnline(query,method);
 const results=await Promise.allSettled([deadline(s=>searchWiki(query,s),signal,6500),deadline(s=>searchMeals(query,s,style==="casera"),signal,6500)]);
 if(results.every(r=>r.status==="rejected")&&!classics.length)throw Error("Fuentes no disponibles");
 const wiki=results[0].status==="fulfilled"?results[0].value:[],meals=results[1].status==="fulfilled"?results[1].value:[];
 const combined:OnlineMeal[]=[];for(let i=0;i<Math.max(wiki.length,meals.length);i++){if(wiki[i])combined.push(wiki[i]);if(meals[i])combined.push(meals[i])}return [...classics,...combined];
}
const ingredientHeading=/^ingredientes?(?:\s*\(.*\))?[:\s]*$/i;
const stepsHeading=/^(?:preparacion|procedimiento|elaboracion|modo de preparacion|instrucciones|pasos|como se prepara)[:\s]*$/i;
const heading=(root:ParentNode,re:RegExp)=>Array.from(root.querySelectorAll("h1,h2,h3,h4,h5,h6,b,strong,span,p,th,td")).find(el=>re.test(norm(el.textContent||""))&&!Array.from(el.children).some(child=>re.test(norm(child.textContent||""))));
function extract(root:ParentNode){return Array.from(root.querySelectorAll("li,p")).filter(el=>!el.querySelector("li,p")&&!el.closest(".references,.navbox,.metadata")).map(el=>clean(el.textContent||"")).filter(s=>s&&!ingredientHeading.test(norm(s))&&!stepsHeading.test(norm(s))).join("\n")}
function section(h:Element|undefined,end?:Element){
 if(!h)return "";const cell=h.closest("td,th");if(cell&&(!end||!cell.contains(end))){const value=extract(cell);if(value)return value;const clone=cell.cloneNode(true) as Element;heading(clone,ingredientHeading)?.remove();heading(clone,stepsHeading)?.remove();clone.querySelectorAll("br").forEach(br=>br.replaceWith("\n"));return (clone.textContent||"").split("\n").map(clean).filter(Boolean).join("\n")}
 const start=h.closest("h1,h2,h3,h4,h5,h6,p")||h;const next=end?.closest("h1,h2,h3,h4,h5,h6,p")||end;
 const range=h.ownerDocument.createRange();range.setStartAfter(start);
 if(next&&(start.compareDocumentPosition(next)&4))range.setEndBefore(next);else{const after=Array.from(h.ownerDocument.querySelectorAll("h1,h2,h3,h4,h5,h6")).find(el=>start.compareDocumentPosition(el)&4);if(after)range.setEndBefore(after);else range.setEndAfter(h.ownerDocument.body.lastChild||start)}
 return extract(range.cloneContents());
}
export function parseWikiRecipe(html:string,item:OnlineMeal,revision:string):OnlineDetails{
 const doc=new DOMParser().parseFromString(html,"text/html");doc.querySelectorAll("script,style,figure,table.navbox,.navbox,.metadata,.mw-editsection,.references,.reflist,.noprint,.mw-empty-elt").forEach(el=>el.remove());
 const ing=heading(doc,ingredientHeading),prep=heading(doc,stepsHeading);const ingredients=section(ing,prep),steps=section(prep);
 const method=detectMethod(item.title+" "+steps);
 return {...item,ingredients,steps,revision,method};
}
function detectMethod(text:string){const combined=norm(text);return /\bthermomix\b/.test(combined)?"Thermomix":/\b(?:air fryer|freidora de aire)\b/.test(combined)?"Air fryer":/\b(?:olla de coccion lenta|slow cooker)\b/.test(combined)?"Olla de cocción lenta":/\b(?:horno|oven|bake|roast)\b/.test(combined)?"Horno":"Tradicional";
}
function safeWikiUrl(input:unknown){try{const u=new URL(String(input||""));return u.protocol==="https:"&&(u.hostname==="upload.wikimedia.org"||u.hostname==="commons.wikimedia.org"||u.hostname==="es.wikibooks.org")?u.href:""}catch{return ""}}
function plainHtml(s:unknown){const doc=new DOMParser().parseFromString(String(s||""),"text/html");return clean(doc.body.textContent||"").slice(0,500)}
async function wikiPhoto(id:string,signal?:AbortSignal):Promise<Partial<OnlineMeal>>{
 try{const p=await request({action:"query",pageids:id,prop:"pageimages",piprop:"name",pilicense:"free"},signal);const name=p.query?.pages?.[0]?.pageimage;if(typeof name!=="string"||!name)return {};
 const f=await request({action:"query",titles:"File:"+name,prop:"imageinfo",iiprop:"url|extmetadata",iiurlwidth:"640"},signal);const info=f.query?.pages?.[0]?.imageinfo?.[0],meta=info?.extmetadata;if(!info||!meta)return {};
 const license=plainHtml(meta.LicenseShortName?.value),artist=plainHtml(meta.Artist?.value),photo=safeWikiUrl(info.thumburl||info.url),photoLink=safeWikiUrl(info.descriptionurl);
 if(!photo||!photoLink||!artist||!/^(?:CC BY|CC0|Public domain|Dominio público)/i.test(license))return {};
 return {photo,photoCredit:"Foto: "+artist+" · "+license,photoLink};
 }catch{return {}}
}
export function parseMealDetails(row:any,item:OnlineMeal):OnlineDetails{
 const entry=mealEntry(row);if(!entry||entry.id!==item.id)throw Error("Ficha no disponible");
 const lines:string[]=[];for(let i=1;i<=20;i++){const ingredient=typeof row["strIngredient"+i]==="string"?row["strIngredient"+i].trim():"",measure=typeof row["strMeasure"+i]==="string"?row["strMeasure"+i].trim():"";if(ingredient)lines.push([measure,ingredient].filter(Boolean).join(" "))}
 const steps=typeof row.strInstructions==="string"?row.strInstructions.trim().split(/\r?\n+/).map(clean).filter(Boolean).join("\n"):"";if(!lines.length||!steps)throw Error("Ficha incompleta");
 return {...item,...entry,ingredients:lines.join("\n"),steps,revision:"",method:detectMethod(entry.title+" "+steps)};
}
export async function translateOnlineRecipe(d:OnlineDetails,allowDownload=false):Promise<OnlineDetails>{
 if(d.language!=="en")return d;const api=(globalThis as any).Translator;if(!api)throw Error("Tu navegador no dispone de traducción integrada");
 const options={sourceLanguage:"en",targetLanguage:"es"};const available=await api.availability(options);if(available==="unavailable"||!allowDownload&&available!=="available")throw Error("Traducción integrada no disponible");
 const translator=await api.create(options);try{const [title,ingredients,steps]=await Promise.all([translator.translate(d.title),translator.translate(d.ingredients),translator.translate(d.steps)]);return {...d,originalTitle:d.title,title,ingredients,steps,language:"es",translated:true}}finally{translator.destroy?.()}
}
export async function lookupOnlineRecipe(item:OnlineMeal,signal?:AbortSignal):Promise<OnlineDetails>{
 if(item.source==="Cocina casera"){const r=lookupClassic(item.id);if(!r)throw Error("Receta no disponible");return {...item,ingredients:r.ingredients,steps:r.steps,method:r.method,revision:"",time:r.time,servings:r.servings,category:r.category,reference:r.reference}}
 const id=item.id.split(":")[1];if(!/^\d+$/.test(id||""))throw Error("Identificador no válido");
 if(item.source==="TheMealDB"){const rows=await mealRequest("lookup.php?"+new URLSearchParams({i:id}),signal);const d=parseMealDetails(rows[0],item);return d}
 const data=await request({action:"parse",pageid:id,prop:"text|revid",disableeditsection:"1"},signal);if(typeof data.parse?.text!=="string")throw Error("No hay receta");const recipe=parseWikiRecipe(data.parse.text,item,String(data.parse.revid||""));if(!recipe.ingredients||!recipe.steps)throw Error("La fuente no tiene ingredientes y preparación separados");
 const photo=await deadline(s=>wikiPhoto(id,s),signal,2500).catch(()=>({}));return {...recipe,...photo};
}
export function onlineAttribution(d:OnlineDetails){
 const photo=d.photo&&d.photoCredit?" "+d.photoCredit+(d.photoLink?" ("+d.photoLink+")":"")+".":"";
 if(d.source==="Cocina casera")return "Receta casera de elaboración propia de Mi Recetario. Cantidades y tiempos orientativos."+(d.method==="Thermomix"?" Revisa el manual de tu modelo, no excedas el nivel máximo del vaso o bandejas y cocina en tandas si ajustas las raciones. Los tiempos dependen del grosor y la cantidad.":"")+(d.url?" Referencia culinaria: "+d.reference+" — "+d.url+".":"");
 if(d.source==="TheMealDB")return "Fuente: TheMealDB — "+(d.originalTitle||d.title)+". "+d.url+". "+(d.translated?"Traducción automática del navegador al español. ":"Texto original en inglés. ")+"Comprueba cantidades, tiempos y método de cocción."+photo;
 return "Fuente: Wikilibros, "+d.title+". Autores y licencia en "+d.url+". Texto CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)."+(d.revision?" Revisión: https://es.wikibooks.org/w/index.php?oldid="+d.revision+".":"")+" Se han extraído y organizado los ingredientes y la preparación. Comprueba cantidades, tiempos y método de cocción."+photo
}
