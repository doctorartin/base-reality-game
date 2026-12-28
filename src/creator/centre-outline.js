// A georeferenced proposal when detailed street geometry is missing or
// incomplete. Regional transport and water data guide the perimeter only.
// Nothing here creates a road, landmark or playable building.
import {areaOf} from './contract.js'
import {surveyFrame,local,project,precision} from './site.js'
import {apart,bounds2} from './contours.js'
import {intersect,normalize,buffer,subtract,unite} from './block-geometry.js'

const directions=16
const guideLicense='City coordinates © GeoNames contributors (CC BY 4.0, https://creativecommons.org/licenses/by/4.0/). Generalised regional contours derived from Natural Earth (public domain).'
export function centreOutline(city,{scale='centre',point,adjust=0}={},detail){
  const centre=scale==='centre',ll=centre?city.ll:point||city.ll,geo=surveyFrame(ll).geo
  const [dx,dz,bearing,signals,...distances]=city.outline||[0,0,0,0]
  const origin=centre?[dx,dz]:[0,0]
  const rays=Array.from({length:directions},(_,i)=>{
    const a=2*Math.PI*i/directions
    // Older cached city records have only the gazetteer point.
    const d=centre&&distances[i]||248+22*Math.cos(2*a)-13*Math.cos(4*a)
    const t=a+bearing*Math.PI/180
    return [d*Math.cos(t),d*Math.sin(t)]
  })
  const step=Math.min(3,Math.max(0,adjust+1))
  const factor=centre?[.84,1,1.14,1.26][step]*Math.max(1,Math.sqrt(139000/areaOf(rays))):[.46,.57,.68,.8][step]
  const rim=rays.map(([x,z])=>[origin[0]+x*factor,origin[1]+z*factor])
  const width=centre?4:8,parts=[]
  // Internal divisions are for the existing streaming and checkpoint
  // budgets. Only the exact outer contour is shown on the map.
  for(let n=0;n<directions;n+=width)
    parts.push([origin,...rim.slice(n,n+width),rim[(n+width)%directions]])
  const guide={
    centre:ll,region:city.name,country:city.country,cityId:city.id,outline:rim.map(p=>project(geo,p).map(precision)),
    context:['major roads','built-up areas','railways','coast or waterways'].filter((_,i)=>signals&(1<<i)),
    basis:'Approximate area only. Confirm all streets, buildings, water and landmarks with current licensed sources. The edge between sections is not necessarily a street.'
  }
  const source={...detail,guide,vectors:detail?.vectors||[],lookup:'outline',sparse:true,
    source:'Approximate centre from GeoNames and Natural Earth.'+(detail?' Partial street detail from '+detail.source:''),
    license:[guideLicense,detail?.license].filter(Boolean).join(' ')}
  return {parts,source,geo}
}

// Where we do have building polygons, assign an entire shared wall group
// to the section containing most of it. Follow the measured outside edge.
// Validate the resulting floor area, connectivity and seams in city-plan.
export function followRoofs({parts,source,geo}){
  const box=bounds2(parts.flat()),footprints=[]
  for(const row of source.vectors){
    if(row.geometry!=='building outline'||row.lonLat.length<3)continue
    const ring=row.lonLat.map(p=>local(geo,p))
    if(!apart(box,bounds2(ring))&&Math.abs(areaOf(ring))>1)footprints.push(ring)
  }
  if(!footprints.length)return
  const additions=parts.map(()=>[]),cuts=parts.map(()=>[])
  for(const group of buffer(footprints,.36)){
    const extent=bounds2(group)
    const areas=parts.map(r=>apart(extent,bounds2(r))?0:intersect(group,r).reduce((sum,p)=>sum+areaOf(p),0))
    const most=Math.max(...areas)
    if(!most||most>=areaOf(group)-.05)continue
    const owner=areas.indexOf(most)
    additions[owner].push(group)
    for(let i=0;i<areas.length;i++)if(i!==owner&&areas[i])cuts[i].push(group)
  }
  return parts.map((p,i)=>{
    const result=subtract(unite([p,...additions[i]]),cuts[i])
    if(result.length!==1)throw Error('Disconnected building group')
    return normalize(result[0],.09)
  })
}
