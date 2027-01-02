// The kit and the renderer share the map's existing, coarse, offline
// gazetteer. Styling hints never change the selection or the work package.
// Don't guess a proprietor, a local address or the name of a landmark.
import {contains,cityNames,wrap} from './site.js'

const names={
  sv:['Fika','Verkstan','Bakgården','Friluft'],
  en:['Coffee','Tools','Outfitters','Outdoor Sports'],
  da:['Kaffe','Værktøj','Udstyr','Friluftsliv'],
  no:['Kaffe','Verktøy','Utstyr','Friluftsliv'],
  fi:['Kahvila','Työkalut','Varusteet','Urheilu'],
  de:['Kaffee','Werkzeug','Ausrüstung','Sport'],
  nl:['Koffie','Gereedschap','Uitrusting','Sport'],
  es:['Café','Ferretería','Equipamiento','Deportes'],
  fr:['Café','Outillage','Équipement','Sport'],
  it:['Caffè','Ferramenta','Attrezzatura','Sport'],
  pt:['Café','Ferragens','Equipamento','Desporto'],
  br:['Café','Ferramentas','Equipamento','Esportes'],
  pl:['Kawiarnia','Narzędzia','Wyposażenie','Sport'],
  tr:['Kahve','Hırdavat','Donanım','Spor'],
  ja:['喫茶店','工具','装備品','スポーツ'],
  ko:['커피','공구','장비','스포츠'],
  zh:['咖啡','五金','装备','运动'],
  ar:['قهوة','أدوات','معدات','رياضة'],
  uk:['Кава','Інструменти','Спорядження','Спорт'],
  ru:['Кофе','Инструменты','Снаряжение','Спорт'],
  el:['Καφές','Εργαλεία','Εξοπλισμός','Σπορ']
}
const languages={
  Sweden:'sv',Norway:'no',Denmark:'da',Finland:'fi',
  'United States of America':'en','United States':'en','United Kingdom':'en',Australia:'en','New Zealand':'en',Ireland:'en',
  Germany:'de',Austria:'de',Netherlands:'nl',Spain:'es',Mexico:'es',Argentina:'es',Chile:'es',Peru:'es',
  Colombia:'es',Uruguay:'es',France:'fr',Italy:'it',Portugal:'pt',Brazil:'br',Poland:'pl',Turkey:'tr',
  Japan:'ja','South Korea':'ko',China:'zh',Egypt:'ar','Saudi Arabia':'ar',Jordan:'ar',Ukraine:'uk',Russia:'ru',Greece:'el'
}
const signIndex={cafe:0,equipment:1,arms:2,sports:3}
export const shopTitle=(profile,kind)=>names[profile?.language]?.[signIndex[kind]]||''
export function shopGuide(profile,shops){
  return Object.fromEntries(Object.entries(shops).map(([kind,q])=>[kind,{...q,label:shopTitle(profile,kind)||'Pictogram'}]))
}

let atlas,cache=new WeakMap()
export function indexLocalities(regions,places){
  if(atlas?.places===places)return
  // Buckets only accelerate searches. The original gazetteer coordinates
  // decide which town, if any, is near the pin. Wrap at the date line.
  const towns=new Map(),add=(x,y)=>Math.floor(y)*360+Math.floor(wrap(x))
  for(const row of places){
    const key=add(row[1],row[2])
    if(!towns.has(key))towns.set(key,[])
    towns.get(key).push(row)
  }
  const borders=regions.map(([name,,,ring])=>{
    const x=ring.map(p=>p[0]),y=ring.map(p=>p[1])
    return {name,ring,w:Math.min(...x),e:Math.max(...x),s:Math.min(...y),n:Math.max(...y)}
  })
  atlas={places,towns,add,borders};cache=new WeakMap()
}

function nearby([x,y]){
  const {borders,towns,add}=atlas
  const land=borders.find(q=>x>=q.w&&x<=q.e&&y>=q.s&&y<=q.n&&contains(q.ring,[x,y]))?.name
  const k=Math.max(.01,Math.cos(y*Math.PI/180))
  const range=Math.ceil(.13/k)
  let nearest,d=14
  for(let i=-range;i<=range;i++)for(let j=-1;j<=1;j++){
    for(const row of towns.get(add(x+i,y+j))||[]){
      const r=111.32*Math.hypot(wrap(row[1]-x)*k,row[2]-y)
      if(r<d){d=r;nearest=row}
    }
  }
  // A very close named centre can be more reliable than a generalized
  // country edge (e.g. the Detroit River). Never label it an exact match.
  const town=nearest&&(land===nearest[4]||d<4.5||!land&&d<7)?nearest:null
  return {country:town?.[4]||land||'',near:town?.[0]||'',source:town?'nearby place':land?'regional outline':'unresolved'}
}

export function locality(site){
  if(cache.has(site))return cache.get(site)
  const pin=site.mark||site.geo?.[0]
  const place=cityNames[site.city]||site.regional?{country:'Sweden',near:cityNames[site.city]||'Malmö',source:'city registry'}:
    atlas&&pin?.every(Number.isFinite)?nearby(pin):{country:'',near:'',source:'unresolved'}
  const {country,near}=place
  const us=country==='United States of America'||country==='United States'
  const streets=us?'US':country==='Sweden'?'SE':country==='Canada'?'CA':country==='United Kingdom'?'GB':'neutral'
  // A language is cosmetic. Use a symbol in countries with ambiguous
  // scripts/languages, on unsurveyed coasts and if the atlas is missing.
  const language=languages[country]||(country==='Canada'&&near==='Windsor'?'en':'')
  const result={...place,language,streets}
  cache.set(site,result)
  return result
}
