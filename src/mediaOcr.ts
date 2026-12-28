// Local OCR helpers. Keep original words, discard familiar navigation chrome and overlapping lines.
const key=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
export function cleanOcr(text:string):string[]{
 return text.split(/\r?\n/).map(x=>x.trim()).filter(x=>x&&!/cocinar hoy/i.test(x)&&!/^(?:[\s\W]*\d{1,2}:\d{2}\b.*|[‹<←]?[\s]*cocinar hoy[\s\W]*|sugerencias|dispositivos y accesorios|(?:[A-Za-z]\s+)?tm7\s*\/.*|[\W_]+)$/i.test(x)).map(x=>x.replace(/^[←‹<€]\s*/,''));
}
// Ingredient photos often look like punctuation or short words to OCR. Only
// strip a prefix when the recipe quantity is identifiable, not recipe steps.
const amount=/(?:^|\s)(?:\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?|[¼½¾⅓⅔])\s*(?:(?:kg|g|gr|ml|cl|dl|l)\b|(?:cucharad(?:a|ita)s?|pizcas?|pellizcos?|dientes?|tazas?|vasos?|huevos?|cebollas?|patatas?|zanahorias?|limones?|tomates?|hojas?|ramitas?|ud(?:s)?|unidades?)\b)/i;
const prepHeading=/^(?:preparaci[oó]n|elaboraci[oó]n|instrucciones|pasos|procedimiento|notas|consejos)\s*[:：]?$/i;
const ingredientHeading=/^ingredientes?\s*[:：]?$/i;
function stripIconPrefix(line:string,conservative=false){
 const m=line.match(amount);if(!m||m.index===undefined)return line;
 const start=m.index+(m[0][0]===' '?1:0),prefix=line.slice(0,start).trim();
 // Preserve meaningful qualifiers such as “aprox.” and “entre”.
 if(conservative&&/^[\p{L}\s]+$/u.test(prefix)&&prefix.replace(/\s/g,'').length>2)return line;
 if(prefix&&prefix.length<=24&&prefix.split(/\s+/).length<=3&&!/\b(?:aprox|aproximadamente|entre|unos?|unas?|hasta|de|alrededor|para|m[aá]s|menos)\b/i.test(prefix)&&(!/^\d/.test(prefix)||/^\d{1,2}[%&@#*]$/.test(prefix)))return line.slice(start).trim();
 return line;
}
function iconOnly(line:string){return /^[\s^~|_<>«»©®€$%&@#*+×÷=°¨'"`.,;:!?()[\]{}\\/🌀]+$/u.test(line)||/^(?:[a-zA-Z]\s*){1,2}[\s^~|_<>«»©®€$%&@#*+×÷=°¨'"`.,;:!?()[\]{}\\/]*$/u.test(line)&&!/^(?:té|te|sal)$/i.test(line)||/^(?:[^\p{L}\p{N}]*[a-zA-Z][^\p{L}\p{N}]+){1,3}$/u.test(line);}
export function cleanIngredientText(text:string,ingredientsOnly=false):string{
 const lines=text.split(/\r?\n/);let inIngredients=ingredientsOnly;const hasHeading=lines.some(l=>ingredientHeading.test(l.trim()));
 return lines.map(line=>{
  const trimmed=line.trim();if(ingredientHeading.test(trimmed)){inIngredients=true;return line;}
  if(prepHeading.test(trimmed)||(!ingredientsOnly&&/^(?:\d+\s*[.)-]?\s+)?(?:ponga|añada|incorpore|agregue|deje|vierta|mezcle|trocee|programe|retire|precaliente|cocine|coloque|forme|fría|añade|mezcla|cocina|pon)\b/i.test(trimmed))){inIngredients=false;return line;}
  if(!inIngredients){if(!hasHeading&&!ingredientsOnly&&amount.test(trimmed))return stripIconPrefix(trimmed,true);return line;}
  if(iconOnly(trimmed))return '';
  return stripIconPrefix(trimmed).replace(/^[\s|_~^<>©®€$@#*+×÷=°¨]+/u,'').trim();
 }).filter(l=>l.trim()).join('\n');
}
type OcrWord={text:string;confidence:number;bbox:{x0:number;x1:number;y0:number;y1:number}};
type OcrLine={text:string;words:OcrWord[];bbox:OcrWord['bbox']};
type OcrData={text?:string;blocks?:{paragraphs:{lines:OcrLine[]}[]}[]|null};
// Use real word positions to ignore the separate column of ingredient pictures.
// Require at least three quantities aligned on the same x coordinate: this
// avoids cropping handwritten lists, normal prose or preparation step numbers.
export function extractOcrText(data:OcrData):string{
 const raw=String(data.text||'');const lines=data.blocks?.flatMap(b=>b.paragraphs.flatMap(p=>p.lines))||[];
 if(!lines.length)return cleanIngredientText(raw);
 const candidates=lines.flatMap(line=>{
  const words=line.words||[];for(let i=0;i<Math.min(4,words.length);i++){
   if(!/^(?:\d|[¼½¾⅓⅔])/.test(words[i].text))continue;
   const joined=words.slice(i).map(w=>w.text).join(' ');if(joined.match(amount)?.index!==0)continue;
   return [{x:words[i].bbox.x0,y:words[i].bbox.y0,h:Math.max(1,words[i].bbox.y1-words[i].bbox.y0),line}];
  }return [];
 });
 let cluster:typeof candidates=[];
 for(const c of candidates){const near=candidates.filter(v=>Math.abs(v.x-c.x)<=Math.max(8,c.h*.45));if(near.length>cluster.length)cluster=near;}
 if(cluster.length<3)return cleanIngredientText(raw);
 const sorted=cluster.map(c=>c.x).sort((a,b)=>a-b),column=sorted[Math.floor(sorted.length/2)],height=cluster.map(c=>c.h).sort((a,b)=>a-b)[Math.floor(cluster.length/2)];
 const hasLeftIcon=lines.some(l=>l.words?.some(w=>w.bbox.x1<column-height*.35&&w.bbox.y0>=Math.min(...cluster.map(c=>c.y))-height&&w.bbox.y0<=Math.max(...cluster.map(c=>c.y))+height));
 if(!hasLeftIcon||column<height*1.6)return cleanIngredientText(raw);
 const minY=Math.min(...cluster.map(c=>c.y))-height*.7,lastY=Math.max(...cluster.map(c=>c.y));
 const nextHeading=lines.filter(l=>l.bbox.y0>lastY&&prepHeading.test(l.text.trim())).map(l=>l.bbox.y0);
 const maxY=Math.min(lastY+height*2,...nextHeading.map(y=>y-1));
 const cleaned=lines.map(l=>{
  if(l.bbox.y0<minY||l.bbox.y0>maxY||!l.words?.length)return l.text.trim();
  // Preserve genuine headings and any line outside the ingredient column.
  if(ingredientHeading.test(l.text.trim())||prepHeading.test(l.text.trim()))return l.text.trim();
  const words=l.words.filter(w=>w.bbox.x1>=column-height*.35);
  return words.map(w=>w.text).join(' ').trim();
 }).filter(Boolean).join('\n');
 return cleanIngredientText(cleaned);
}
function similar(a:string,b:string){
 const x=key(a),y=key(b);return x===y||(Math.min(x.length,y.length)>=18&&(x.includes(y)||y.includes(x))&&Math.min(x.length,y.length)/Math.max(x.length,y.length)>.84);
}
export function mergeFrames(frames:string[]):string{
 let lines:string[]=[];let title='';
 for(const frame of frames){
  let next=cleanOcr(frame);if(!next.length)continue;
  // Repeated title or navigation at the top/bottom of a scrolling screenshot.
  if(!title&&next[0]&&!/^\d|^ingredientes$|^preparaci[oó]n$/i.test(next[0]))title=next[0];
  if(lines.length&&title)next=next.filter(x=>!similar(x,title));
  let best=0,end=0;
  // Match a run near the tail of accumulated text to a run in the current frame.
  for(let i=Math.max(0,lines.length-60);i<lines.length;i++)for(let j=0;j<Math.min(14,next.length);j++){
   let n=0;while(i+n<lines.length&&j+n<next.length&&similar(lines[i+n],next[j+n]))n++;
   if(n>best&&(n>=2||key(next[j]).length>=28)){best=n;end=j+n;}
  }
  if(best)next=next.slice(end);
  for(const line of next){if(!lines.slice(-45).some(x=>similar(x,line)))lines.push(line);}
 }
 return lines.join('\n');
}
export function videoTimes(duration:number):number[]{
 const last=Math.max(0,duration-.12),count=Math.min(28,Math.max(1,Math.ceil(last/1.05)+1));
 return Array.from({length:count},(_,i)=>count===1?0:i*last/(count-1));
}
function eventOnce(media:HTMLVideoElement,event:string,action:()=>void,timeout=12000){
 return new Promise<void>((resolve,reject)=>{
  const cleanup=()=>{clearTimeout(timer);media.removeEventListener(event,ok);media.removeEventListener('error',bad)};
  const ok=()=>{cleanup();resolve()},bad=()=>{cleanup();reject(Error('No se pudo leer el vídeo. Prueba con MP4.'))};
  const timer=setTimeout(bad,timeout);media.addEventListener(event,ok,{once:true});media.addEventListener('error',bad,{once:true});try{action()}catch{bad()}
 });
}
export async function scanVideo(file:File,recognize:(canvas:HTMLCanvasElement,index:number,total:number)=>Promise<string>,onProgress:(pct:number)=>void){
 if(!file.type.startsWith('video/')&&!/\.(mp4|webm|mov|m4v)$/i.test(file.name))throw Error('Selecciona un vídeo MP4, MOV o WebM.');
 if(file.size>100_000_000)throw Error('El vídeo supera 100 MB. Recórtalo e inténtalo otra vez.');
 const url=URL.createObjectURL(file),video=document.createElement('video');video.muted=true;video.playsInline=true;video.preload='auto';
 try{
  await eventOnce(video,'loadeddata',()=>{video.src=url;video.load()});
  if(!Number.isFinite(video.duration)||video.duration<=0||video.duration>60)throw Error('Selecciona un vídeo de hasta 60 segundos.');
  const times=videoTimes(video.duration),canvas=document.createElement('canvas'),thumb=document.createElement('canvas');
  const ratio=Math.min(1,2000/Math.max(video.videoWidth,video.videoHeight));canvas.width=Math.round(video.videoWidth*ratio);canvas.height=Math.round(video.videoHeight*ratio);thumb.width=32;thumb.height=56;
  const ctx=canvas.getContext('2d')!,small=thumb.getContext('2d',{willReadFrequently:true})!;let previous:Uint8ClampedArray|undefined;const frames:string[]=[];let failed=0;
  for(const [i,t] of times.entries()){
   if(Math.abs(video.currentTime-t)>.025)await eventOnce(video,'seeked',()=>{video.currentTime=t});
   ctx.drawImage(video,0,0,canvas.width,canvas.height);small.drawImage(video,0,0,thumb.width,thumb.height);
   const pixels=small.getImageData(0,0,thumb.width,thumb.height).data;
   let delta=0;if(previous)for(let p=0;p<pixels.length;p+=4)delta+=Math.abs(previous[p]-pixels[p]);
   if(!previous||delta/(pixels.length/4)>2.0){
    try{const recognized=await recognize(canvas,i,times.length);if(recognized.trim())frames.push(recognized);else failed++;}catch{failed++;}
    previous=pixels;
   }
   onProgress(Math.round((i+1)*100/times.length));
  }
  const text=mergeFrames(frames);if(!text.trim())throw Error('No se encontró texto legible en el vídeo. Prueba con capturas nítidas.');return {text,failed};
 }finally{video.removeAttribute('src');video.load();URL.revokeObjectURL(url)}
}
