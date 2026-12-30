import type {Rec} from "./cloud";
export type FamilyPerson="fernando"|"raquel";
export type FamilyProfile=FamilyPerson|"ambos";
export type TasteReaction="neutral"|"encanta"|"no-gusta";
export type TastePreference=Rec&{person:FamilyPerson;recipeId:string;rating:number;reaction:TasteReaction;weekend:boolean;title:string;method?:string;category?:string};
export const familyPeople:FamilyPerson[]=["fernando","raquel"];
export const familyNames:Record<FamilyPerson,string>={fernando:"Fernando",raquel:"Raquel"};
const norm=(s:unknown)=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
export function tasteFor(list:TastePreference[],recipeId:string,person:FamilyPerson){return list.find(x=>x.recipeId===recipeId&&x.person===person)}
export function tasteRecord(recipe:Rec,person:FamilyPerson,previous:TastePreference|undefined,patch:Partial<Pick<TastePreference,"rating"|"reaction"|"weekend">>):TastePreference{
 const base={id:"taste-"+person+"-"+recipe.id,kind:"plan",subtype:"taste",person,recipeId:recipe.id,title:String(recipe.title||""),method:String(recipe.method||""),category:String(recipe.category||""),rating:0,reaction:"neutral" as TasteReaction,weekend:false,...previous,...patch};
 const rating=Math.max(0,Math.min(5,Math.round(Number(base.rating)||0)));
 return {...base,recipeId:recipe.id,title:String(recipe.title||""),method:String(recipe.method||""),category:String(recipe.category||""),person,rating,weekend:base.reaction==="no-gusta"?false:!!base.weekend};
}
export function hasTaste(t: TastePreference){return Number(t.rating)>0||t.reaction==="encanta"||t.reaction==="no-gusta"||t.weekend===true}
export function weekendDate(value?:string){if(value&&/^\d{4}-\d{2}-\d{2}$/.test(value)){const day=new Date(value+"T12:00:00").getDay();return day===0||day===6}const day=new Date().getDay();return day===0||day===6}
type Candidate={id?:string;savedId?:string;title?:string;method?:string;category?:string};
export function familyTasteSignal(candidate:Candidate,all:TastePreference[],profile:FamilyProfile="ambos",weekend=false){
 const people=profile==="ambos"?familyPeople:[profile],title=norm(candidate.title),method=norm(candidate.method),category=norm(candidate.category);const reasons:string[]=[];let blocked=false,score=0,liked=0,weekendLikes=0;
 for(const p of people){
  const list=all.filter(x=>x.person===p),id=candidate.savedId||candidate.id;
  const exact=list.find(t=>t.recipeId===id)||list.find(t=>title&&title===norm(t.title)&&(!method||!norm(t.method)||method===norm(t.method)));
  if(exact){
   if(exact.reaction==="no-gusta"){blocked=true;reasons.push("No le gusta a "+familyNames[p]);continue}
   if(exact.reaction==="encanta"){score+=24;liked++;reasons.push("Le encanta a "+familyNames[p])}
   if(exact.rating>0){score+=(exact.rating-3)*7;reasons.push(familyNames[p]+": "+exact.rating+"/5")}
   if(exact.weekend){weekendLikes++;if(weekend){score+=24;reasons.push("Preferida de fin de semana de "+familyNames[p])}}
  }else if(category){
   const evidence=list.filter(t=>norm(t.category)===category&&hasTaste(t));
   // Learn a modest preference for a category only after at least two rated dishes;
   // never exclude a new recipe solely because of its category.
   if(evidence.length>=2){const mean=evidence.reduce((sum,t)=>sum+(t.reaction==="no-gusta"?-2:t.reaction==="encanta"?2:t.rating? t.rating-3:0),0)/evidence.length;score+=mean*4;if(mean>=1)reasons.push("Coincide con los gustos de "+familyNames[p]+" en "+candidate.category)}
  }
 }
 if(people.length===2&&liked===2){score+=22;reasons.push("Os encanta a los dos")}
 if(people.length===2&&weekend&&weekendLikes===2)score+=16;
 return {blocked,score,reasons,liked,weekendLikes};
}
