import {pantryMatches} from "./kitchen";
import type {Rec} from "./cloud";

export type ExpiryType="caducidad"|"preferente";
export type ExpiryStatus="past"|"today"|"soon"|"later"|"none";
export const todayKey=(date=new Date())=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
function dayNumber(value:unknown):number|null{
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const n=Date.parse(value+"T00:00:00Z");
 return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===value?n/86400000:null;
}
export function expiryDays(value:unknown,today=todayKey()):number|null{const end=dayNumber(value),start=dayNumber(today);return end===null||start===null?null:end-start}
export function expiryStatus(value:unknown,today=todayKey()):ExpiryStatus{const n=expiryDays(value,today);return n===null?"none":n<0?"past":n===0?"today":n<=3?"soon":"later"}
export function pantryForDate(pantry:Rec[],date=todayKey(),today=todayKey()){const effective=dayNumber(date)!==null&&date>today?date:today;return pantry.filter(p=>expiryStatus(p.expiryDate,effective)!=="past")}
export function expiringProducts(pantry:Rec[],date=todayKey()){return pantry.flatMap(p=>{const days=expiryDays(p.expiryDate,date);return days!==null&&days>=0&&days<=3?[{id:p.id,title:String(p.title||""),days}]:[]}).sort((a,b)=>a.days-b.days)}
export function expiryMatches(text:string,products:{title:string;days:number}[]){const lines=text.split("\n");return products.filter(p=>p.days>=0&&p.days<=3&&lines.some(line=>pantryMatches(line,[p.title])))}
export function expiryLabel(p:Rec,today=todayKey()){const days=expiryDays(p.expiryDate,today);if(days===null)return "Sin fecha";const preferred=p.expiryType==="preferente";
 if(days<0)return preferred?"Fecha preferente superada · revisar":"Caducado · no consumir";
 if(days===0)return preferred?"Consumo preferente hoy":"Caduca hoy";
 if(days<=3)return (preferred?"Fecha preferente en ":"Caduca en ")+days+(days===1?" día":" días");
 return preferred?"Consumo preferente":"Caducidad";
}
export function expirySort(pantry:Rec[],today=todayKey()){return [...pantry].sort((a,b)=>(expiryDays(a.expiryDate,today)??Infinity)-(expiryDays(b.expiryDate,today)??Infinity)||String(a.title).localeCompare(String(b.title),"es"))}
