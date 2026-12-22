// Pin suggestions are UI only. All accepted footprints still come from
// siteFor with the current registry, including every original join and ID.
import {cityNames,contains,delta,intersectsPlace,mDist,precision,siteFor,wrap} from './site.js'
export function pinRing([x,y],size){
  const h=size/2,dx=h/(111320*Math.cos(y*Math.PI/180)),dy=h/111320
  return [[-dx,dy],[dx,dy],[dx,-dy],[-dx,-dy]].map(([u,v])=>[precision(wrap(x+u)),precision(y+v)])
}
export function pinChoices(atlas,marks,places,pin,size,mode){
  if(mode==='area'){
    try{
      const site=siteFor(atlas,{kind:'area',lon:pin[0],lat:pin[1],size})
      const built=places.find(q=>intersectsPlace(site,q))
      if(built)return {message:'This footprint overlaps '+built.name+'. Move the pin clear of it.'}
      return {site}
    }catch(err){
      // Inside the existing city, only offer a genuinely clear, pre-surveyed pad.
      const options=pinChoices(atlas,marks,places,pin,size,'infill')
      return options.items.length?options:{message:'This footprint overlaps a playable area. Move outside its outline or pin an empty site inside it.'}
    }
  }
  const items=[]
  let closest=Infinity,blocked=false
  for(const mark of marks[mode]){
    const d=mDist(mark.ll,pin)
    if(mode!=='extension'&&d>Math.min(size/2,18))continue
    const site=siteFor(atlas,mark.selection)
    const fits=point=>delta(pin,point).every(v=>Math.abs(v)<=size/2)
    const eligible=mode!=='extension'||fits(mark.ll)||site.source.some(j=>fits(j.lonLat))||
      (d<62&&contains(site.ring.map(q=>delta(pin,q)),[0,0]))
    if(places.some(q=>intersectsPlace(site,q))){
      if(eligible)blocked=true
      continue
    }
    closest=Math.min(d,closest)
    if(eligible)items.push({site,d,mark})
  }
  items.sort((a,b)=>a.d-b.d)
  let message=''
  if(!items.length){
    if(mode==='extension'){
      const dist=closest>10000?'over 10 km':closest<1000?Math.round(closest)+' m':(closest/1000).toLocaleString('en',{maximumFractionDigits:1})+' km'
      message=(blocked?'The street end here is already taken. ':'No open street end reaches this pin. ')+
        (Number.isFinite(closest)?'Nearest free edge is '+dist+' away. Pin a teal street end in Malmö or Stockholm.':'No approved street ends are available.')
    }else if(mode==='interior')message=blocked?'The nearby doorway already has a build. Choose another door.':'No selectable building here. Pin a marked doorway or search for Turning Torso.'
  }
  return {items,message}
}
export function selectionLabel(site){
  if(site.kind==='extension')return cityNames[site.city]+' · Edge '+site.source[0].edge
  if(site.entry)return cityNames[site.city]+' · '+site.entry.width.toFixed(1)+' m doorway'
  return site.label
}
export function buildingOf(site,context){
  if(!site?.entry||!context?.[site.city])return
  const [,id]=site.key.match(/^mma\.(\d+)\./)||[]
  if(!id)return
  return context[site.city].solids.find(row=>row[0]==='house'&&String(row[4])===id)?.[3]?.[0]
}
