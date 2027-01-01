// Public point labels, never claim boundaries. Leave the feature intact
// if available in a survey. These anchors only name the containing cell.
// Wikidata CC0 Q1579207, Q10531865 and Wikimedia Commons Pildammarna.
// Sports ground anchor © OpenStreetMap contributors, way 149060037.
export const mapNames=[
  {label:'Pildammsparken',ll:[12.9922222,55.5902778],terrain:'park'},
  {label:'Pildammarna',ll:[12.9951,55.5898],terrain:'water'},
  {label:'Hästhagens idrottsplats',ll:[12.98752,55.59763],terrain:'sports'}
]

// Label the street the player actually picked. The longest way in the
// area is frequently the back street, particularly at T junctions.
export function roadAt(reference,point){
  let name,distance=11
  for(const v of reference.vectors||[]){
    if(!['street centreline','street label'].includes(v.geometry))continue
    const text=v.name||v.tags?.name
    if(!text||typeof text!=='string')continue
    for(let i=1;i<v.points?.length;i++){
      const [x,y]=v.points[i-1],[u,z]=v.points[i],a=u-x,b=z-y
      const t=Math.max(0,Math.min(1,((point[0]-x)*a+(point[1]-y)*b)/(a*a+b*b||1)))
      const d=Math.hypot(point[0]-x-t*a,point[1]-y-t*b)
      if(d<distance){distance=d;name=text}
    }
  }
  return name
}

// Compact non-security lookup for a road that already appears in the
// selected public survey. Do not derive a key from the editable title.
// A changed survey or a duplicate key falls back to the local place label.
export function surveyLabels(reference){
  const names=new Map()
  for(const v of reference.vectors||[]){
    if(!['street centreline','street label'].includes(v.geometry))continue
    const name=v.name||v.tags?.name
    if(!name||typeof name!=='string')continue
    let id=2166136261
    for(const c of name)id=Math.imul(id^c.codePointAt(0),16777619)>>>0
    if(id)names.set(id,names.has(id)&&names.get(id)!==name?null:name)
  }
  return names
}
