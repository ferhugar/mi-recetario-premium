import {useEffect,useRef,useState} from "react";
export type VoiceCommand={type:"next"|"previous"|"repeat"|"ingredients"|"remaining"|"stopTimer"|"stopVoice"|"markIngredient"|"undoIngredient"|"readIngredient"}|{type:"timer";seconds:number};
const normalize=(s:string)=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim();
const numbers:Record<string,number>={un:1,uno:1,una:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,nueve:9,diez:10,once:11,doce:12,trece:13,catorce:14,quince:15,dieciseis:16,diecisiete:17,dieciocho:18,diecinueve:19,veinte:20,veintiuno:21,veintiun:21,veintidos:22,veintitres:23,veinticuatro:24,veinticinco:25,veintiseis:26,veintisiete:27,veintiocho:28,veintinueve:29,treinta:30,cuarenta:40,cincuenta:50,sesenta:60,setenta:70,ochenta:80,noventa:90,cien:100};
function numberValue(s:string){if(/^\d+$/.test(s))return Number(s);if(s in numbers)return numbers[s];const m=s.match(/^([a-z]+) y ([a-z]+)$/);return m&&numbers[m[1]]>=30&&numbers[m[1]]<=90&&numbers[m[2]]>=1&&numbers[m[2]]<=9?numbers[m[1]]+numbers[m[2]]:0}
export function parseVoiceCommand(raw:string):VoiceCommand|null{
 const s=normalize(raw).replace(/^(?:chef|cocina pro) /,"");
 if(/^(?:siguiente|siguiente paso|paso siguiente|avanzar)$/.test(s))return {type:"next"};
 if(/^(?:anterior|paso anterior|volver al paso anterior|retroceder)$/.test(s))return {type:"previous"};
 if(/^(?:repetir|repite|repite el paso|leer paso|leer|lee el paso)$/.test(s))return {type:"repeat"};
 if(/^(?:ingredientes|leer ingredientes|preparar ingredientes)$/.test(s))return {type:"ingredients"};
 if(/^(?:marcar ingrediente|marca ingrediente|marca el ingrediente|ingrediente añadido|ingrediente anadido|ya echado)$/.test(s))return {type:"markIngredient"};
 if(/^(?:desmarcar ultimo|desmarca el ultimo|desmarcar ultimo ingrediente|deshacer ingrediente)$/.test(s))return {type:"undoIngredient"};
 if(/^(?:leer siguiente ingrediente|lee siguiente ingrediente|lee el siguiente ingrediente)$/.test(s))return {type:"readIngredient"};
 if(/^(?:tiempo restante|cuanto queda|cuanto tiempo queda)$/.test(s))return {type:"remaining"};
 if(/^(?:parar|detener|cancelar) (?:el )?temporizador$/.test(s))return {type:"stopTimer"};
 if(/^(?:dejar de escuchar|apagar microfono|desactivar microfono)$/.test(s))return {type:"stopVoice"};
 const m=s.match(/^(?:(?:pon|poner|inicia|iniciar) (?:un |el )?)?temporizador(?: de| por| para)? (.+) (minutos?|segundos?)$/);
 if(m){const n=numberValue(m[1]),seconds=n*(m[2].startsWith("minuto")?60:1);if(Number.isFinite(seconds)&&seconds>=1&&seconds<=86400)return {type:"timer",seconds}}
 return null;
}
export function narrationChunks(text:string){return text.split(/\n+/).flatMap(line=>{const words=line.trim().split(/\s+/);const parts:string[]=[];let current="";for(const word of words){if(!word)continue;if(current&&current.length+word.length+1>170){parts.push(current);current=""}current+=(current?" ":"")+word}if(current)parts.push(current);return parts})}
let alarmContext:AudioContext|null=null;
export function prepareTimerAlarm(){try{const C=window.AudioContext||(window as any).webkitAudioContext;if(!C)return;if(!alarmContext||alarmContext.state==="closed")alarmContext=new C();if(alarmContext.state==="suspended")void alarmContext.resume().catch(()=>{})}catch{}}
export function playTimerAlarm(){try{if(navigator.vibrate)navigator.vibrate([200,120,200,120,350]);const ctx=alarmContext;if(!ctx||ctx.state!=="running")return;for(let i=0;i<3;i++){const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime+i*.27;osc.frequency.value=880;gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.15,t+.025);gain.gain.exponentialRampToValueAtTime(.001,t+.18);osc.connect(gain);gain.connect(ctx.destination);osc.start(t);osc.stop(t+.2)}}catch{}}
const getRecognition=()=>typeof window==="undefined"?null:(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition||null;
export function useCookingVoice(active:boolean,onCommand:(cmd:VoiceCommand)=>void){
 const supported=typeof window!=="undefined"&&"speechSynthesis" in window&&"SpeechSynthesisUtterance" in window,micSupported=!!getRecognition();
 const [speaking,setSpeaking]=useState(false),[micEnabled,setMicEnabled]=useState(false),[listening,setListening]=useState(false),[message,setMessage]=useState("");
 const mic=useRef(false),speakingRef=useRef(false),session=useRef<any>(null),restart=useRef<ReturnType<typeof setTimeout>|null>(null),epoch=useRef(0),activeRef=useRef(active),command=useRef(onCommand),speechObject=useRef<SpeechSynthesisUtterance|null>(null);
 activeRef.current=active;command.current=onCommand;
 function clearRestart(){if(restart.current!==null){clearTimeout(restart.current);restart.current=null}}
 function abortRecognition(){clearRestart();const r=session.current;session.current=null;if(r){r.onend=null;r.onresult=null;r.onerror=null;try{r.abort()}catch{}}setListening(false)}
 function disableMic(messageText=""){mic.current=false;abortRecognition();setMicEnabled(false);if(messageText)setMessage(messageText)}
 function schedule(){clearRestart();if(mic.current&&activeRef.current&&!speakingRef.current&&document.visibilityState==="visible")restart.current=setTimeout(beginRecognition,400)}
 function beginRecognition(){
  if(!mic.current||!activeRef.current||speakingRef.current||session.current||document.visibilityState!=="visible")return;
  const R=getRecognition();if(!R){disableMic("Control por voz no disponible en este navegador.");return}
  try{
   const r=new R();session.current=r;r.lang="es-ES";r.continuous=false;r.interimResults=false;r.maxAlternatives=1;
   r.onstart=()=>{if(session.current===r){setListening(true);setMessage("Escuchando…")}};
   r.onresult=(event:any)=>{if(session.current!==r||!mic.current||speakingRef.current)return;const text=String(event.results?.[event.resultIndex||0]?.[0]?.transcript||"");const cmd=parseVoiceCommand(text);if(!cmd){setMessage("No se reconoció un comando. Prueba «siguiente» o «repetir».");return}setMessage("Reconocido: "+text);if(cmd.type==="stopVoice"){disableMic("Micrófono desactivado");return}command.current(cmd)};
   r.onerror=(event:any)=>{if(session.current!==r)return;if(["not-allowed","service-not-allowed","audio-capture","network","language-not-supported"].includes(event.error)){disableMic("No se pudo usar el micrófono. Comprueba el permiso, conexión y navegador.")}};
   r.onend=()=>{if(session.current!==r)return;session.current=null;setListening(false);schedule()};r.start();
  }catch{disableMic("No se pudo iniciar el micrófono. Pulsa de nuevo o usa los botones.")}
 }
 function enableMic(){if(!micSupported||!active)return;prepareTimerAlarm();mic.current=true;setMicEnabled(true);setMessage("Activando micrófono…");beginRecognition()}
 function stopSpeaking(resume=true){epoch.current++;speechObject.current=null;if(supported)window.speechSynthesis.cancel();speakingRef.current=false;setSpeaking(false);if(resume)schedule()}
 function speak(text:string){
  if(!supported||!activeRef.current){setMessage("Lectura en voz alta no disponible.");return}
  const chunks=narrationChunks(text);if(!chunks.length)return;
  stopSpeaking(false);abortRecognition();const current=++epoch.current;speakingRef.current=true;setSpeaking(true);setMessage("Leyendo…");
  const synth=window.speechSynthesis,voices=synth.getVoices(),voice=voices.find(v=>v.lang.toLowerCase()==="es-es")||voices.find(v=>v.lang.toLowerCase().startsWith("es"));
  const finish=(error=false)=>{if(epoch.current!==current)return;epoch.current++;speechObject.current=null;speakingRef.current=false;setSpeaking(false);setMessage(error?"No se pudo leer. Pulsa «Leer» para intentarlo de nuevo.":"Lectura terminada.");schedule()};
  const next=(i:number)=>{if(epoch.current!==current||!activeRef.current)return;if(i>=chunks.length){finish();return}const utter=new SpeechSynthesisUtterance(chunks[i]);speechObject.current=utter;utter.lang="es-ES";if(voice)utter.voice=voice;utter.rate=.95;utter.onend=()=>next(i+1);utter.onerror=()=>finish(true);try{synth.speak(utter)}catch{finish(true)}};
  next(0);
 }
 useEffect(()=>{if(!active){disableMic();stopSpeaking(false);setMessage("");return}const hide=()=>{if(document.visibilityState!=="visible"){disableMic("Micrófono desactivado al salir de la pantalla.");stopSpeaking(false)}};document.addEventListener("visibilitychange",hide);return()=>{document.removeEventListener("visibilitychange",hide);mic.current=false;abortRecognition();stopSpeaking(false);setMicEnabled(false)}},[active]);
 return {supported,micSupported,speaking,micEnabled,listening,message,speak,stopSpeaking,enableMic,disableMic};
}
