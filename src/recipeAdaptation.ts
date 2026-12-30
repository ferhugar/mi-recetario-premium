import {classicRecipes} from "./classicRecipes";
import {scaleIngredients} from "./kitchen";
import type {Rec} from "./cloud";

export const adaptationMethods=["Thermomix","Olla de cocción lenta","Vitrocerámica","Horno","Air fryer"] as const;
export type AdaptationMethod=typeof adaptationMethods[number];
export type AdaptOption={recipe:Rec;kind:"family"|"related";saved:boolean};
const norm=(s:unknown)=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim();
const methodNorm=(s:unknown)=>norm(s)==="olla lenta"?"olla de coccion lenta":norm(s)==="freidora de aire"||norm(s)==="airfryer"?"air fryer":norm(s);
const groups=[
 {pattern:/\bmagro\b.*\btomate\b|\bcerdo\b.*\btomate\b.*\bmagro\b/,ids:["magro","magro-lenta","magro-horno"]},
 {pattern:/\balbondigas\b/,ids:["albondigas","albondigas-horno","albondigas-thermo","albondigas-champi-thermo","albondigas-aire"]},
 {pattern:/\bbolonesa\b|\bbolognesa\b/,ids:["bolonesa","bolonesa-thermo","bolonesa-lenta"]},
 {pattern:/\bpollo\b.*\bchilindron\b|\bpollo\b.*\bsalsa de pimientos\b/,ids:["pollo-chilindron","pollo-chilindron-thermo"]},
 {pattern:/\bpollo\b.*\bal ajillo\b/,ids:["pollo-ajillo","pollo-ajillo-horno","alitas-aire"]},
 {pattern:/\b(?:pollo|muslos|contramuslos)\b.*\b(?:limon|romero)\b/,ids:["pollo-air","pollo-horno"]},
 {pattern:/\b(?:pollo|muslos|contramuslos)\b.*\b(?:verduras|patatas)\b/,ids:["pollo-guisado","pollo-horno","pollo-vapor-thermo"]},
 {pattern:/\bternera\b.*\b(?:guisad[oa]|estofad[oa]|guiso)\b|\b(?:estofado|guiso)\b.*\bternera\b/,ids:["ternera-patatas","ternera-lenta"]},
 {pattern:/\b(?:mini)?pizzas?\b.*\bjamon\b/,ids:["pizza-jamon","pizza-aire"]},
 {pattern:/\b(?:mini)?pizzas?\b.*\b(?:margarita|margherita)\b/,ids:["pizza-margarita","pizza-margarita-aire"]},
];
const primary=[
 /\b(?:pollo|pechuga|contramuslos?|alitas)\b/, /\b(?:magro|cerdo|lomo|costillas|carrilleras|solomillo)\b/, /\b(?:ternera|vacuno|morcillo)\b/, /\b(?:alb[oó]ndigas|carne picada|hamburguesas?)\b/, /\b(?:pizzas?|minipizzas?)\b/, /\b(?:macarrones|espaguetis|pasta|lasana|bolonesa)\b/, /\b(?:merluza|bacalao|salmon|pescado|calamares?)\b/, /\b(?:garbanzos|lentejas|alubias|fabes|legumbres)\b/
];
function groupFor(r:Rec){const id=String(r.id||"").replace(/^(?:classic:|weekly-)/,"");const title=norm(r.title);return groups.filter(g=>g.ids.includes(id)||g.pattern.test(title))}
function classicRec(r:typeof classicRecipes[number]):Rec{return {...r,kind:"recipe",difficulty:"Sin indicar",notes:"Versión casera del catálogo de Mi Recetario.",sourceUrl:r.url,photo:"",favorite:false}}
export function adaptationOptions(source:Rec,target:AdaptationMethod,saved:Rec[]):AdaptOption[]{
 if(methodNorm(source.method)===methodNorm(target))return [];
 const group=groupFor(source),title=norm(source.title),pattern=primary.find(p=>p.test(title));
 const all=[...saved.map(recipe=>({recipe,saved:true})),...classicRecipes.map(r=>({recipe:classicRec(r),saved:false}))];
 const seen=new Set<string>(),equiv:AdaptOption[]=[],related:AdaptOption[]=[];
 for(const a of all){const r=a.recipe,key=norm(r.title);if(r.id===source.id||methodNorm(r.method)!==methodNorm(target)||seen.has(key)||!String(r.ingredients||"").trim()||!String(r.steps||"").trim())continue;
  const same=groupFor(r).some(g=>group.includes(g)),similar=!!pattern&&pattern.test(key);
  if(!same&&!similar)continue;seen.add(key);(same?equiv:related).push({...a,kind:same?"family":"related"});
 }
 return [...equiv,...related.slice(0,4)];
}
export function adaptationDraft(source:Rec,option:AdaptOption,people:number|null):Rec{
 const r=option.recipe,base=Number(r.servings),target=Number(people),valid=Number.isFinite(base)&&base>0&&Number.isFinite(target)&&target>0;
 return {id:"",kind:"recipe",title:String(r.title),method:r.method,category:r.category||source.category||"Otros",time:String(r.time||""),servings:valid?String(target):String(r.servings||""),ingredients:valid?scaleIngredients(String(r.ingredients||""),base,target):String(r.ingredients||""),steps:String(r.steps||""),difficulty:r.difficulty||"Sin indicar",notes:["Versión "+(option.kind==="family"?"del mismo tipo de plato":"relacionada")+" para "+r.method+". Receta de partida: "+source.title+". Revisa diferencias de ingredientes, capacidad, tiempos y temperatura según tu aparato.",r.notes].filter(Boolean).join("\n"),photo:"",favorite:false,sourceUrl:r.sourceUrl||r.url||"",adaptedFrom:source.id};
}
export function manualAdaptationDraft(source:Rec,target:AdaptationMethod,people:number|null):Rec{
 const base=Number(source.servings),n=Number(people),valid=Number.isFinite(base)&&base>0&&Number.isFinite(n)&&n>0;
 return {id:"",kind:"recipe",title:String(source.title||"Receta")+" · "+target,method:target,category:source.category||"Otros",time:"",servings:valid?String(n):String(source.servings||""),ingredients:valid?scaleIngredients(String(source.ingredients||""),base,n):String(source.ingredients||""),steps:"",difficulty:"Sin indicar",notes:"Borrador manual. Escribe la preparación, tiempos y temperaturas adecuados al aparato antes de cocinar. Los pasos originales no se han convertido automáticamente.",photo:"",favorite:false,adaptedFrom:source.id};
}
