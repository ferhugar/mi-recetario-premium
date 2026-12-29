// Publicly indexed official Cookidoo recipe links; no protected recipe content is copied.
const base="https://cookidoo.es/recipes/recipe/es-ES/";
const entries=[
 {title:"Albóndigas en salsa española",url:base+"r760441",tags:"albondigas carne ternera cerdo salsa"},
 {title:"Albóndigas en salsa de tomate",url:base+"r913788",tags:"albondigas carne ternera tomate"},
 {title:"Albóndigas con salsa de champiñones",url:base+"r38088",tags:"albondigas carne ternera cerdo champinones"},
 {title:"Salsa boloñesa",url:base+"r55661",tags:"pasta macarrones espaguetis bolonesa carne picada"},
 {title:"Pollo al chilindrón",url:base+"r55704",tags:"pollo carne pimientos tomate"},
 {title:"Pollo a la cerveza negra",url:base+"r57148",tags:"pollo carne cerveza guiso"},
 {title:"Alitas de pollo al ajillo",url:base+"r128901",tags:"pollo carne ajo alitas"},
 {title:"Pollo con salsa cremosa de verduras",url:base+"r55136",tags:"pollo pechugas carne verduras salsa"},
 {title:"Magras con tomate",url:"https://cookidoo.es/recipes/recipe/es/r33800",tags:"cerdo magro carne tomate"},
 {title:"Solomillo de cerdo en salsa de almendras",url:base+"r827269",tags:"cerdo solomillo carne salsa almendras"},
 {title:"Carrilleras en salsa con pimientos rojos",url:base+"r13842",tags:"cerdo carrilleras carne guiso pimientos"},
 {title:"Carrilleras de cerdo al vino tinto al vacío",url:base+"r501580",tags:"cerdo carrilleras carne vino"},
 {title:"Ternera estofada con ñoquis",url:base+"r699195",tags:"ternera carne estofado guiso patatas pasta"},
 {title:"Arroz con carrilleras",url:base+"r638380",tags:"arroz cerdo carrilleras carne"},
];
export const cookidooMeatCollection="https://cookidoo.es/foundation/es-ES/pages/meat-and-poultry";
const norm=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9 ]/g," ").trim();
export function searchCookidooReferences(query:string){const q=norm(query);const stop=new Set(["quiero","hacer","comer","cocinar","receta","recetas","de","con","al","a","la","el","en","y","para","hoy","mucha","muchas","mucho","muchos"]);const terms=q.split(/\s+/).filter(w=>w&&!stop.has(w)).map(w=>w==="carnes"?"carne":w);if(!terms.length)return entries;return entries.filter(r=>terms.every(t=>norm(r.title+" "+r.tags).includes(t)))}
