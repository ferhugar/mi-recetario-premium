import {pantryMatches} from "./kitchen";
type Product={title:string;quantity?:string};
type Method="Thermomix"|"Olla de cocción lenta"|"Vitrocerámica"|"Horno"|"Air fryer";
export type Proposal={id:string;title:string;method:Method;category:string;time:string;servings:string;difficulty:string;ingredients:string;steps:string;notes:string;matches:number};
const norm=(s:string)=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim();
const methodOrder:Method[]=["Vitrocerámica","Thermomix","Horno","Air fryer","Olla de cocción lenta"];
export const generatorMethods=["Cualquiera",...methodOrder];
export function generatePantryRecipes(products:Product[],selection:string,people:number):Proposal[]{
 const pantry=products.filter(p=>p&&typeof p.title==="string"&&p.title.trim()).map(p=>({...p,title:p.title.trim().slice(0,120),key:norm(p.title)}));
 const find=(pattern:RegExp)=>pantry.find(x=>pattern.test(x.key));
 const chicken=find(/\b(pollo|pechuga de pollo|muslos de pollo|contramuslos de pollo|pavo)\b/);
 const meat=find(/\b(cerdo|ternera|vacuno|magro|lomo de cerdo|carne picada)\b/);
 const potato=find(/\b(patata[s]?|papa[s]?)\b/);
 const rice=find(/\barroz\b/),pasta=find(/\b(pasta|macarrones|espaguetis|tallarines|fusilli|penne)\b/),eggs=find(/\bhuevo[s]?\b/);
 const legumes=find(/\b(garbanzos|alubias|lentejas|judias blancas)\b.*\b(cocid[oa]s?|bote|conserva)\b|\b(bote|conserva)\b.*\b(garbanzos|alubias|lentejas|judias blancas)\b/);
 const fish=find(/\b(merluza|salmon|bacalao fresco|dorada|lubina|pescado|filete de pescado)\b/);
 const tomato=find(/\b(tomate[s]?|passata)\b/),onion=find(/\b(cebolla[s]?|puerro[s]?)\b/);
 const veg=pantry.filter(p=>/\b(zanahoria[s]?|calabacin(?:es)?|berenjena[s]?|pimiento[s]?|brocoli|coliflor|calabaza|judias verdes|champi(?:non|nones)|espinaca[s]?)\b/.test(p.key)).slice(0,3);
 const cheese=find(/\bqueso\b/),mushrooms=find(/\b(champinon(?:es)?|setas)\b/),tuna=find(/\b(atun)\b.*\b(lata|conserva|en aceite|al natural)\b|\b(lata|conserva)\b.*\batun\b/);
 const fruit=find(/\b(manzana[s]?|platano[s]?|pera[s]?|fresa[s]?|melocoton(?:es)?)\b/),dairy=find(/\b(leche|yogur(?:es)?)\b/);
 const oil=find(/\baceite\b/),salt=find(/\bsal\b/),pepper=find(/\bpimienta\b/);
 const count=Math.max(1,Math.min(12,Math.round(Number(people)||2))),factor=count/2,qty=(n:number)=>String(Math.round(n*factor*10)/10).replace(".",",");
 const proposals:Proposal[]=[];
 function add(id:string,title:string,method:Method,category:string,time:number,items:Array<{p:typeof pantry[number]|undefined;n:number;unit:string}>,steps:string[],water?:number,extras:string[]=[]){
  if(selection!=="Cualquiera"&&method!==selection)return;
  const used=new Set<string>(),lines:string[]=[];
  for(const item of items){if(!item.p||used.has(item.p.key))continue;used.add(item.p.key);lines.push(qty(item.n)+(item.unit?" "+item.unit+" de ":" ")+item.p.title);}
  if(!used.size)return;
  if(water)lines.push((id==="rice-thermo"?"1000":qty(water))+" ml de agua");
  if(oil&&category!=="Postres"){lines.push(qty(15)+" ml de "+oil.title);used.add(oil.key);}
  if(salt&&category!=="Postres"){lines.push(salt.title+" al gusto");used.add(salt.key);}
  if(pepper&&category!=="Postres"){lines.push(pepper.title+" al gusto");used.add(pepper.key);}
  lines.push(...extras);
  const notes=["Propuesta generada con los productos de tu despensa. Cantidades orientativas: comprueba las existencias antes de empezar.","El aceite y los condimentos son opcionales si no constan en la lista. Revisa los tiempos y las instrucciones de tu modelo de aparato.",...((method==="Thermomix")?["No superes el nivel máximo del vaso; cocina en tandas si fuera necesario."]:[])].join(" ");
  proposals.push({id,title,method,category,time:String(time),servings:String(count),difficulty:"Fácil",ingredients:lines.join("\n"),steps:steps.join("\n"),notes,matches:used.size});
 }
 const item=(p:typeof pantry[number]|undefined,n:number,unit="g")=>({p,n,unit});
 const many=(list:typeof pantry,n:number)=>list.map(p=>item(p,n));
 const vegetables=[...veg,...(onion?[onion]:[])].slice(0,3);
 const vegName=vegetables.map(v=>v.title).join(", ");
 if(chicken){
  const sides=[...(potato?[item(potato,300)]:[]),...many(vegetables,120)];const sideText=sides.length?"Acompaña con las verduras o patatas indicadas.":"Sirve con los acompañamientos que tengas disponibles.";
  const safe="Comprueba con un termómetro que el centro del pollo o pavo alcanza 74 °C antes de servir.";
  add("poultry-pan","Pollo o pavo dorado"+(sides.length?" con guarnición":""),"Vitrocerámica","Carnes",35,[item(chicken,350),...sides],["Corta la carne en trozos regulares; mantén separados los utensilios usados con carne cruda.","Si hay patatas, córtalas pequeñas y cuécelas en agua hasta que estén tiernas. Saltea las demás verduras si las hay.","Calienta una sartén con un poco de aceite si está disponible. Dora la carne por ambos lados y termina de cocinar a fuego medio, tapada si es necesario.",safe,sideText]);
  add("poultry-oven","Pollo al horno"+(sides.length?" con guarnición":""),"Horno","Carnes",50,[item(chicken,350),...sides],["Precalienta el horno a 190 °C. Corta las patatas y verduras en trozos pequeños.","Dispón la carne y, si las hay, las verduras en una fuente. Añade los condimentos que tengas.","Hornea hasta que la guarnición esté tierna y la carne cocinada; revisa desde los 25 minutos según el corte.",safe]);
  add("poultry-air","Pollo dorado en air fryer","Air fryer","Carnes",30,[item(chicken,350),...sides],["Corta el pollo en piezas uniformes. Si hay patatas o verduras, córtalas aparte.","Cocina en tandas sin llenar la cesta: patatas a 190 °C hasta que estén tiernas y doradas; verduras a 180 °C hasta que estén hechas.","Cocina el pollo a 180 °C, girándolo a mitad de cocción. Comprueba desde los 12 minutos y prolonga si hace falta.",safe]);
  add("poultry-slow","Guiso suave de pollo"+(sides.length?" con verduras":""),"Olla de cocción lenta","Carnes",260,[item(chicken,350),...sides],["Descongela completamente la carne si estuviera congelada y corta los ingredientes.","Coloca la carne, las verduras si hay y agua en la olla, respetando los límites de llenado del fabricante.","Cocina tapado en alta unas 3–4 horas, sin abrir repetidamente; el tiempo depende del corte y la olla.",safe,"Rectifica el punto de sal y sirve."],180);
 }
 if(meat){
  const list=[item(meat,350),...(potato?[item(potato,250)]:[]),...many(vegetables,110),...(tomato?[item(tomato,180)]:[])];
  add("meat-pan","Guiso de "+meat.title,"Vitrocerámica","Carnes",60,list,["Corta la carne en dados si no viene troceada. Lava y trocea los acompañamientos.","Dora la carne en una cazuela. Añade el tomate o las verduras si los tienes y un poco de agua.","Cuece tapado a fuego suave hasta que la carne esté tierna y alcance al menos 71 °C en el centro; añade agua si se seca."],150);
  add("meat-slow","Estofado de "+meat.title,"Olla de cocción lenta","Carnes",300,list,["Descongela completamente la carne si estuviera congelada. Trocea las verduras disponibles.","Coloca la carne, verduras y agua en la olla respetando los límites de llenado del fabricante.","Cocina tapado en alta unas 4–5 horas. Verifica que la carne esté tierna y alcance al menos 71 °C en el centro."],150);
 }
 if(potato||vegetables.length){
  const list=[...(potato?[item(potato,350)]:[]),...many(vegetables,180)];
  const label=potato?"patatas"+(vegetables.length?" y verduras":""):vegName;
  add("veg-thermo","Crema de "+label,"Thermomix","Sopas y cremas",30,list,["Lava, pela cuando corresponda y corta los ingredientes en trozos pequeños.","Pon las verduras y el agua en el vaso, sin superar el nivel máximo. Cocina 20–25 min / 100 °C / vel 1, hasta que estén tiernas.","Deja bajar algo la temperatura. Tritura según las instrucciones de seguridad de tu modelo, subiendo la velocidad gradualmente. Ajusta la textura con agua."],400);
  add("veg-pan","Salteado de "+label,"Vitrocerámica","Verduras",30,list,["Lava y corta los ingredientes. Si hay patatas, cuécelas primero en agua hasta que estén tiernas.","Calienta una sartén con aceite si tienes; añade primero los ingredientes más firmes y después los más tiernos.","Cocina a fuego medio, removiendo y añadiendo un poco de agua si hace falta, hasta que estén tiernos."]);
  add("veg-oven","Bandeja de "+label+" al horno","Horno","Verduras",40,list,["Precalienta el horno a 200 °C. Lava y corta los ingredientes en tamaños similares.","Distribuye en una bandeja, aliña si tienes aceite y condimentos.","Hornea de 25 a 40 minutos según tamaño y tipo de verdura, removiendo a mitad de cocción; retira cuando estén tiernas."]);
  add("veg-air","Verduras o patatas doradas","Air fryer","Verduras",30,list,["Lava y seca los ingredientes; corta las patatas en dados pequeños y las verduras en piezas regulares.","Cocina a 185 °C en una sola capa o por tandas. Empieza por los ingredientes más firmes.","Agita la cesta a mitad de cocción. Comprueba a partir de 12 minutos y continúa hasta que estén tiernos."]);
  add("veg-slow","Guiso de "+label,"Olla de cocción lenta","Verduras",250,list,["Lava y corta los ingredientes. Coloca los más firmes en el fondo.","Añade agua, respetando el llenado recomendado por tu olla, y cocina tapado en alta unas 3–4 horas.","Comprueba que todas las verduras y patatas estén tiernas; ajusta la textura y sirve."],250);
 }
 if(rice&&(!/\b(arroz cocido|arroz preparado)\b/.test(rice.key))){
  const list=[item(rice,160),...many(vegetables,100)];
  add("rice-pan","Arroz sencillo"+(vegetables.length?" con verduras":""),"Vitrocerámica","Arroces y pasta",30,list,["Lava y corta las verduras si las hay. Saltea a fuego medio.","Añade el arroz y el agua según la variedad; usa como referencia la proporción del envase.","Cuece tapado según las indicaciones del arroz, hasta que esté tierno y haya absorbido el agua. Deja reposar unos minutos."],330);
  add("rice-thermo","Arroz al vapor"+(vegetables.length?" con verduras":""),"Thermomix","Arroces y pasta",30,list,["Coloca el agua en el vaso y el arroz en el cestillo. Añade las verduras en el recipiente de vapor si el modelo y espacio lo permiten.","Cocina aproximadamente 18–25 min / temperatura Varoma / vel 2 según la variedad y las instrucciones de tu modelo.","Comprueba que el arroz y las verduras estén tiernos. Retira el cestillo con la espátula y sirve."],1000);
 }
 if(pasta){
  const list=[item(pasta,180),...(tomato?[item(tomato,200)]:[]),...many(vegetables,100)];
  add("pasta-pan","Pasta"+(tomato?" con tomate":vegetables.length?" con verduras":" sencilla"),"Vitrocerámica","Arroces y pasta",25,list,["Cuece la pasta en abundante agua según el tiempo del envase.","Si dispones de tomate o verduras, pícalos y cocina en una sartén hasta que estén tiernos. Si no, omite este paso.","Escurre la pasta, mezcla con la salsa o verduras disponibles y sirve."]);
 }
 if(pasta&&tomato){
  add("pasta-tomato","Pasta con salsa de tomate casera","Vitrocerámica","Arroces y pasta",25,[item(pasta,180),item(tomato,250),item(onion,80)],["Cuece la pasta según el envase.","Pica la cebolla si tienes y póchala. Añade el tomate troceado o triturado y cocina unos 15 minutos, removiendo.","Escurre la pasta y mézclala con la salsa. Rectifica el condimento."]);
  add("pasta-thermo","Pasta con salsa de tomate en Thermomix","Thermomix","Arroces y pasta",30,[item(pasta,180),item(tomato,250),item(onion,80)],["Prepara la salsa: pica la cebolla si la tienes, 5 s / vel 5; baja los restos. Añade aceite si tienes y sofríe 5 min / 120 °C (o temperatura indicada por el modelo) / vel 1.","Añade el tomate y cocina 15 min / 100 °C / vel 1. Reserva la salsa.","Cuece la pasta según el envase y las indicaciones del modelo si usas el vaso; no excedas el nivel máximo. Escurre y mezcla con la salsa."]);
 }
 if(pasta&&tuna&&tomato)add("pasta-tuna","Pasta con atún y tomate","Vitrocerámica","Arroces y pasta",25,[item(pasta,180),item(tuna,140),item(tomato,200),item(onion,80)],["Cuece la pasta según el envase.","Cocina el tomate con cebolla si la tienes hasta formar una salsa. Escurre el atún en conserva e incorpóralo al final.","Mezcla con la pasta escurrida y sirve."]);
 if(pasta&&mushrooms)add("pasta-mushrooms","Pasta salteada con champiñones","Vitrocerámica","Arroces y pasta",25,[item(pasta,180),item(mushrooms,200),item(onion,80),item(cheese,40)],["Cuece la pasta según el envase.","Limpia y corta los champiñones. Saltéalos con cebolla si tienes hasta que pierdan el agua y estén tiernos.","Añade la pasta escurrida y mezcla; termina con queso si está disponible."]);
 if(pasta&&cheese&&tomato)add("pasta-bake","Pasta gratinada con tomate y queso","Horno","Arroces y pasta",35,[item(pasta,180),item(cheese,100),item(tomato,250)],["Precalienta el horno a 200 °C. Cuece la pasta según el envase, dejándola al dente.","Prepara una salsa cocinando el tomate, y mezcla con la pasta en una fuente para horno.","Cubre con queso y gratina hasta que esté dorado y bien caliente (alrededor de 10–15 minutos, según horno)."]);
 if(eggs){
  const list=[item(eggs,4,""),...(potato?[item(potato,250)]:[]),...many(vegetables,90)];
  add("egg-pan","Tortilla"+(potato?" de patata":vegetables.length?" de verduras":" sencilla"),"Vitrocerámica","Entrantes",30,list,["Cocina las patatas o verduras si las hay hasta que estén tiernas.","Bate los huevos, mézclalos con la guarnición y vierte en una sartén.","Cuaja a fuego medio-bajo por ambos lados. Comprueba que el centro alcance 71 °C y esté cuajado."]);
  add("egg-oven","Tortilla al horno","Horno","Entrantes",35,list,["Precalienta el horno a 180 °C. Cocina previamente las patatas o verduras hasta que estén tiernas.","Bate los huevos y añade las verduras si tienes. Vierte en un molde adecuado.","Hornea hasta que esté cuajada; comprueba el centro con un termómetro (71 °C)."]);
 }
 if(legumes){
  const list=[item(legumes,350),...(tomato?[item(tomato,150)]:[]),...many(vegetables,100)];
  add("legume-pan","Salteado de legumbres cocidas","Vitrocerámica","Legumbres",20,list,["Escurre y enjuaga las legumbres ya cocidas. Trocea las verduras disponibles.","Saltea las verduras hasta que estén tiernas. Incorpora las legumbres y un poco de agua si hace falta.","Remueve y sirve cuando estén calientes."]);
  add("legume-slow","Estofado de legumbres cocidas","Olla de cocción lenta","Legumbres",190,list,["Utiliza exclusivamente legumbres ya cocidas, no secas ni crudas. Trocea los ingredientes.","Coloca todo en la olla y añade agua según el nivel de llenado recomendado.","Cocina en alta unas 2–3 horas, hasta que las verduras estén tiernas y el guiso caliente."],300);
  add("legume-thermo","Crema de legumbres cocidas","Thermomix","Legumbres",25,list,["Escurre las legumbres ya cocidas y prepara las verduras.","Introduce los ingredientes y el agua sin sobrepasar el máximo. Cocina 20 min / 100 °C / vel 1.","Comprueba que las verduras estén tiernas, deja bajar algo la temperatura y tritura progresivamente según el manual."],300);
 }
 if(fish){
  const list=[item(fish,350),...(potato?[item(potato,250)]:[]),...many(vegetables,100)];
  add("fish-oven","Pescado al horno","Horno","Pescados",35,list,["Precalienta el horno a 190 °C. Si hay patatas o verduras, córtalas finas y cocina primero hasta que casi estén tiernas.","Coloca el pescado en la bandeja y aliña con lo disponible.","Hornea hasta que el pescado alcance 63 °C en el centro; revisa desde los 10–15 minutos según grosor."]);
  add("fish-air","Pescado en air fryer","Air fryer","Pescados",25,list,["Cocina primero las patatas o verduras en tandas, si las hay.","Coloca los filetes de pescado en la cesta sin amontonarlos. Cocina a 180 °C.","Comprueba a partir de 8 minutos y prolonga hasta que el centro alcance 63 °C."]);
  add("fish-pan","Pescado a la sartén","Vitrocerámica","Pescados",25,list,["Cocina las patatas o verduras por separado, si las hay.","Pon el pescado en una sartén caliente y cocínalo por ambos lados a fuego medio.","Comprueba que el centro alcanza 63 °C y sirve con la guarnición."]);
 }
 if(fruit&&dairy){
  add("fruit-thermo","Batido de "+fruit.title,"Thermomix","Postres",5,[item(fruit,250),item(dairy,250,"g")],["Lava y pela la fruta cuando corresponda. Córtala en trozos.","Añade la fruta y el lácteo al vaso. Tritura 30–45 s, aumentando gradualmente la velocidad, hasta obtener una textura homogénea.","Sirve frío."]);
 }
 return proposals.sort((a,b)=>b.matches-a.matches||a.time.localeCompare(b.time,undefined,{numeric:true}));
}
export function missingIngredients(text:string,products:Product[]){
 const stored=products.map(p=>p.title).filter(Boolean);
 return text.split("\n").map(x=>x.trim()).filter(x=>x&&!/^\d+(?:[.,]\d+)?\s*ml de agua$/i.test(x)).filter(x=>!pantryMatches(x,stored));
}
export function generateShoppingIdeas(products:Product[],selection:string,people:number):Proposal[]{
 const bundles=[["pollo","patatas","cebolla"],["pasta","tomate"],["pasta","tomate","atún en lata"],["pasta","champiñones","queso"],["pasta","queso","tomate"],["huevos","patatas"],["merluza","pimiento"],["garbanzos cocidos","zanahoria"],["arroz","pimiento"],["calabacín","patatas"],["magro de cerdo","tomate"],["manzana","yogur"]];
 const found=new Map<string,Proposal>();
 for(const bundle of bundles){
  const base=[...products];for(const title of bundle){if(!base.some(p=>norm(p.title)===norm(title)))base.push({title})}
  for(const proposal of generatePantryRecipes(base,selection,people)){
   const missing=missingIngredients(proposal.ingredients,products);if(!missing.length)continue;
   const previous=found.get(proposal.id);
   if(!previous||missing.length<missingIngredients(previous.ingredients,products).length){found.set(proposal.id,proposal)}
  }
 }
 return [...found.values()].sort((a,b)=>missingIngredients(a.ingredients,products).length-missingIngredients(b.ingredients,products).length);
}
