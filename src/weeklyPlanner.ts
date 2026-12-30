import {weekendDate,type FamilyProfile,type TastePreference} from "./familyTaste";
import {pantryForDate,expiringProducts,todayKey} from "./pantryExpiry";
import {rankChef,type ChefPriority} from "./chefAdvisor";
import {classicRecipes} from "./classicRecipes";
import {scaleIngredients,parseShopQuantity,shopQuantityText,type ShopQuantity} from "./kitchen";
import {missingIngredients} from "./pantryGenerator";
import type {Rec} from "./cloud";

export type WeekSlot={id:string;meal:string;day:string};
export type WeekChoice={slot:WeekSlot;recipe:Rec;isNew:boolean;servings:number;missing:number};
const norm=(s:unknown)=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
export function manualWeeklyRecipes(saved:Rec[],includeNew=true){
 const titles=new Set(saved.map(r=>norm(r.title))),ids=new Set(saved.map(r=>r.id));
 const original:Rec[]=includeNew?classicRecipes.filter(r=>!titles.has(norm(r.title))&&!ids.has("weekly-"+r.id.replace("classic:",""))).map(r=>({...r,id:"weekly-"+r.id.replace("classic:",""),kind:"recipe",difficulty:"Sin indicar",notes:"Receta casera del catálogo de Mi Recetario.",sourceUrl:r.url,photo:"",favorite:false})): [];
 return [...saved.map(recipe=>({recipe,isNew:false})),...original.map(recipe=>({recipe,isNew:true}))];
}
export function manualWeekChoice(slot:WeekSlot,recipe:Rec,isNew:boolean,people:number,pantry:Rec[]):WeekChoice{
 const ingredients=scaleIngredients(String(recipe.ingredients||""),Number(recipe.servings),people);
 const products=pantryForDate(pantry,slot.id.slice(5,15)).map(p=>({title:String(p.title||""),quantity:p.quantity}));
 return {slot,recipe,isNew,servings:people,missing:missingIngredients(ingredients,products).length};
}
export function weeklyCandidates(saved:Rec[],pantry:Rec[],history:Rec[],people:number,priority:ChefPriority,includeNew:boolean,date=todayKey(),family:TastePreference[]=[],profile:FamilyProfile="ambos"){
 const products=pantryForDate(pantry,date).map(p=>({title:String(p.title||""),quantity:p.quantity}));
 const all=manualWeeklyRecipes(saved,includeNew);
 const candidates=all.filter(({recipe:r})=>r.category!=="Postres"&&r.category!=="Salsas"&&Number(r.servings)>0&&r.ingredients&&r.steps).map(({recipe:r,isNew})=>{
  const ingredients=scaleIngredients(String(r.ingredients),Number(r.servings),people);
  return {id:r.id,title:String(r.title),method:String(r.method||"Tradicional"),time:r.time,category:r.category,ingredients,steps:String(r.steps),savedId:isNew?"":r.id,missing:missingIngredients(ingredients,products),recipe:r,isNew};
 });
 return rankChef(candidates,history,saved,{maxMinutes:0,priority,avoidRecent:true,onlyPantry:false,expiring:expiringProducts(pantry,date>=todayKey()?date:todayKey()),family,profile,weekend:weekendDate(date)});
}
export function generateWeekly(slots:WeekSlot[],saved:Rec[],pantry:Rec[],history:Rec[],planned:Rec[],people:number,priority:ChefPriority,includeNew:boolean,variant=0,family:TastePreference[]=[],profile:FamilyProfile="ambos"):WeekChoice[]{
 const occupied=new Set(planned.map(p=>p.id));
 const used=new Set(planned.map(p=>norm(saved.find(r=>r.id===p.recipeId)?.title)));
 const categories=new Map<string,number>();let lastCategory="";
 const output:WeekChoice[]=[];
 for(const slot of slots){
  if(occupied.has(slot.id))continue;
  const ranked=weeklyCandidates(saved,pantry,history,people,priority,includeNew,slot.id.slice(5,15),family,profile);
  const options=ranked.filter(x=>!used.has(norm(x.candidate.title))).map((x,i)=>{
   const c=x.candidate.recipe.category||"Otros",m=x.minutes||90; const lunch=slot.meal==="Comida";
   const preference=c==="Carnes"?7:c==="Arroces y pasta"?5:0;
   const dinnerPenalty=!lunch?Math.max(0,m-45)*0.32:0;
   const variety=(categories.get(c)||0)*8+(c===lastCategory?12:0);
   const variation=variant?Math.sin((i+1)*17.31+(variant+output.length)*4.73)*17:0;
   return {x,score:x.score+(x.recent?-35:0)+preference-dinnerPenalty-variety+variation};
  }).sort((a,b)=>b.score-a.score);
  const best=options[0]?.x.candidate;if(!best)continue;
  used.add(norm(best.title));lastCategory=best.recipe.category||"Otros";categories.set(lastCategory,(categories.get(lastCategory)||0)+1);
  output.push({slot,recipe:best.recipe,isNew:best.isNew,servings:people,missing:best.missing.length});
 }
 return output;
}
export function weeklyShopping(planned:Rec[],recipes:Rec[],pantry:Rec[],subtract:boolean){
 const totals=new Map<string,ShopQuantity>(),unmeasured=new Set<string>(),stock=new Map<string,number>(),neededBy=new Map<string,string>();
 const unknownServings:string[]=[];
 for(const p of planned){
  const r=recipes.find(x=>x.id===p.recipeId);if(!r)continue;
  const base=Number(r.servings),target=Number(p.servings)||base;
  if(!(base>0))unknownServings.push(String(r.title));
  for(const raw of scaleIngredients(String(r.ingredients||""),base,target).split("\n")){
   const line=raw.trim();if(!line||/^\d+(?:[.,]\d+)?\s*ml de agua$/i.test(line))continue;
   const q=parseShopQuantity(line);
   if(q){const previous=totals.get(q.key);totals.set(q.key,{...q,amount:q.amount+(previous?.amount||0)});const date=p.id.slice(5,15);if(/^\d{4}-\d{2}-\d{2}$/.test(date)&&date>(neededBy.get(q.key)||""))neededBy.set(q.key,date)}
   else unmeasured.add(line);
  }
 }
 if(subtract)for(const p of pantry){
  const q=parseShopQuantity(String(p.quantity||"").trim()+" "+String(p.title||"").trim());
  if(q&&pantryForDate([p],neededBy.get(q.key)||todayKey()).length)stock.set(q.key,(stock.get(q.key)||0)+q.amount);
 }
 let deducted=0;
 const lines=[...totals.values()].flatMap(q=>{const available=Math.min(q.amount,stock.get(q.key)||0);if(available>0)deducted++;const remain=q.amount-available;return remain>0.00001?[shopQuantityText({...q,amount:remain})]:[]});
 return {lines:[...lines,...unmeasured],deducted,unknownServings};
}
