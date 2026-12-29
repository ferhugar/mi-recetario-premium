import {PDFDocument,StandardFonts,rgb,type PDFFont,type PDFPage} from "pdf-lib";
export type ExportRecipe={title?:string;method?:string;category?:string;time?:string|number;servings?:string|number;difficulty?:string;ingredients?:string;steps?:string;notes?:string;photo?:string;sourceUrl?:string;sourceText?:string};
const clean=(v:unknown)=>String(v??"").trim();
const safeName=(s:string)=>s.replace(/[^\p{L}\p{N} _-]/gu,"").trim().slice(0,100)||"receta";
export {safeName};
const meta=(r:ExportRecipe)=>[clean(r.method)||"Tradicional",r.time?clean(r.time)+" min":"",r.servings?clean(r.servings)+" personas":"",clean(r.difficulty)].filter(Boolean).join(" · ");
const sections=(r:ExportRecipe)=>[["Ingredientes",clean(r.ingredients)],["Preparación",clean(r.steps)],["Notas",clean(r.notes)],["Texto original",!r.ingredients&&!r.steps?clean(r.sourceText):""],["Fuente",/^https?:\/\//i.test(clean(r.sourceUrl))?clean(r.sourceUrl):""]].filter(x=>x[1]);
function wrap(text:string,width:number,measure:(t:string)=>number):string[]{
 const out:string[]=[];for(const paragraph of String(text).split("\n")){if(!paragraph.trim()){out.push("");continue}let line="";for(const word of paragraph.trim().split(/\s+/)){const trial=line?line+" "+word:word;if(measure(trial)<=width){line=trial;continue}if(line){out.push(line);line=""}if(measure(word)<=width){line=word;continue}let part="";for(const ch of word){if(part&&measure(part+ch)>width){out.push(part);part=ch}else part+=ch}line=part;}if(line)out.push(line)}return out;
}
async function loadPhoto(src?:string):Promise<HTMLImageElement|null>{
 if(!src||typeof document==="undefined")return null;
 return new Promise(resolve=>{const img=new Image();let done=false;const finish=(v:HTMLImageElement|null)=>{if(!done){done=true;clearTimeout(t);resolve(v)}};const t=setTimeout(()=>finish(null),5000);img.onload=()=>finish(img);img.onerror=()=>finish(null);if(!src.startsWith("data:")&&!src.startsWith("blob:"))img.crossOrigin="anonymous";img.src=src;});
}
function coverCrop(ctx:CanvasRenderingContext2D,img:HTMLImageElement,x:number,y:number,w:number,h:number){const factor=Math.max(w/img.naturalWidth,h/img.naturalHeight);const dw=img.naturalWidth*factor,dh=img.naturalHeight*factor;ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.drawImage(img,x+(w-dw)/2,y+(h-dh)/2,dw,dh);ctx.restore();}
function canvasBlob(canvas:HTMLCanvasElement,type:string,quality?:number){return new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("No se pudo crear la imagen")),type,quality));}
export async function makeRecipeCard(r:ExportRecipe):Promise<{file:File;photoIncluded:boolean}>{
 const W=1080,pad=60;const canvas=document.createElement("canvas");canvas.width=W;canvas.height=100;let ctx=canvas.getContext("2d");if(!ctx)throw Error("El dispositivo no puede crear una ficha");
 const photo=await loadPhoto(r.photo);const rows:{text:string;font:string;color:string;line:number}[]=[];
 const add=(text:string,font:string,color:string,line:number)=>{ctx!.font=font;for(const t of wrap(text,W-pad*2,x=>ctx!.measureText(x).width))rows.push({text:t,font,color,line})};
 add("MI RECETARIO PREMIUM","600 24px system-ui","#d9b477",37);add(clean(r.title)||"Receta","700 52px Georgia","#f7f3e8",64);add(meta(r),"500 26px system-ui","#d2c7af",40);
 for(const [heading,body] of sections(r)){rows.push({text:"",font:"24px system-ui",color:"#eee",line:20});add(heading.toUpperCase(),"700 27px system-ui","#e6bd79",43);add(body,"30px system-ui","#f3f1e8",43)}
 // Photo is placed above the text.
 const photoH=photo?430:0;const H=pad*2+photoH+(photo?22:0)+rows.reduce((n,r)=>n+r.line,0)+45;
 if(H>9500)throw Error("La receta es demasiado larga para una sola imagen. Comparte su PDF, que contiene todo el texto.");
 canvas.height=H;ctx=canvas.getContext("2d");if(!ctx)throw Error("No se pudo crear la ficha");
 ctx.fillStyle="#151a15";ctx.fillRect(0,0,W,H);ctx.strokeStyle="#b18d53";ctx.lineWidth=3;ctx.strokeRect(25,25,W-50,H-50);
 let y=pad;ctx.textBaseline="top";
 if(photo){coverCrop(ctx,photo,pad,y,W-pad*2,photoH);y+=photoH+22;}
 for(const row of rows){ctx.font=row.font;ctx.fillStyle=row.color;ctx.fillText(row.text,pad,y);y+=row.line}
 ctx.font="20px system-ui";ctx.fillStyle="#b9a57a";ctx.fillText("FERHUGAR · COCINA FAMILIAR",pad,H-65);
 const blob=await canvasBlob(canvas,"image/png");return {file:new File([blob],safeName(clean(r.title))+"-ficha.png",{type:"image/png"}),photoIncluded:!!photo};
}
const A4:[number,number]=[595.28,841.89],GOLD=rgb(.66,.46,.20),INK=rgb(.13,.17,.13),MUTED=rgb(.35,.38,.34),PAPER=rgb(.99,.98,.95);
function pdfSafe(s:string,font:PDFFont){let out="";for(const ch of String(s).replace(/\t/g," ").replace(/\u00a0/g," ")){if(ch==="\n"){out+="\n";continue}if(ch==="\r")continue;try{font.encodeText(ch);out+=ch}catch{out+=ch==="→"?"-":ch==="✓"?"OK":ch==="×"?"x":"?"}}return out;}
async function pdfPhoto(doc:PDFDocument,src?:string){
 const img=await loadPhoto(src);if(!img)return null;
 try{const c=document.createElement("canvas");const factor=Math.min(1,1000/Math.max(img.naturalWidth,img.naturalHeight));c.width=Math.max(1,Math.round(img.naturalWidth*factor));c.height=Math.max(1,Math.round(img.naturalHeight*factor));const ctx=c.getContext("2d");if(!ctx)return null;ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);const blob=await canvasBlob(c,"image/jpeg",.82);return await doc.embedJpg(await blob.arrayBuffer());}catch{return null}
}
export async function makeRecipeBook(input:ExportRecipe[],options:{title:string;author?:string;photos?:boolean;cover?:boolean},progress?:(done:number,total:number)=>void):Promise<Uint8Array>{
 if(!input.length)throw Error("No hay recetas en esta selección");
 const doc=await PDFDocument.create();doc.setTitle(clean(options.title)||"Mi Recetario");doc.setAuthor(clean(options.author)||"Ferhugar");
 const normal=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold),serif=await doc.embedFont(StandardFonts.TimesRomanBold);
 const recipes=[...input].sort((a,b)=>(clean(a.method)||"Tradicional").localeCompare(clean(b.method)||"Tradicional","es")||clean(a.title).localeCompare(clean(b.title),"es"));
 const W=A4[0],H=A4[1],M=44,width=W-M*2;
 const draw=(p:PDFPage,t:string,x:number,y:number,size:number,font:PDFFont=normal,color=INK)=>p.drawText(pdfSafe(t,font),{x,y,size,font,color});
 const lines=(t:string,f:PDFFont,size:number,w=width)=>wrap(pdfSafe(t,f),w,x=>f.widthOfTextAtSize(x,size));
 const base=(label:string)=>{const page=doc.addPage(A4);page.drawRectangle({x:0,y:0,width:W,height:H,color:PAPER});draw(page,label,M,H-30,10,bold,GOLD);page.drawLine({start:{x:M,y:H-39},end:{x:W-M,y:H-39},thickness:1,color:GOLD});return page};
 const entries:{title:string;method:string;page:number}[]=[];
 let indices:PDFPage[]=[];
 if(options.cover!==false){const cover=base("FERHUGAR · PREMIUM EDITION");cover.drawRectangle({x:26,y:40,width:W-52,height:H-90,borderColor:GOLD,borderWidth:1.6});let y=H-220;for(const t of lines(clean(options.title)||"Mi recetario",serif,43,width-25)){draw(cover,t,M+10,y,43,serif);y-=53}draw(cover,"RECETAS DE NUESTRA COCINA",M+10,y-35,16,bold,GOLD);if(options.photos!==false&&y>345){const hero=await pdfPhoto(doc,recipes.find(r=>r.photo)?.photo);if(hero){const d=hero.scale(Math.min((width-20)/hero.width,Math.min(230,y-250)/hero.height));cover.drawImage(hero,{x:(W-d.width)/2,y:215,width:d.width,height:d.height});}}draw(cover,clean(options.author)||"Ferhugar",M+10,185,18,normal);draw(cover,recipes.length+" recetas  ·  "+new Date().toLocaleDateString("es-ES"),M+10,150,12,normal,MUTED);
  for(let i=0;i<Math.ceil(recipes.length/22);i++)indices.push(base("ÍNDICE DE RECETAS"));
 }
 let photoSkipped=0;
 for(let idx=0;idx<recipes.length;idx++){
  const r=recipes[idx],method=clean(r.method)||"Tradicional",title=clean(r.title)||"Receta";let p=base(method.toUpperCase()),y=H-65;entries.push({title,method,page:doc.getPageCount()});
  function next(){p=base(method.toUpperCase()+" · CONTINUACIÓN");y=H-65;draw(p,lines(title,bold,12)[0]||"Receta",M,y,12,bold);y-=23;}
  function writeText(text:string,font:PDFFont,size:number,gap:number,color=INK){for(const line of lines(text,font,size)){if(y<60)next();draw(p,line,M,y,size,font,color);y-=gap;}}
  writeText(title,serif,26,32);writeText(meta(r),normal,12,17,MUTED);y-=8;
  if(options.photos!==false&&r.photo){const img=await pdfPhoto(doc,r.photo);if(img){const dim=img.scale(Math.min(width/img.width,190/img.height));if(y-dim.height<80)next();p.drawImage(img,{x:M,y:y-dim.height,width:dim.width,height:dim.height});y-=dim.height+18;}else photoSkipped++}
  for(const [heading,body] of sections(r)){if(y<115)next();y-=7;writeText(heading,bold,14,20,GOLD);writeText(body,normal,11.5,16);y-=9;}
  progress?.(idx+1,recipes.length);
 }
 if(indices.length){for(let i=0;i<indices.length;i++){const p=indices[i];draw(p,"Índice",M,H-82,32,serif);let y=H-115;for(const e of entries.slice(i*22,i*22+22)){const titleLines=lines(e.title,bold,12,width-70),titleLine=(titleLines[0]||"Receta")+(titleLines.length>1?"…":"");draw(p,titleLine,M,y,12,bold);draw(p,e.method,M,y-13,9,normal,MUTED);const pageText=String(e.page);draw(p,pageText,W-M-bold.widthOfTextAtSize(pageText,12),y,12,bold,GOLD);y-=30}}}
 doc.getPages().forEach((p,i)=>{draw(p,"FERHUGAR · MI RECETARIO",M,23,9,normal,MUTED);draw(p,String(i+1),W-M-14,23,10,bold,GOLD)});
 if(photoSkipped)doc.setSubject(photoSkipped+" fotografías no pudieron cargarse");
 return doc.save();
}
export function downloadFile(file:Blob,name:string){const url=URL.createObjectURL(file),a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
