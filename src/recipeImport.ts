export type ImportedRecipe={
 title:string;ingredients:string;steps:string;notes:string;method:string;
 category:string;time:string;servings:string;sourceUrl:string;sourceText:string;
 methodConfidence:"alta"|"media"|"baja";methodAlternatives:string[];
};
const normalized=(value:string)=>value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
const applianceRules=[
 {name:"Thermomix",strong:/\bthermomix\b|\btm\s*(?:31|5|6|7)\b|\b(?:seg|min)\s*\/\s*(?:\d+\s*°?c\s*\/\s*)?vel\.?\s*\d+/g,weak:/\bvaroma\b|\bgiro inverso\b|\bvelocidad cuchara\b|\bvelocidad\s*\d+|\bvel\.?\s*\d+|\b(?:seg|min)\s*\/\s*(?:\d+\s*°?c\s*\/\s*)?vel\b/g},
 {name:"Olla de cocción lenta",strong:/\bolla (?:de )?(?:coccion lenta|lenta)\b|\bslow cooker\b|\bcrock[ -]?pot\b/g,weak:/\b(?:cocinar|cocer)\s+(?:en\s+)?(?:baja|alta)\s+(?:temperatura|potencia)\b|\b\d+\s*horas?\s+en\s+(?:baja|alta)\b/g},
 {name:"Air fryer",strong:/\bair\s*fry(?:er)?\b|\bfreidora\s+(?:de aire|sin aceite)\b|\bcosori\b/g,weak:/\b(?:cesta|cestillo) de la freidora\b|\bagita (?:la )?cesta\b/g},
 {name:"Horno",strong:/\bhorno\b|\bhornear\b|\bhornead[oa]\b/g,weak:/\b(?:calor arriba y abajo|bandeja del horno|gratinador)\b/g},
 {name:"Vitrocerámica",strong:/\bvitroceramica\b|\bvitro\b|\bplaca (?:de )?(?:induccion|coccion)\b/g,weak:/\bsarten\b|\bcazo\b|\bcacerola\b|\bfuego (?:medio|bajo|alto|suave)\b|\bsof(?:reir|rie)\b/g}
];
function count(text:string,re:RegExp){return (text.match(re)||[]).length}
export function identifyMethod(text:string,title="",fallback="Tradicional"){
 const all=normalized(text),header=normalized(title);
 const scores=applianceRules.map(rule=>({name:rule.name,score:count(all,rule.strong)*5+count(all,rule.weak)*2+count(header,rule.strong)*7}));
 scores.sort((a,b)=>b.score-a.score);
 const first=scores[0],second=scores[1];
 if(!first.score)return {method:fallback,confidence:"baja" as const,alternatives:[]};
 const alternatives=scores.filter(x=>x.score>=Math.max(3,first.score*.5)).map(x=>x.name);
 const confidence=first.score>=5&&first.score>=second.score+4?"alta":first.score>=2&&first.score>second.score?"media":"baja";
 return {method:first.name,confidence:confidence as "alta"|"media"|"baja",alternatives};
}
const ingredient=/^(?:[•·*\-]\s*)?(?:(?:\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?|[¼½¾⅓⅔])\b|(?:una?|dos|tres|cuatro)\s+(?:cucharad|taza|diente|pizca)|sal\b|pimienta\b|aceite\b)/i;
const step=/^(?:\d+\s*[.)-]\s*|\d+\s+(?=(?:ponga|añada|incorpore|agregue|deje|vierta|mezcle|una vez|trocee|programe|retire|precaliente|cocine|coloque|forme|fría)\b)|paso\s*\d+\s*[:.-]?\s*|(?:ponga|añada|incorpore|agregue|deje|vierta|mezcle|una vez|trocee|programe|retire|precaliente|cocine|coloque|forme|fría)\b|precalienta\b|mezcla\b|añade\b|agrega\b|coloca\b|cocina\b|corta\b|trocea\b|pon\b|vierte\b|calienta\b|hornea\b|programa\b|sazona\b|introduce\b|remueve\b)/i;
function cleanLine(s:string){return s.replace(/^[\s•·*\-]+/,"").trim()}
function headerKey(line:string){
 const l=normalized(line).replace(/^[\s•·*\-]+/,"").trim();
 const m=l.match(/^(ingredientes?|preparacion|elaboracion|instrucciones|procedimiento|pasos?|modo de preparacion|notas?|consejos?|trucos?|observaciones|servir|tiempo(?: total)?|raciones|personas|porciones)(?:\s*[:：]\s*(.*)|\s*)$/);
 if(!m)return null;
 const h=m[1];const kind=/^ingrediente/.test(h)?"ingredients":/^(nota|consejo|truco|observacion|servir)/.test(h)?"notes":/^(tiempo|raciones|personas|porciones)/.test(h)?"meta":"steps";
 return {kind,inline:line.includes(":")?line.slice(line.indexOf(":")+1).trim():line.includes("：")?line.slice(line.indexOf("：")+1).trim():""};
}
function categoryFromTitle(title:string){
 const t=normalized(title);
 if(/\b(tarta|bizcocho|flan|galletas?|postre|brownie|natillas|helado|mousse|pastel dulce)\b/.test(t))return "Postres";
 if(/\b(pollo|ternera|cerdo|cordero|carne|pavo|costillas|solomillo|albóndigas|hamburguesa)\b/.test(t))return "Carnes";
 if(/\b(merluza|salmon|bacalao|atun|pescado|dorada|lubina|gambas|calamares)\b/.test(t))return "Pescados";
 if(/\b(arroz|pasta|macarrones|espaguetis|risotto|lasa[nñ]a)\b/.test(t))return "Arroces y pasta";
 if(/\b(lentejas|garbanzos|alubias|judias|legumbres)\b/.test(t))return "Legumbres";
 if(/\b(sopa|crema|caldo)\b/.test(t))return "Sopas y cremas";
 if(/\b(verduras|ensalada|calabacin|berenjena|brocoli|coliflor|espinacas)\b/.test(t))return "Verduras";
 if(/\b(salsa|mayonesa|alioli)\b/.test(t))return "Salsas";
 return "Otros";
}
export function parseRecipe(text:string,sourceUrl="",fallback="Tradicional"):ImportedRecipe{
 const raw=text.replace(/\r/g,"").trim();const lines=raw.split("\n").map(x=>x.trim()).filter(Boolean);
 let title="",zone="",ingredients:string[]=[],steps:string[]=[],notes:string[]=[];let numberedSteps=false,pendingStep="";
 for(const rawLine of lines){
  let line=cleanLine(rawLine);if(!line)continue;
  if(/^\d{1,2}[.)]?$/.test(line)){pendingStep=line.replace(/[.)]$/,"");continue;}
  if(pendingStep){line=pendingStep+". "+line;pendingStep="";}
  const h=headerKey(line);
  if(h){zone=h.kind==="meta"?zone:h.kind;if(h.inline&&h.kind!=="meta"){if(h.kind==="ingredients")ingredients.push(h.inline);if(h.kind==="steps")steps.push(h.inline);if(h.kind==="notes")notes.push(h.inline)}continue}
  if(!title&&!zone&&!ingredient.test(line)&&!step.test(line)&&!/^https?:\/\//i.test(line)&&! /^(tiempo|raciones|personas|porciones)\b/i.test(line)){
   title=line.replace(/^receta\s*:\s*/i,"").slice(0,160);
   continue;
  }
  const numbered=/^\d+\s*[.)-]\s+|^\d+\s+(?=(?:ponga|añada|afiada|anada|incorpore|agregue|deje|vierta|mezcle|una vez|trocee|programe|retire|precaliente|cocine|coloque|forme|fría))/i.test(line);
  if(zone==="ingredients"&&step.test(line)){zone="steps";numberedSteps=numbered;steps.push(line.replace(/^\d+\s*[.)-]?\s*/,""));}
  else if(zone==="ingredients")ingredients.push(line);
  else if(zone==="steps"){if(numbered)numberedSteps=true;if(numberedSteps&&!numbered&&steps.length)steps[steps.length-1]+=" "+line;else steps.push(line.replace(/^(?:\d+\s*[.)-]?\s+|paso\s*\d+\s*[:.-]?\s*)/i,""));}
  else if(zone==="notes")notes.push(line);
  else if(step.test(line)&&!/^\d+\s*(?:g|kg|ml|l|cucharad|taza)/i.test(line)){zone="steps";numberedSteps=numbered;steps.push(line.replace(/^\d+\s*[.)-]?\s+/,""));}
  else if(ingredient.test(line))ingredients.push(line);
  else notes.push(line);
 }
 const t=normalized(raw);
 const servings=t.match(/(?:para\s*)?(\d{1,2})\s*(?:personas?|raciones?|porciones?)\b/)||t.match(/(?:personas?|raciones?|porciones?)\s*[:=-]\s*(\d{1,2})/);
 const duration=t.match(/(?:tiempo total|duracion total|tiempo de preparacion|tiempo)\s*[:=-]?\s*(?:(\d+)\s*(?:horas?|h)\b\s*)?(?:(\d+)\s*(?:minutos?|min)\b)?/);
 let time="";if(duration&&(duration[1]||duration[2]))time=String(Number(duration[1]||0)*60+Number(duration[2]||0));
 const method=identifyMethod(raw,title,fallback);
 return {title,ingredients:ingredients.join("\n"),steps:steps.join("\n"),notes:notes.join("\n"),method:method.method,category:categoryFromTitle(title),time,servings:servings?.[1]||"",sourceUrl,sourceText:raw,methodConfidence:method.confidence,methodAlternatives:method.alternatives};
}
