// The same offline review runs for a single place and every section of
// a combined kit. Validate first. Keep advice local and out of uploads.
// Unknown water, street furniture or facade function must stay unknown.
import {works,inArea} from './public-art.js'
import {visibleTriangles,visibleParts} from './mesh-finishes.js'
import {floorPlan} from '../rooms/level-plan.js'
import {budgetsFor,threshold,edgeDistance,laneFinish,maxBytes} from './contract.js'

const {hypot,min,max,round}=Math
function onSegment(p,[x,z,u,v]){
  const a=u-x,b=v-z,k=max(0,min(1,((p[0]-x)*a+(p[1]-z)*b)/(a*a+b*b||1)))
  return hypot(p[0]-x-a*k,p[1]-z-b*k)
}
const inClaim=(site,[x,z])=>site.outline?edgeDistance(site.outline,x,z)>0:
  x>=site.bounds[0]&&z>=site.bounds[1]&&x<=site.bounds[2]&&z<=site.bounds[3]

// Local advisory only. A landmark may be a building or a composition
// across meshes, and a small part can be intentional. Don't grade realism
// by triangle count or reject older packages on the strength of a name.
function reviewLocalDetails(pkg,map,profile,note){
  const focal=/statue|monument|memorial|staty|skulptur|sculpture|denkmal|fountain|fontän|public.art|artwork|landmark|obelisk|bust\b|bronze|cenotaph|記念碑|彫刻/i
  if(map.publicFeatures?.length)note('local.research','Check each publicFeatures point in map.json. Confirm its type, position and visible form with public sources. A pin alone does not verify a likeness or size.',map.publicFeatures.map((_,i)=>i))
  const leads=[],crude=[],leaves=[],signs=[],overlap=[]
  for(const [i,v] of (map.vectors||[]).entries()){
    const t=v.tags||{}
    if([v.geometry,v.name,t.historic,t.tourism,t.artwork_type,t.man_made,t.name].some(s=>typeof s==='string'&&focal.test(s)))leads.push(i)
  }
  const meshes=new Map((pkg.meshes||[]).map(m=>[m.id,m]))
  for(const [i,o] of pkg.objects.entries()){
    const m=meshes.get(o.mesh),label=o.id+' '+o.mesh
    if(focal.test(label)&&!works.some(q=>q.mesh===o.mesh)&&(!m||m.parts?.every(p=>p.shape==='box')||(m.faces?.length??0)<80&&(m.parts?.length??0)<8))crude.push(i)
    if(m?.parts&&/(?:^|[ _-])(tree|oak|linden|spruce|birch|pine|palm|canopy|arb[or]+|maple|lonn)\d*(?:$|[ _-])/i.test(label)&&m.parts.length<12)leaves.push(i)
  }
  if(profile?.country&&profile.country!=='Sweden')for(const [i,h] of pkg.street.houses.entries()){
    if([h.fascia?.text,h.name].some(s=>s&&/^(?:fika|verkstan|bakgården|friluft|dagens|buss|bageri|kafé|matbutik|cyklar)$/i.test(s.trim())))signs.push(i)
  }
  const seen=new Set()
  for(const [i,p] of (pkg.street.patches||[]).entries()){
    const k=p.ring.map(q=>q.join(',')).sort().join('|')
    if(seen.has(k))overlap.push(i)
    seen.add(k)
  }
  const layers=[]
  for(const [i,m] of (pkg.meshes||[]).entries()){
    if(m.parts?visibleParts(m.parts)!==m.parts:visibleTriangles(m)!==m.faces)layers.push(i)
  }
  if(layers.length)note('surface.faces','These mesh indices contain duplicate triangles, repeated shapes or overlapping coplanar box faces. Remove redundant finishes and check the remaining relief at grazing angles.',layers)
  if(leads.length)note('local.landmark','Look up these map vector indices in context. Check the location and model each in-scope landmark against public views. Respect LOCALITY.md.',leads)
  if(crude.length)note('local.silhouette','Inspect these object indices closely. A rough landmark proxy can pass file checks. Compare contour, gesture, materials, voids and relief from multiple approaches.',crude)
  if(leaves.length)note('local.canopy','Compare these trees to the local species at walking distance. Prefer shared foliage with branches and irregular leaf clusters.',leaves)
  if(signs.length)note('local.language','Verify these house labels against the actual local language and evidence. Replace borrowed Swedish examples unless specifically documented.',signs)
  if(overlap.length)note('surface.duplicate','Check repeated patch footprints. Remove competing coplanar layers and inspect in motion from a low angle.',overlap)
}
// Try the actual core solver in local metres. Buildings here do not have
// a world frame, a neighbouring collider set or a finished roof mesh yet,
// so success is only a preliminary fit. The game retests every portal.
function reviewCores(houses,note){
  const tight=[],access=[]
  for(const [i,h] of houses.entries()){
    const levels=h.levels||1,o=h.occupancy
    const openings=h.doors||(h.entry?[h.entry]:[])
    const doors=openings.map((p,k)=>({slot:String(k),...threshold(h.ring,p)}))
      .filter((_,k)=>!o?.rooms?.some(r=>r.entrance===k))
    if(!doors.length||o?.lift===false||o?.roof===false)continue
    const p=floorPlan({ring:h.ring,holes:h.holes,base:0,top:h.height||3.65+3.15*(levels-1),
      floors:levels,roof:h.roof==='flat',doors,generic:true})
    if(!p)tight.push(i)
    else if(!p.roof||levels>1&&!p.lift)access.push(i)
  }
  if(tight.length)note('interior.fit','A shared stair and lift core may not fit behind these entrances. Check the wall and door placement against the real footprint. Use a clear public doorway where supported. Keep tiny outbuildings intact and avoid a fake entrance.',tight)
  if(access.length)note('interior.access','Check the route from the lobby to every storey, then the roof and back. Check clearance at the hatch and along every reachable edge.',access)
}
export function reviewStreet(checked,site,map={},profile){
  const {package:pkg,stats,play,arrival=site.spawn}=checked
  const {houses,lanes,patches=[]}=pkg.street
  const tasks=[]
  const note=(code,action,indices)=>tasks.push({code,action,...(indices?{indices:indices.slice(0,16)}:{})})
  reviewLocalDetails(pkg,map,profile,note)
  for(const q of works){
    const p=inArea(site,q)
    if(p&&inClaim(site,[p.x,p.z])&&!pkg.objects.some(o=>o.mesh===q.mesh))
      note('local.public-art','Check references.json for '+q.name+'. Use the supplied placement if it fits, or check the corresponding original model. Keep public art clear of traffic, doorways and neighbouring claims.')
  }
  if(pkg.street.version>=2)reviewCores(houses,note)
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
