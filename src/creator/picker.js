// Pin suggestions are UI only. All accepted footprints still come from
// siteFor with the current registry, including every original join and ID.
import {atCity,contains,delta,intersectsPlace,mDist,permittedSize,precision,selectionKey,siteFor,wrap} from './site.js'
export function pinRing([x,y],size){
  const h=size/2,dx=h/(111320*Math.cos(y*Math.PI/180)),dy=h/111320
  return [[-dx,dy],[dx,dy],[dx,-dy],[-dx,-dy]].map(([u,v])=>[precision(wrap(x+u)),precision(y+v)])
}
// Build one index per catalogue snapshot, shared by search, camera and picker.
// The marks are hints. Only siteFor can supply an actual package boundary.
export function availableMarks(atlas,marks,places,geographic=false){
  const taken=new Set(places.filter(p=>p.kind==='interior').map(p=>selectionKey(p.selection||p)))
  const outdoors=places.filter(p=>p.kind!=='interior'&&p.ring?.length)
  const open=mark=>{
    if(mark.selection.kind==='interior')return !taken.has(selectionKey(mark.selection))
    if(!outdoors.length)return true
    if(geographic&&mark.selection.kind==='extension')
      return !outdoors.some(p=>contains(p.ring.map(v=>delta(mark.ll,v)),[0,0]))
    const site=siteFor(atlas,mark.selection)
    return !outdoors.some(p=>intersectsPlace(site,p))
  }
  return Object.fromEntries(Object.entries(marks).map(([k,rows])=>[k,rows.filter(open)]))
}
function exteriorAt(atlas,places,pin,size){
  try{
    const site=siteFor(atlas,{kind:'area',lon:pin[0],lat:pin[1],size})
    const built=places.find(q=>intersectsPlace(site,q))
    return built?{built}:{site}
  }catch{
    return {}
  }
}
export function pinChoices(atlas,marks,places,pin,size,mode){
  if(mode==='area'){
    const option=exteriorAt(atlas,places,pin,size)
    if(option.site||option.built)return option
    return pinChoices(atlas,marks,places,pin,size,'infill')
  }
  const items=[]
  let nearby
  const fits=point=>delta(pin,point).every(v=>Math.abs(v)<=size/2+.001)
  for(const mark of marks[mode]){
    const d=mDist(mark.ll,pin)
    if(mode==='interior'&&d>Math.max(size,36)||mode==='infill'&&d>250)continue
    const site=siteFor(atlas,mark.selection)
    const eligible=fits(mark.ll)||mode==='extension'&&(site.source.some(j=>fits(j.lonLat))||
      (d<62&&contains(site.ring.map(q=>delta(pin,q)),[0,0])))
    if(places.some(q=>intersectsPlace(site,q)))continue
    if(eligible)items.push({site,d,mark})
    else if(!nearby||nearby.d>d)nearby={site,d,mark,outside:true}
  }
  items.sort((a,b)=>a.d-b.d)
  return {items,nearby}
}

// Keep the anchor and requested square independent from every alternative.
// Even if the nearest option is only a metre away it must be previewed first.
export function opportunities(atlas,marks,places,pin,size){
  const city=atCity(atlas,pin)
  const area=exteriorAt(atlas,places,pin,size)
  const result={city,area:area.site,built:area.built,options:{},smaller:null}
  const {options}=result
  if(!area.site&&!city)for(const n of [...permittedSize].reverse()){
    if(n>=size)continue
    const smaller=exteriorAt(atlas,places,pin,n).site
    if(smaller){result.smaller=smaller;break}
  }
  for(const kind of ['extension','interior','infill']){
    const {items,nearby}=pinChoices(atlas,marks,places,pin,size,kind)
    if(items.length)options[kind]=items
    else if(!area.site&&nearby&&nearby.d<={extension:1500,interior:32,infill:250}[kind])options[kind]=[nearby]
  }
  return result
}

// An arrival point can be some distance from the entrance that the player
// selected. Keep both coordinates. Never spawn the player on the map pin.
export function visitAt(landings,city,pin,doors){
  if(!city)return
  const here=doors?.[0]
  const matches=landings.filter(s=>s.cityKey===city)
  const named=here?.d<=32&&matches.find(s=>s.label===here.site.label&&mDist(s.ll,pin)<200)
  const closest=named||matches.sort((a,b)=>mDist(a.ll,pin)-mDist(b.ll,pin))[0]
  if(closest)return {...closest,d:mDist(closest.ll,pin),matched:!!named||mDist(closest.ll,pin)<27}
}
export function buildingOf(site,context){
  if(!site?.entry||!context?.[site.city])return
  const [,id]=site.key.match(/^mma\.(\d+)\./)||[]
  if(!id)return
  return context[site.city].solids.find(row=>row[0]==='house'&&String(row[4])===id)?.[3]?.[0]
}
