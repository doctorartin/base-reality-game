// Optional survey context. No freehand paths, private builds or live map
// imagery are consulted here. Keep preview guidance and kit vectors together.
import {loadGuides} from './geo-data.js'
import {local} from './site.js'
import {boxOf,disjoint,nearLon} from './geo-ring.js'
import {regionalScene,roundMetric,regionAt} from './reference.js'
const grades=new WeakMap()
let details
function records(context){
  if(!context)return
  if(details?.source!==context){
    const areas=context.land.map(([type,rings])=>({type,rings,bounds:boxOf(rings[0])}))
    const paths=context.paths.map(points=>({points,bounds:boxOf(points)}))
    details={source:context,areas,paths}
  }
  return details
}

async function groundRoads(source){
  if(!source?.regionalData?.field)return
  if(grades.has(source))return grades.get(source)
  const promise=(async()=>{
    const bytes=source.regionalData.field
    const info=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
    if(info.schema!==1||!info.wayRows?.length)throw Error('Refresh the regional street guide.')
    return new Set(info.wayRows.map(n=>source.roads[n]))
  })()
  grades.set(source,promise)
  try{return await promise}catch(error){grades.delete(source);throw error}
}

export async function terrainContext(site,source=regionalScene(),guides){
  if(!site.units||!regionAt(site.mark,source))return
  const allowed=await groundRoads(source)
  const geometry=records((guides||await loadGuides()).context)
  const vectors=[]
  if(geometry){
    const [lon,lat]=site.geo[0]
    const dx=Math.abs(site.geo[1][0]-lon)*(site.selection.size/2+68)
    const dy=(site.selection.size/2+68)/111320
    const window=[lon-dx,lat-dy,lon+dx,lat+dy]
    const convert=ll=>ll.map(p=>local(site.geo,p).map(roundMetric))
    for(const {type,rings:[lonLat,...holes],bounds} of geometry.areas){
      if(disjoint(bounds,window))continue
      const water=type==='water'||type==='river'
      vectors.push({geometry:water?'water edge':'land use',tags:{class:type},
        lonLat,points:convert(lonLat),...(holes.length?{innerLonLat:holes,holes:holes.map(convert)}:{})})
    }
    for(const {points:lonLat,bounds} of geometry.paths){
      if(!disjoint(bounds,window))
        vectors.push({geometry:'street centreline',tags:{class:'path'},width:3,lonLat,points:convert(lonLat)})
    }
  }
  return {allowed,vectors,tiles:geometry?.source.sources}
}

// A local fallback when the map provider cannot draw a tile. Paint below
// the existing street layer. Coverage and selection always use original data.
export function paintContext(c,v){
  if(!details||v.metres>=9)return
  const bounds=boxOf([v.at([0,0]),v.at([v.w,v.h])])
  if(Math.abs(nearLon(v.center[0],13)-13)>.15)return
  const path=(points,closed)=>{
    for(let i=0;i<points.length;i++){
      const [x,y]=v.project(points[i])
      if(i)c.lineTo(x,y)
      else c.moveTo(x,y)
    }
    if(closed)c.closePath()
  }
  c.save()
  const fills={park:'#d8ebcc',forest:'#cde3c0',sports:'#c5e0bb',water:'#bedceb',river:'#bedceb'}
  for(const {type,rings,bounds:b} of details.areas){
    if(!fills[type]||disjoint(bounds,b))continue
    c.fillStyle=fills[type];c.beginPath()
    for(const r of rings)path(r,true)
    c.fill('evenodd')
  }
  c.beginPath()
  for(const {points,bounds:b} of details.paths)if(!disjoint(bounds,b))path(points,false)
  c.lineWidth=Math.min(4,Math.max(1,1.8/v.metres))
  c.strokeStyle='#fffcf4';c.stroke()
  c.restore()
}
