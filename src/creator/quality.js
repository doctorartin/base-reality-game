// The same offline review runs for a single place and every section of
// a combined kit. Validate first. Keep advice local and out of uploads.
// Unknown water, street furniture or facade function must stay unknown.
import {budgetsFor,edgeDistance,laneFinish,maxBytes} from './contract.js'

const {hypot,min,max,round}=Math
function onSegment(p,[x,z,u,v]){
  const a=u-x,b=v-z,k=max(0,min(1,((p[0]-x)*a+(p[1]-z)*b)/(a*a+b*b||1)))
  return hypot(p[0]-x-a*k,p[1]-z-b*k)
}
const inClaim=(site,[x,z])=>site.outline?edgeDistance(site.outline,x,z)>0:
  x>=site.bounds[0]&&z>=site.bounds[1]&&x<=site.bounds[2]&&z<=site.bounds[3]

export function reviewStreet(checked,site,map={}){
  const {package:pkg,stats,play,arrival=site.spawn}=checked
  const {houses,lanes,patches=[]}=pkg.street
  const tasks=[]
  const note=(code,action,indices)=>tasks.push({code,action,...(indices?{indices:indices.slice(0,16)}:{})})
  const native={},shapes=new Map(),residents=[],cars=[]
  for(const o of pkg.objects){
    if(o.mesh.startsWith('br/')){
      native[o.mesh]=(native[o.mesh]||0)+1
      if(o.mesh==='br/walker@1')residents.push([o.x,o.z])
      if(o.mesh==='br/car@1')cars.push([o.x,o.z])
    }else if(!o.primary)shapes.set(o.mesh,(shapes.get(o.mesh)||0)+1)
  }
  for(const v of play?.vehicles||[])
    if(!['bicycle','scooter','speedboat','jetski','forklift','motorcycle'].includes(v.kind))cars.push([v.x,v.z])
  const closest=list=>list.length?round(min(...list.map(([x,z])=>hypot(x-arrival[0],z-arrival[1])))):null
  const roadIndices=[],long=[],unsafe=[]
  for(const [i,lane] of lanes.entries()){
    if(laneFinish(pkg,i)!=='road')continue
    roadIndices.push(i)
    const [x,z,u,v,w]=lane
    if(hypot(u-x,v-z)>23&&w>=5)long.push(i)
    if(w<3.6&&!pkg.street.paving)unsafe.push(i)
  }
  // Check submitted metre geometry. A missing sidewalk at one edge
  // is a reason for inspection. It can also be a real alley or arcade.
  const tight=[]
  for(const i of roadIndices){
    const l=lanes[i],[x,z,u,v,w]=l
    if(hypot(u-x,v-z)<7)continue
    for(const h of houses){
      const pinched=h.ring.some(point=>onSegment(point,l)<w/2+1.15)
      const close=pinched||h.ring.some((a,j)=>{
        const b=h.ring[(j+1)%h.ring.length]
        return min(onSegment([x,z],[...a,...b]),onSegment([u,v],[...a,...b]))<w/2+1.15
      })
      if(close){tight.push(i);break}
    }
  }
  if(tight.length)note('road.clearance','Inspect the narrow gap between the road edge and a building. Walk both sides. Correct estimated lane widths or paving from evidence. Keep real walls and leave the entrance clear.',tight)
  if(unsafe.length)note('road.finish','Confirm narrow routes in street.paving. Use the real path finish where vehicles are excluded.',unsafe)
  if(long.length&&!cars.length)note('road.access','Verify access, then fit a native usable vehicle beside a real road with a clear exit. Keep foot-only streets car free.',long)
  if(houses.length&&lanes.length&&(!residents.length||closest(residents)>32))
    note('arrival.quiet','Check the arrival on foot. Place a br/walker@1 route along a safe sidewalk near the start when appropriate. Keep vehicle lanes and door approaches clear.')
  const repeat=new Map()
  for(const [index,h] of houses.entries()){
    if(!h.skin||h.fascia||h.construction?.windows?.length)continue
    if(!repeat.has(h.skin))repeat.set(h.skin,[])
    repeat.get(h.skin).push(index)
  }
  for(const ids of repeat.values())if(ids.length>=4&&ids.length*2>=houses.length)
    note('facade.repetition','Check repeated skins at eye level. Use evidenced bay spacing, openings and ground floors. Keep a matching row if supported by the references.',ids)
  const repeated=[...shapes].filter(([,n])=>n>=2).map(([id])=>id)
  if(repeated.length)note('props.static','Check repeated custom scenery against assets.json. Use br/shelter@1 only for actual shelters, br/fence@1 for short rails, br/umbrella@1 for parasols, br/bench@2, br/bin@1 and br/tree@2 where the native actions fit.',repeated)
  // Compare authored walls to the kit's local evidence, never to a place
  // name. A large mismatch can be a changed survey, so flag it for review.
  const fronts=[],courts=[],missed=new Set(),roadsMissing=[]
  const matched=(p,h)=>edgeDistance(h.ring,...p)>=-1.6
  for(const [index,row] of (map.vectors||[]).entries()){
    const points=row.points
    if(row.geometry!=='building outline'||!points?.length||!points.every(p=>inClaim(site,p)))continue
    const hits=points.filter(p=>houses.some(h=>matched(p,h))).length
    if(hits*2<points.length){fronts.push(index);missed.add(row.id);continue}
    if(row.holes?.some(ring=>ring.length&&houses.some(h=>ring.every(p=>edgeDistance(h.ring,...p)>.15)&&
      !h.holes?.some(c=>ring.some(p=>edgeDistance(c,...p)>=-1.25)))))courts.push(index)
  }
  const missingSides=[]
  for(const [index,row] of (map.streetArea?.blocks||[]).entries()){
    if(!row.sides.some(side=>side.length)||row.sides.some(side=>side.some(id=>missed.has(id))))missingSides.push(index)
    const gap=row.points.some((p,i)=>{
      if(!i)return false
      const [x,z]=row.points[i-1],len=hypot(p[0]-x,p[1]-z)
      for(let d=2;d<len;d+=3){
        const q=[x+(p[0]-x)*d/len,z+(p[1]-z)*d/len]
        if(!roadIndices.some(k=>onSegment(q,lanes[k])<=lanes[k][4]*.5))return true
      }
      return false
    })
    if(gap)roadsMissing.push(index)
  }
  if(fronts.length)note('frontage.missing','Check these map.json vector indices against the current footprint evidence. Keep the complete buildings within this selection. Resolve missing walls or explain changed geometry before delivery.',fronts)
  if(missingSides.length)note('street.sides','Match every listed frontage to a whole building. One open side is fine. Check both sidewalks.',missingSides)
  if(courts.length)note('frontage.court','A surveyed court may be filled. Compare these map.json vector indices with house.holes and preserve open courtyards.',courts)
  if(roadsMissing.length)note('street.junction','Check these streetArea.blocks along the whole marked route. Correct missing segments or verify a real pedestrian restriction. Test both directions.',roadsMissing)
  const water=patches.filter(p=>p.surface==='water')
  const crossing=[]
  for(const [i,row] of (map.vectors||[]).entries()){
    if(!['water','waterway','water area','water edge'].includes(row.geometry)||!row.points?.length)continue
    const inside=row.points.some(p=>inClaim(site,p))||row.points.some(([x,z],j,list)=>{
      if(!j)return false
      const [u,v]=list[j-1]
      return [.25,.5,.75].some(k=>inClaim(site,[x+(u-x)*k,z+(v-z)*k]))
    })
    if(inside)crossing.push(i)
  }
  if(crossing.length&&!water.length)
    note('water.verify','Map references suggest water inside the selection. Check the real banks and bridge grade. Use validated water patches for open water. Preserve bridge decks, approaches and the dry bank.',crossing)
  else if(water.length)
    note('water.edge','Inspect the water level and bank from both sides. Check deck approaches and every crossing. Use the shared quay instead of a second flat water plane.')
  const budget=budgetsFor(site,pkg.format)
  const fraction=max(stats.triangles/budget.triangles,stats.parts/budget.parts,stats.bytes/maxBytes)
  if(fraction>=.8)note('cost.headroom','Measure cold and return crossings with the viewer. Reuse shared meshes, remove hidden detail and keep silhouettes and accessible street fronts. A size check cannot establish mobile FPS.')
  return {version:1,scope:'Local review only. Check in the game before delivery.',tasks,
    counts:{native,roadSegments:roadIndices.length,buildings:houses.length,water:water.length,nearestAuthoredWalkerMetres:closest(residents),
      nearestAvailableCarMetres:closest(cars),triangles:stats.triangles,parts:stats.parts,bytes:stats.bytes},
    limits:{triangles:budget.triangles,parts:budget.parts}}
}

