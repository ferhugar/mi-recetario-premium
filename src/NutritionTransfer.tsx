import {useMemo,useState} from "react";
import {ArrowLeft,Copy,ArrowUpRight} from "lucide-react";
import {parseShopQuantity} from "./kitchen";
const nutritionUrl="https://mi-nutricion-ferhugar.paddedpartridge19.chatgpt.site/";
export default function NutritionTransfer({recipe,onClose}:{recipe:{title:string,ingredients?:string,servings?:any},onClose:()=>void}){
 const initial=Number(recipe.servings);
 const [servings,setServings]=useState(Number.isFinite(initial)&&initial>0?String(initial):"");
 const [eaten,setEaten]=useState("1");
 const [transferId]=useState(()=>crypto.randomUUID?.()||Date.now()+"-"+Math.random().toString(36));
 const [status,setStatus]=useState("");
 const ingredients=useMemo(()=>String(recipe.ingredients||"").split("\n").map(line=>line.trim()).filter(Boolean).map(line=>{const parsed=parseShopQuantity(line);return {line,name:parsed?.name||line,grams:parsed?.unit==="g"?parsed.amount:null}}),[recipe.ingredients]);
 const valid=Number(servings)>0&&Number(servings)<=100&&Number(eaten)>0&&Number(eaten)<=Number(servings)&&ingredients.length>0&&ingredients.length<=100&&ingredients.every(a=>a.line.length<=500);
 const raw=JSON.stringify({type:"ferhugar.receta",version:1,id:transferId,title:recipe.title.slice(0,200),servings:Number(servings),eaten:Number(eaten),ingredients});
 async function copy(){try{await navigator.clipboard.writeText(raw);setStatus("Código copiado. Abre Mi Nutrición → Diario → Importar de Mi Recetario.")}catch{setStatus("No se pudo copiar automáticamente. Selecciona y copia el código de abajo.")}}
 return <div className="overlay" style={{zIndex:110}}><div className="modal" role="dialog" aria-modal="true" aria-label="Enviar a Mi Nutrición"><div className="modalhead"><div><h2>Enviar a Mi Nutrición</h2><p>{recipe.title}</p></div><button className="outline" onClick={onClose}><ArrowLeft size={18}/> Volver</button></div><p>Transfiere únicamente esta receta y las raciones consumidas. Nada de tu diario personal se comparte con el recetario familiar.</p><label>Raciones de la receta original<input type="number" min="0.01" max="100" step="any" value={servings} onChange={e=>setServings(e.target.value)}/></label><label>Raciones que has comido<input type="number" min="0.01" max="100" step="any" value={eaten} onChange={e=>setEaten(e.target.value)}/></label><p className="muted">{ingredients.length} ingredientes · Los valores nutricionales se revisan en Mi Nutrición antes de guardar.</p><div className="actions"><button className="gold" disabled={!valid} onClick={()=>void copy()}><Copy size={18}/> Copiar para app Android</button><button className="outline" disabled={!valid} onClick={()=>window.open(nutritionUrl+"#receta="+encodeURIComponent(raw),"_blank","noopener,noreferrer")}><ArrowUpRight size={18}/> Abrir Mi Nutrición web</button></div>{status&&<p role="status">{status}</p>}{valid&&<details><summary>Ver código de transferencia</summary><textarea readOnly value={raw} onFocus={e=>e.target.select()} rows={4}/></details>}</div></div>
}
