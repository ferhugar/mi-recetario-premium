// Local OCR helpers. Keep original words, discard familiar navigation chrome and overlapping lines.
const key=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
export function cleanOcr(text:string):string[]{
 return text.split(/\r?\n/).map(x=>x.trim()).filter(x=>x&&!/cocinar hoy/i.test(x)&&!/^(?:[\s\W]*\d{1,2}:\d{2}\b.*|[‹<←]?[\s]*cocinar hoy[\s\W]*|sugerencias|dispositivos y accesorios|(?:[A-Za-z]\s+)?tm7\s*\/.*|[\W_]+)$/i.test(x)).map(x=>x.replace(/^[←‹<€]\s*/,''));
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