// A walking link can pass validation even where the opposite curb does
// not meet its partner. Compare nearby *parallel* road samples. Cross-streets
// and real termini cannot be distinguished without further evidence.
export function reviewSeams(chunks,seams){
  const data=new Map(chunks.map(c=>[c.index,c.package]))
  const tasks=[]
  for(const {a,b,points} of seams){
    const from=data.get(a),to=data.get(b)
    if(!from||!to)continue
    const roads=p=>p.street.lanes.filter((q,i)=>laneFinish(p,i)==='road')
    const A=roads(from),B=roads(to)
    const at=(p,lines)=>lines.find(l=>onSegment(p,l)<l[4]/2+.35)
    let road=0,ends=0,width=0
    for(const point of points){
      const f=at(point.from,A),t=at(point.to,B)
      if(!f&&!t)continue
      if(!f||!t){ends++;continue}
      const angle=l=>Math.atan2(l[3]-l[1],l[2]-l[0])
      if(Math.abs(Math.cos(angle(f)-angle(t)))<.9)continue
      road++
      width=max(width,Math.abs(f[4]-t[4]))
    }
    if(width>1.1||!road&&ends)tasks.push({chunks:[a+1,b+1],code:width>1.1?'join.width':'join.terminus',
      action:'Check both ends of this road in the viewer. Align the paving, width, sidewalk and grade where it continues. Preserve a documented terminus. A walking link alone cannot prove a driving route.'})
  }
  return {version:1,tasks}
}
