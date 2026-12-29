// Quantities are display-only: the original recipe is never overwritten.
const unicode:Record<string,string>={"½":"1/2","⅓":"1/3","⅔":"2/3","¼":"1/4","¾":"3/4","⅛":"1/8","⅜":"3/8","⅝":"5/8","⅞":"7/8"};
const numberPattern="(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+\\s*[½⅓⅔¼¾⅛⅜⅝⅞]|\\d{1,3}(?:[. \\u00a0\\u202f]\\d{3})+(?:,\\d+)?|\\d+(?:[.,]\\d+)?|[½⅓⅔¼¾⅛⅜⅝⅞])";
const quantityPattern=new RegExp("^(\\s*(?:[-•*]\\s*)?)("+numberPattern+")(?:\\s*([–—-]|a|o)\\s*("+numberPattern+"))?(?=\\s|[a-zA-ZáéíóúÁÉÍÓÚµº]|$)","i");
function parseQuantity(s:string,tail=""){
 const glyph=s.match(/^(\d*)\s*([½⅓⅔¼¾⅛⅜⅝⅞])$/);if(glyph){const [a,b]=unicode[glyph[2]].split("/").map(Number);return Number(glyph[1]||0)+a/b}
 const mixed=s.match(/^(\d+)\s+(\d+)\/(\d+)$/);if(mixed)return Number(mixed[1])+Number(mixed[2])/Number(mixed[3]);
 const frac=s.match(/^(\d+)\/(\d+)$/);if(frac)return Number(frac[1])/Number(frac[2]);
 s=s.replace(/[\u00a0\u202f ]/g,"");
 if(s.includes(",")&&s.includes("."))return s.lastIndexOf(",")>s.lastIndexOf(".")?Number(s.replace(/\./g,"").replace(",",".")):Number(s.replace(/,/g,""));
 if(/^[1-9]\d{0,2}(?:\.\d{3})+$/.test(s)&&(!/^\s*(?:kg|kilos?|l|litros?)\b/i.test(tail)||s.split(".").length>2))return Number(s.replace(/\./g,""));
 return Number(s.replace(",","."));
}
function displayQuantity(n:number){return Number(n.toFixed(2)).toLocaleString("es-ES",{maximumFractionDigits:2,useGrouping:false});}
export function scaleIngredient(line:string,factor:number):string{
 if(!Number.isFinite(factor)||factor<=0||factor===1)return line;
 const match=line.match(quantityPattern);if(!match)return line;
 const [,prefix,first,separator,last]=match;const tail=line.slice(match[0].length);const a=parseQuantity(first,tail),b=last?parseQuantity(last,tail):null;
 if(!Number.isFinite(a)||(b!==null&&!Number.isFinite(b)))return line;
 if(/^\s*\d|^\s*[x×]/.test(tail))return line;
 return prefix+displayQuantity(a*factor)+(b!==null?(separator.toLowerCase()==="a"?" a ":separator.toLowerCase()==="o"?" o ":"–")+displayQuantity(b*factor):"")+tail;
}
export function scaleIngredients(text:string,base:number,target:number){return !Number.isFinite(base)||base<=0?text:text.split("\n").map(line=>scaleIngredient(line,target/base)).join("\n");}
function normalized(text:string){return text.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-zñ ]/g," ").split(/\s+/).filter(Boolean).map(w=>w.length>4&&/(?:ones|anes|ines|unes|ores|ales|eles|iles|ules|aces|eces|ices)$/.test(w)?w.slice(0,-2):w.length>3&&w.endsWith("s")?w.slice(0,-1):w).join(" ");}
export function pantryMatches(ingredient:string,products:string[]){const item=" "+normalized(ingredient)+" ";return products.some(p=>{const key=normalized(p);return key.length>=2&&item.includes(" "+key+" ")});}
export function pantryScore(text:string,products:string[]){const ingredients=text.split("\n").map(x=>x.trim()).filter(Boolean);const matched=ingredients.filter(x=>pantryMatches(x,products));return {matched:matched.length,total:ingredients.length,missing:ingredients.filter(x=>!pantryMatches(x,products))};}
export type ShopQuantity={key:string;amount:number;unit:string;name:string};
export function parseShopQuantity(line:string):ShopQuantity|null{
 const m=line.trim().match(quantityPattern);if(!m||m[3])return null;const amount=parseQuantity(m[2],line.trim().slice(m[0].length));if(!Number.isFinite(amount)||amount<=0)return null;
 let tail=line.trim().slice(m[0].length).trim(),unit="",factor=1;
 const units:Array<[RegExp,string,number]>=[[/^(?:kg|kilos?|kilogramos?)(?=\s|$)/i,"g",1000],[/^(?:g|gr|gramos?)(?=\s|$)/i,"g",1],[/^(?:ml|mililitros?)(?=\s|$)/i,"ml",1],[/^(?:l|litros?)(?=\s|$)/i,"ml",1000],[/^cucharaditas?(?=\s|$)/i,"cucharadita",1],[/^cucharadas?(?=\s|$)/i,"cucharada",1],[/^tazas?(?=\s|$)/i,"taza",1],[/^unidades?(?=\s|$)/i,"",1]];
 for(const [re,u,f] of units){const match=tail.match(re);if(match){unit=u;factor=f;tail=tail.slice(match[0].length).trim();break;}}
 tail=tail.replace(/^de\s+/i,"").trim();if(!tail||/^\d|^[x×]/.test(tail))return null;
 const key=normalized(tail);if(!key)return null;return {key:unit+":"+key,amount:amount*factor,unit,name:tail};
}
export function shopQuantityText(q:ShopQuantity){let amount=q.amount,unit=q.unit;if(unit==="g"&&amount>=1000){amount/=1000;unit="kg"}else if(unit==="ml"&&amount>=1000){amount/=1000;unit="l"}return displayQuantity(amount)+(unit?" "+unit+" de ":" ")+q.name;}
export function shoppingCategory(text:string){const s=normalized(text);
 if(/\b(pollo|cerdo|ternera|carne|jamon|chorizo|pavo|merluza|salmon|atun|bacalao|gamba|pescado|huevo)\b/.test(s))return "Carnes, pescados y huevos";
 if(/\b(leche|queso|yogur|nata|mantequilla)\b/.test(s))return "Lácteos";
 if(/\b(tomate|cebolla|ajo|pimiento|patata|zanahoria|calabacin|lechuga|manzana|platano|limon|naranja|verdura|fruta|pepino|berenjena|espinaca|champiñon)\b/.test(s))return "Frutas y verduras";
 if(/\b(arroz|pasta|harina|pan|lenteja|garbanzo|alubia|aceite|azucar|sal|pimienta|especia|conserva|vinagre|fideo)\b/.test(s))return "Despensa";
 if(/\b(vino|agua|zumo|cerveza|bebida)\b/.test(s))return "Bebidas";
 return "Otros";
}
