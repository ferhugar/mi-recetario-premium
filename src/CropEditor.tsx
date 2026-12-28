import {useEffect,useRef,useState,type PointerEvent,type KeyboardEvent} from 'react';
import {Crop,Check,X,RotateCcw} from 'lucide-react';
export type CropRect={x:number;y:number;w:number;h:number};
type Handle='move'|'nw'|'ne'|'sw'|'se';
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
const FULL:CropRect={x:0,y:0,w:1,h:1};
export function moveCrop(rect:CropRect,handle:Handle,dx:number,dy:number):CropRect{
 if(handle==='move')return {...rect,x:clamp(rect.x+dx,0,1-rect.w),y:clamp(rect.y+dy,0,1-rect.h)};
 const min=.06;let left=rect.x,top=rect.y,right=rect.x+rect.w,bottom=rect.y+rect.h;
 if(handle.endsWith('w'))left=clamp(left+dx,0,right-min);else right=clamp(right+dx,left+min,1);
 if(handle.startsWith('n'))top=clamp(top+dy,0,bottom-min);else bottom=clamp(bottom+dy,top+min,1);
 return {x:left,y:top,w:right-left,h:bottom-top};
}
export function cropAspect(width:number,height:number,aspect:number):CropRect{
 const ratio=width/height;const w=Math.min(1,aspect/ratio),h=Math.min(1,ratio/aspect);return {x:(1-w)/2,y:(1-h)/2,w,h};
}
export function pixelCrop(rect:CropRect,width:number,height:number){
 const x=clamp(Math.round(rect.x*width),0,width-1),y=clamp(Math.round(rect.y*height),0,height-1),right=clamp(Math.round((rect.x+rect.w)*width),x+1,width),bottom=clamp(Math.round((rect.y+rect.h)*height),y+1,height);return {x,y,w:right-x,h:bottom-y};
}
export default function CropEditor({source,onApply,onCancel}:{source:File|string;onApply:(data:string)=>void;onCancel:()=>void}){
 const [url,setUrl]=useState(''),[dims,setDims]=useState({w:0,h:0}),[rect,setRect]=useState<CropRect>(FULL),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const image=useRef<HTMLImageElement>(null),stage=useRef<HTMLDivElement>(null),dialog=useRef<HTMLDivElement>(null),drag=useRef<{id:number;handle:Handle;startX:number;startY:number;rect:CropRect;width:number;height:number}|null>(null);
 useEffect(()=>{const u=typeof source==='string'?source:URL.createObjectURL(source);setUrl(u);return()=>{if(typeof source!=='string')URL.revokeObjectURL(u);};},[source]);
 useEffect(()=>{dialog.current?.focus();},[]);
 function start(e:PointerEvent<HTMLElement>,handle:Handle){if(e.button!==0||!stage.current||busy)return;e.preventDefault();e.stopPropagation();const b=stage.current.getBoundingClientRect();drag.current={id:e.pointerId,handle,startX:e.clientX,startY:e.clientY,rect,width:b.width,height:b.height};e.currentTarget.setPointerCapture(e.pointerId);}
 function move(e:PointerEvent<HTMLElement>){const d=drag.current;if(!d||d.id!==e.pointerId)return;setRect(moveCrop(d.rect,d.handle,(e.clientX-d.startX)/d.width,(e.clientY-d.startY)/d.height));}
 function end(e:PointerEvent<HTMLElement>){if(drag.current?.id===e.pointerId)drag.current=null;}
 function keyboard(e:KeyboardEvent<HTMLElement>,handle:Handle){const dir:Record<string,[number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(!dir[e.key])return;e.preventDefault();e.stopPropagation();const [x,y]=dir[e.key],d=e.shiftKey?.05:.01;setRect(r=>moveCrop(r,handle,x*d,y*d));}
 function apply(){
  const img=image.current;if(!img||!dims.w||busy)return;setBusy(true);setError('');
  try{const p=pixelCrop(rect,dims.w,dims.h);const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw Error();
   let scale=Math.min(1,1000/Math.max(p.w,p.h)),data='';for(let i=0;i<5;i++){canvas.width=Math.max(1,Math.round(p.w*scale));canvas.height=Math.max(1,Math.round(p.h*scale));ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,p.x,p.y,p.w,p.h,0,0,canvas.width,canvas.height);data=canvas.toDataURL('image/jpeg',.84-i*.1);if(data.length<=550000)break;scale*=.82;}
   if(!data.startsWith('data:image/jpeg')||data.length>550000)throw Error();onApply(data);
  }catch{setError('No se pudo recortar la imagen. Prueba con otra foto.');setBusy(false);}
 }
 const events={onPointerMove:move,onPointerUp:end,onPointerCancel:end,onLostPointerCapture:end};
 return <div className="overlay cropOverlay"><div className="modal cropModal" role="dialog" aria-modal="true" aria-label="Recortar imagen" tabIndex={-1} ref={dialog} onKeyDown={e=>{if(e.key==='Escape'&&!busy){e.preventDefault();onCancel();}}}>
  <div className="modalhead"><div><h2><Crop size={23}/> Recortar imagen</h2><p>Arrastra las esquinas o mueve el cuadro para seleccionar lo que quieres conservar.</p></div><button type="button" className="iconbtn" aria-label="Cancelar recorte" disabled={busy} onClick={onCancel}><X/></button></div>
  <div className="cropStageWrap"><div className="cropStage" ref={stage} style={dims.w?{width:`min(100%, ${dims.w/dims.h*52}dvh, ${dims.w/dims.h*500}px)`}:undefined}>
   {url&&<img src={url} alt="Imagen para recortar" ref={image} draggable={false} onLoad={e=>{const img=e.currentTarget;setDims({w:img.naturalWidth,h:img.naturalHeight});}} onError={()=>setError('No se pudo abrir esta imagen. Prueba en formato JPG o PNG.')}/>}
   {dims.w>0&&<div className="cropSelection" style={{left:`${rect.x*100}%`,top:`${rect.y*100}%`,width:`${rect.w*100}%`,height:`${rect.h*100}%`}} tabIndex={0} role="group" aria-label="Área de recorte, usar flechas para mover" onPointerDown={e=>start(e,'move')} onKeyDown={e=>keyboard(e,'move')} {...events}>
    <div className="cropGrid" aria-hidden="true"/>{(['nw','ne','sw','se'] as const).map((handle,i)=><button type="button" key={handle} className={`cropHandle ${handle}`} aria-label={`Ajustar esquina ${['superior izquierda','superior derecha','inferior izquierda','inferior derecha'][i]}`} onPointerDown={e=>start(e,handle)} onKeyDown={e=>keyboard(e,handle)} {...events}/>)}
   </div>}
  </div></div>
  <div className="cropTools"><button type="button" className="outline" disabled={!dims.w||busy} onClick={()=>setRect(FULL)}><RotateCcw size={16}/> Restablecer</button>{[[1,'1:1'],[4/3,'4:3'],[16/9,'16:9']].map(([ratio,label])=><button type="button" key={label} className="outline" disabled={!dims.w||busy} onClick={()=>setRect(cropAspect(dims.w,dims.h,Number(ratio)))}>{label}</button>)}</div>
  {dims.w>0&&<p className="cropSize">Selección: {pixelCrop(rect,dims.w,dims.h).w} × {pixelCrop(rect,dims.w,dims.h).h} px</p>}
  {error&&<p className="cloudError" role="alert">{error}</p>}
  <div className="modalactions"><button type="button" className="outline" disabled={busy} onClick={onCancel}>Cancelar</button><button type="button" className="gold" disabled={!dims.w||busy||!!error} onClick={apply}><Check size={18}/> Aplicar recorte</button></div>
 </div></div>;
}
