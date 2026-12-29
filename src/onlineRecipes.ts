export type OnlineMeal={id:string;title:string;category?:string;area?:string;url:string};
export type OnlineDetails=OnlineMeal&{ingredients:string;originalUrl:string};
const API="https://www.themealdb.com/api/json/v1/1/";
const norm=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const categories:Record<string,string>={pasta:"Pasta",pollo:"Chicken",pescado:"Seafood",verduras:"Vegetarian",postres:"Dessert",ternera:"Beef",cerdo:"Pork",carne:"Beef"};
const translations:Record<string,string>={arroz:"rice",legumbres:"lentil",huevos:"egg",patatas:"potato",lentejas:"lentil",garbanzos:"chickpea",macarrones:"pasta",espaguetis:"spaghetti",ensalada:"salad",sopa:"soup",pollo:"chicken",pescado:"fish",verduras:"vegetables",postres:"dessert",tarta:"cake",tomate:"tomato",atun:"tuna",merluza:"fish",salmon:"salmon",cerdo:"pork",ternera:"beef",queso:"cheese"};
export function webRecipeUrl(dish:string,method:string,source=""){
 const query=["receta",dish.trim().slice(0,120),method==="Cualquiera"?"":method,"en español",source?("site:"+source):""].filter(Boolean).join(" ");
 return "https://www.google.com/search?"+new URLSearchParams({q:query,hl:"es"}).toString();
}
function requestPath(query:string){const q=norm(query);if(!q)return "random.php";if(categories[q])return "filter.php?"+new URLSearchParams({c:categories[q]});const english=q.split(/\s+/).map(w=>translations[w]||w).join(" ");return "search.php?"+new URLSearchParams({s:english.slice(0,120)});}
export {requestPath};
async function get(path:string,signal?:AbortSignal){const r=await fetch(API+path,{signal,cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer"});if(!r.ok)throw Error("El catálogo online no está disponible");const data=await r.json();return Array.isArray(data.meals)?data.meals:[];}
function meal(row:any):OnlineMeal|null{if(!row||!String(row.idMeal||"").match(/^\d{1,15}$/)||typeof row.strMeal!=="string")return null;const id=String(row.idMeal);return {id,title:row.strMeal.slice(0,180),category:typeof row.strCategory==="string"?row.strCategory.slice(0,80):"",area:typeof row.strArea==="string"?row.strArea.slice(0,80):"",url:"https://www.themealdb.com/meal/"+id}}
export async function searchOnlineRecipes(query:string,signal?:AbortSignal):Promise<OnlineMeal[]>{const result=await get(requestPath(query),signal);return result.map(meal).filter((x):x is OnlineMeal=>!!x).slice(0,24)}
function safeUrl(s:unknown){try{const u=new URL(String(s||""));return ["http:","https:"].includes(u.protocol)?u.href:""}catch{return ""}}
export function parseOnlineDetails(row:any):OnlineDetails|null{const summary=meal(row);if(!summary)return null;const items:string[]=[];for(let i=1;i<=20;i++){const ingredient=typeof row["strIngredient"+i]==="string"?row["strIngredient"+i].trim():"",measure=typeof row["strMeasure"+i]==="string"?row["strMeasure"+i].trim():"";if(ingredient)items.push([measure,ingredient].filter(Boolean).join(" ").slice(0,300))}return {...summary,ingredients:items.join("\n"),originalUrl:safeUrl(row.strSource)}}
export async function lookupOnlineRecipe(id:string,signal?:AbortSignal):Promise<OnlineDetails>{if(!/^\d{1,15}$/.test(id))throw Error("Identificador de receta incorrecto");const rows=await get("lookup.php?"+new URLSearchParams({i:id}),signal);const result=parseOnlineDetails(rows[0]);if(!result)throw Error("No se encontró la ficha");return result}
