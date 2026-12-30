import {familyTasteSignal,weekendDate,type FamilyProfile,type TastePreference} from "./familyTaste";
import {expiryMatches} from "./pantryExpiry";
export type ChefPriority="equilibrado"|"despensa"|"rapidez"|"favoritas"|"novedad"|"caducidad";
type Candidate={id:string;title:string;method:string;category?:string;time?:unknown;ingredients:string;steps:string;savedId?:string;missing:string[]};
type History={recipeId?:unknown;title?:unknown;cookedAt?:unknown};
type SavedMeta={id:string;rating?:unknown;favorite?:unknown};
export type ChefOptions={maxMinutes:number;priority:ChefPriority;avoidRecent:boolean;onlyPantry:boolean;now?:number;expiring?:{title:string;days:number}[];family?:TastePreference[];profile?:FamilyProfile;weekend?:boolean};
const norm=(s:unknown)=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const day=86400000;
export function recipeMinutes(value:unknown):number|null{
 const s=String(value??"").trim().toLowerCase();if(!s)return null;
 if(/^\d+(?:[.,]\d+)?$/.test(s)){const n=Number(s.replace(",","."));return n>0?n:null}
 const h=s.match(/(\d+(?:[.,]\d+)?)\s*(?:h\b|horas?)/),m=s.match(/(\d+)\s*(?:min\b|minutos?)/);
 if(h){const n=Number(h[1].replace(",","."))*60+(m?Number(m[1]):0);return n>0?n:null}
 const interval=s.match(/(\d+)\s*[-–a]\s*(\d+)\s*(?:min(?:utos?)?)?$/);if(interval)return Math.max(Number(interval[1]),Number(interval[2]))||null;
 return m&&Number(m[1])>0?Number(m[1]):null;
}
export function rankChef<T extends Candidate>(items:T[],history:History[],saved:SavedMeta[],options:ChefOptions){
 const now=options.now??Date.now(),byId=new Map<string,number>(),byTitle=new Map<string,number>(),meta=new Map(saved.map(r=>[r.id,r]));
 for(const h of history){const t=Number(h.cookedAt);if(!Number.isFinite(t)||t<=0||t>now)continue;const id=String(h.recipeId||""),title=norm(h.title);if(id)byId.set(id,Math.max(byId.get(id)||0,t));if(title)byTitle.set(title,Math.max(byTitle.get(title)||0,t))}
 const seen=new Set<string>();const scored=[] as {candidate:T;score:number;recent:boolean;daysAgo:number|null;coverage:number;minutes:number|null;reasons:string[];expiryCount:number}[];
 for(const candidate of items){
  const key=norm(candidate.title)+"|"+norm(candidate.method);if(seen.has(key)||!candidate.title?.trim()||!candidate.ingredients.trim()||!candidate.steps.trim())continue;
  const minutes=recipeMinutes(candidate.time);if(options.maxMinutes>0&&(minutes===null||minutes>options.maxMinutes))continue;
  if(options.onlyPantry&&candidate.missing.length)continue;
  const family=familyTasteSignal(candidate,options.family||[],options.profile||"ambos",options.weekend??weekendDate());if(family.blocked)continue;
  seen.add(key);
  const last=Math.max(byId.get(candidate.savedId||"")||0,byTitle.get(norm(candidate.title))||0),daysAgo=last?Math.floor((now-last)/day):null,recent=daysAgo!==null&&daysAgo<7;
  const total=candidate.ingredients.split(/\n/).filter(s=>s.trim()&&!/^\d+(?:[.,]\d+)?\s*ml de agua$/i.test(s.trim())).length;
  const coverage=total?Math.max(0,Math.min(1,(total-candidate.missing.length)/total)):0;
  const r=meta.get(candidate.savedId||""),rating=Math.min(5,Math.max(0,Number(r?.rating)||0)),favorite=!!r?.favorite;
  const speed=minutes===null?0:Math.max(0,1-minutes/90),novel=!candidate.savedId?1:daysAgo===null?0.65:Math.min(1,daysAgo/21),taste=(rating/5)*0.7+(favorite?0.3:0);
  let score=coverage*45+speed*15+novel*20+taste*20-candidate.missing.length*1.5;
  if(options.priority==="despensa")score+=coverage*55-candidate.missing.length*4;
  if(options.priority==="rapidez")score+=speed*65-(minutes===null?40:0);
  if(options.priority==="favoritas")score+=taste*60+(favorite?15:0);
  if(options.priority==="novedad")score+=novel*55+(!candidate.savedId?15:0);
  const urgent=expiryMatches(candidate.ingredients,options.expiring||[]);
  const urgency=urgent.reduce((sum,p)=>sum+(4-p.days),0);score+=urgency*(options.priority==="caducidad"?28:5);score+=family.score*(options.priority==="favoritas"?1.5:1);
  const reasons=[...family.reasons,urgent.length?"Aprovecha antes de la fecha indicada: "+urgent.map(p=>p.title).join(", "):"",minutes!==null?minutes+" min aprox.":"Tiempo sin indicar",candidate.missing.length===0?"Ingredientes detectados en despensa":candidate.missing.length+" por comprar",favorite?"Favorita":rating>0?rating+"/5 de valoración":"",daysAgo===null?"Sin registro reciente":recent?"Cocinada hace "+daysAgo+" días":"Última vez hace "+daysAgo+" días"].filter(Boolean);
  scored.push({candidate,score,recent,daysAgo,coverage,minutes,reasons,expiryCount:urgent.length});
 }
 scored.sort((a,b)=>(options.priority==="caducidad"?Number(b.expiryCount>0)-Number(a.expiryCount>0):0)||(options.avoidRecent&&options.priority!=="caducidad"?Number(a.recent)-Number(b.recent):0)||b.score-a.score||a.candidate.title.localeCompare(b.candidate.title,"es"));
 return scored;
}
