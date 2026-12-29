export type OnlineMeal={id:string;title:string;url:string};
export type OnlineDetails=OnlineMeal&{ingredients:string;steps:string;revision:string;method:string};
const API="https://es.wikibooks.org/w/api.php";
const PREFIX="Artes culinarias/Recetas/";
const clean=(s:string)=>s.replace(/\s+/g," ").trim();
const norm=(s:string)=>clean(s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase());
export function queryTerm(input:string){return clean(input).replace(/^(?:hoy\s+|quiero\s+(?:hacer|cocinar|preparar|comer)\s+|una\s+receta\s+de\s+|recetas?\s+(?:de|con)\s+)+/i,"").slice(0,100)||"pollo"}
async function request(params:Record<string,string>,signal?:AbortSignal){const r=await fetch(API+"?"+new URLSearchParams({format:"json",formatversion:"2",origin:"*",...params}),{signal,credentials:"omit",cache:"no-store"});if(!r.ok)throw Error("Fuente no disponible");const data=await r.json();if(data.error)throw Error("Fuente no disponible");return data}
function entry(row:any):OnlineMeal|null{if(!row||!/^\d+$/.test(String(row.pageid))||typeof row.title!=="string"||!row.title.startsWith(PREFIX))return null;const title=row.title.slice(PREFIX.length);if(!title||title.includes("/"))return null;return {id:String(row.pageid),title,url:"https://es.wikibooks.org/wiki/"+encodeURIComponent(row.title.replace(/ /g,"_")).replace(/%2F/g,"/")}}
export async function searchOnlineRecipes(query:string,signal?:AbortSignal):Promise<OnlineMeal[]>{
 const q=queryTerm(query).replace(/["|<>:]/g," ").trim()||"pollo",prefix=PREFIX+q.charAt(0).toUpperCase()+q.slice(1).toLowerCase();
 const responses=await Promise.allSettled([request({action:"query",list:"allpages",apprefix:prefix,aplimit:"18"},signal),request({action:"query",list:"search",srsearch:'"'+q+'" prefix:"'+PREFIX+'"',srlimit:"18",srnamespace:"0"},signal)]);
 if(responses.every(r=>r.status==="rejected"))throw Error("Fuente no disponible");
 const rows=responses.flatMap(r=>r.status==="fulfilled"?[...(r.value.query?.allpages||[]),...(r.value.query?.search||[])]:[]);
 const results=new Map<string,OnlineMeal>();for(const row of rows){const e=entry(row);if(e)results.set(e.id,e)}
 return [...results.values()].slice(0,16);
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
 const combined=norm(item.title+" "+steps);const method=/\bthermomix\b/.test(combined)?"Thermomix":/\b(?:air fryer|freidora de aire)\b/.test(combined)?"Air fryer":/\b(?:olla de coccion lenta|slow cooker)\b/.test(combined)?"Olla de cocción lenta":/\bhorno\b/.test(combined)?"Horno":"Tradicional";
 return {...item,ingredients,steps,revision,method};
}
export async function lookupOnlineRecipe(item:OnlineMeal,signal?:AbortSignal):Promise<OnlineDetails>{
 if(!/^\d+$/.test(item.id))throw Error("Identificador no válido");const data=await request({action:"parse",pageid:item.id,prop:"text|revid",disableeditsection:"1"},signal);if(typeof data.parse?.text!=="string")throw Error("No hay receta");
 const recipe=parseWikiRecipe(data.parse.text,item,String(data.parse.revid||""));if(!recipe.ingredients||!recipe.steps)throw Error("La fuente no tiene ingredientes y preparación separados");return recipe;
}
export function onlineAttribution(d:OnlineDetails){return "Fuente: Wikilibros, "+d.title+". Autores y licencia en "+d.url+". Texto CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)."+(d.revision?" Revisión: https://es.wikibooks.org/w/index.php?oldid="+d.revision+".":"")+" Se han extraído y organizado los ingredientes y la preparación. Comprueba cantidades, tiempos y método de cocción."}
