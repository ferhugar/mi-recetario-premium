// Quantities are display-only: the original recipe is never overwritten.
const unicode:Record<string,string>={"½":"1/2","⅓":"1/3","⅔":"2/3","¼":"1/4","¾":"3/4","⅛":"1/8","⅜":"3/8","⅝":"5/8","⅞":"7/8"};
const numberPattern="(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?|[½⅓⅔¼¾⅛⅜⅝⅞])";
const quantityPattern=new RegExp("^(\\s*(?:[-•*]\\s*)?)("+numberPattern+")(?:\\s*([–—-]|a)\\s*("+numberPattern+"))?(?=\\s|[a-zA-ZáéíóúÁÉÍÓÚµº]|$)","i");
function parseQuantity(s:string){s=unicode[s]||s;const mixed=s.match(/^(\d+)\s+(\d+)\/(\d+)$/);if(mixed)return Number(mixed[1])+Number(mixed[2])/Number(mixed[3]);const frac=s.match(/^(\d+)\/(\d+)$/);if(frac)return Number(frac[1])/Number(frac[2]);return Number(s.replace(",","."));}
function displayQuantity(n:number){return Number(n.toFixed(2)).toLocaleString("es-ES",{maximumFractionDigits:2,useGrouping:false});}
export function scaleIngredient(line:string,factor:number):string{
 if(!Number.isFinite(factor)||factor<=0||factor===1)return line;
 const match=line.match(quantityPattern);if(!match)return line;
 const [,prefix,first,separator,last]=match;const a=parseQuantity(first),b=last?parseQuantity(last):null;
 if(!Number.isFinite(a)||(b!==null&&!Number.isFinite(b)))return line;
 const tail=line.slice(match[0].length);if(/^\s*\d|^\s*[x×]/.test(tail))return line;
 return prefix+displayQuantity(a*factor)+(b!==null?(separator.toLowerCase()==="a"?" a ":"–")+displayQuantity(b*factor):"")+tail;
}
export function scaleIngredients(text:string,base:number,target:number){return !Number.isFinite(base)||base<=0?text:text.split("\n").map(line=>scaleIngredient(line,target/base)).join("\n");}
function normalized(text:string){return text.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-zñ ]/g," ").split(/\s+/).filter(Boolean).map(w=>w.length>4&&/(?:ones|anes|ines|unes|ores|ales|eles|iles|ules|aces|eces|ices)$/.test(w)?w.slice(0,-2):w.length>3&&w.endsWith("s")?w.slice(0,-1):w).join(" ");}
export function pantryMatches(ingredient:string,products:string[]){const item=" "+normalized(ingredient)+" ";return products.some(p=>{const key=normalized(p);return key.length>=2&&item.includes(" "+key+" ")});}
export function pantryScore(text:string,products:string[]){const ingredients=text.split("\n").map(x=>x.trim()).filter(Boolean);const matched=ingredients.filter(x=>pantryMatches(x,products));return {matched:matched.length,total:ingredients.length,missing:ingredients.filter(x=>!pantryMatches(x,products))};}
