// An editable starting plan, never a claim about an unobserved street.
// Every placement is on a source line or explicitly marked as inferred.
import {nearLon} from './geo-ring.js'
import {geographicGround} from './geo-terrain.js'
import {contours,identify,plannedHouses} from './survey.js'
import {blockIntervals,edgeDistance,areaOf,starterChecks,districtFormat,currentFormat,budgetsFor,threshold,approach,continuation,partyWall,occupancyVersion,maxStoreys,maxExteriorHeight} from './contract.js'
import {section,streetWidth,footStreet,planWidth} from './street-plan.js'
import {local} from './site.js'
import {clipped,roundMetric as round} from './reference.js'
import {template} from './examples.js'
const {hypot,atan2,abs,max,min}=Math
const length=([x,z,u,v])=>hypot(u-x,v-z)
const nearest=(x,z,[a,b,u,v])=>{
  const d=(u-a)**2+(v-b)**2
  const k=max(0,min(1,((x-a)*(u-a)+(z-b)*(v-b))/d))
  return hypot(x-a-k*(u-a),z-b-k*(v-b))
}
export function nativePlan(site,map,name,coverage={},version=3){
  const original=template(site,name)
  if(site.entry||site.kind==='infill'){
    const primary={...original.objects[0].primary,result:'The tuner finds a local frequency.'}
    delete primary.leadsTo
    return {...original,format:districtFormat,objects:[{...original.objects[0],primary}]}
  }
  const ext=site.kind==='extension'
  const [l,t,r,b]=site.bounds,lines=[]
  const terrain=version===3&&geographicGround(site,map,coverage)
  let rows=[],skipped=[]
  const point=p=>p.map(round)
  let outlines=0
  const lane=(p,q,w,row,ref,id)=>{
    const segment=clipped(p,q,[l,t,r,ext?-8:b],!!terrain)
    if(!segment||w<3||w>16||length(segment.flat())<2)return
    const surf=row?.tags?.surface,foot=!!row&&footStreet(row)
    const finish=['sett','cobblestone','unhewn_cobblestone'].includes(surf)?'cobble':
      ['gravel','fine_gravel','ground','unpaved'].includes(surf)?'gravel':
      ['bricks','brick'].includes(surf)?'brick':surf==='concrete'?'concrete':
      surf==='paving_stones'||foot&&surf!=='asphalt'?'pavement':'road'
    for(const ends of blockIntervals(site.outline,...segment)){
      // Millimetre-rounded survey segments can graze an outline just
      // outside the valid street. Retain them only in the source map.
      if(site.outline&&ends.some(p=>edgeDistance(site.outline,...p)<-1e-6))continue
      const strip=[...ends.flat(),w]
      if(length(strip)>=2&&(!terrain||terrain.clear(strip)))lines.push({strip,finish,foot,ref,id})
    }
  }
  if(ext){
    for(const j of site.joins.filter(j=>j.kind==='road')){
      const center=continuation(j)
      const reach=site.outline&&map.vectors?.length?6:50
      lane(center,[center[0]+j.dx*reach,center[1]+j.dz*reach],j.width)
    }
  }
  const joins=lines.length
  if((!ext||site.outline)&&map.lookup!=='unavailable')for(const [i,row] of (map.vectors||[]).entries()){
    const path=row.points||row.lonLat?.map(q=>point(local(site.geo,q)))
    if(!path?.length)continue
    if(row.geometry==='street centreline'&&(terrain?terrain.usable(row):!row.tags?.brunnel)){
      const id=identify(site,row,path)
      // A shared path must derive from the same world coordinates in
      // both kits. Rounding local metres first makes the two mouths drift.
      const line=terrain&&row.lonLat?.length===path.length?
        row.lonLat.map(([x,y])=>local(site.geo,[nearLon(x,site.geo[0][0]),y])):path
      for(let j=1;j<line.length;j++)lane(line[j-1],line[j],version===3?planWidth(row):streetWidth(row),row,i,id)
    }else if(version===2&&row.geometry==='building outline'&&path.length>=3){
      const ring=section(path,r-.23)
      if(!ring.length)continue
      outlines++
      if(ring.length<3||ring.length>12||row.tags?.render_min_height>1){skipped.push(i);continue}
      const height=row.tags?.render_height,levels=Number.isFinite(height)?max(1,min(maxStoreys,Math.round(height/3.25))):1
      const shell={ring,levels,wall:'brick',roof:levels>2?'flat':'clay',seed:197+i}
      // A wall created by clipping a long footprint at the limit is not
      // a public frontage. Leave its distant material, spend on real bays.
      const front=ring.map((_,j)=>j).filter(j=>{
        const [x,z]=ring[j],[u,v]=ring[(j+1)%ring.length]
        return !(abs(x-u)<.002&&abs(x)>r-.24||abs(z-v)<.002&&abs(z)>r-.24)
      })
      if(front.length&&front.length<ring.length)shell.front=front
      if(Number.isFinite(height)&&height>=levels*2.55&&height<=min(maxExteriorHeight,levels*6.2))shell.height=height
      rows.push({i,shell})
    }
  }
  const caps=budgetsFor(site,currentFormat)
  const paths=lines.slice(0,joins).concat(lines.slice(joins).sort((a,b)=>length(b.strip)-length(a.strip))).slice(0,caps.segments||32)
  const lanes=paths.map(p=>p.strip)
  if((!ext||site.outline)&&version===3)({rows,skipped,outlines}=plannedHouses(site,map,paths,coverage))
  // Estimate the base from mapped cover. A large city block should not
  // be surrounded by grass just because the survey has no surface tags.
  // Leave the residential and legacy defaults alone.
  const dense=!ext&&version===3&&paths.length&&rows.reduce((n,q)=>n+q.rank,0)>(site.outline?areaOf(site.outline):(r-l)*(b-t))*.33
  const hard=ext||dense||version===3&&paths.length>0&&paths.every(q=>q.foot)
  const pkg={...original,format:version===3?currentFormat:districtFormat,street:{version,ground:hard?'pavement':'lawn',lanes,houses:[]},
    objects:[],meshes:[],credit:'© OpenStreetMap contributors (ODbL 1.0) · Estimate only. Review omitted outlines, all finishes, storeys, openings, planting and street activity.'}
  if(version===3&&hard)for(const p of paths)if(p.strip[4]<=3.2&&!p.foot&&p.finish==='road'&&map.lookup==='regional')p.finish='pavement'
  if(terrain?.open){
    pkg.street.ground='concrete'
    pkg.street.patches=[terrain.open]
    pkg.credit='© OpenStreetMap contributors (ODbL 1.0) · Open water. The small dry landing is a game approximation, no real facility is implied.'
    // Keep out-of-reference roofs in the survey, never over the water.
    rows=[]
  }
  if(paths.some(p=>p.finish!=='road'))pkg.street.paving=paths.map(p=>p.finish)
  // Validate through the actual checker. During assembly an otherwise
  // valid shell can temporarily lack its first usable doorway or resident.
  // Transient geometry trials have no live placements. The returned kit,
  // upload and publication all run the complete checker.
  const check=starterChecks(site,true)
  let fault=''
  function valid(partial=false){
    try{check(pkg);return true}
    catch(e){fault=e.message;return partial&&e.message.startsWith('Give the player a reachable activity')}
  }
  const houses=pkg.street.houses
  const spawn=!ext&&lanes.length?approach(site,lanes[0]):site.spawn
  if(terrain&&!terrain.open){
    for(const patch of terrain.proposals){
      const patches=pkg.street.patches??=[]
      if(patches.length>=24)break
      patches.push(patch)
      if(!valid(true))patches.pop()
      else coverage.terrain.modeledWater++
    }
    if(!pkg.street.patches?.length)delete pkg.street.patches
  }
  const ready=[]
  // Reserve the entire street first. A temporarily accessible side door
  // must never cost us the attached wing filling that space later.
  for(const row of rows){
    const {i,shell,info,linked=[]}=row
    if(site.outline&&rows.length>7&&!shell.skin){
      shell.skin='brick';shell.roof='flat'
      shell.height??=shell.levels*3.4
      info.inferred='Shared envelope. Check roof form, finish and height against the local evidence.'
    }
    if(houses.length>=(version===3?caps.frontages:12)){skipped.push(i);if(info)info.conflict='Frontage budget';continue}
    houses.push(shell)
    if(!valid(true)){
      houses.pop();skipped.push(i)
      if(info)info.conflict=fault
      continue
    }
    if(info)for(const part of [info,...linked]){part.status='retained';part.house=houses.length-1}
    ready.push(row)
    const full=h=>h.front||h.ring.map((_,j)=>j)
    for(const h of houses.slice(0,-1)){
      const hide=(p,q)=>{
        if(p.levels>q.levels)return
        const visible=full(p).filter(j=>partyWall(p.ring,j,q.ring)<.98)
        if(visible.length&&visible.length<full(p).length)p.front=visible
      }
      hide(h,shell);hide(shell,h)
    }
  }
  for(const {shell,over=[],info} of ready){
    const choices=shell.ring.map((_,j)=>{
      const {x,z,nx,nz,length}=threshold(shell.ring,[j,.5])
      const dist=(u,v)=>lanes.length?min(...lanes.map(line=>nearest(u,v,line))):hypot(spawn[0]-u,spawn[1]-v)
      return {j,length,rank:dist(x+2*nx,z+2*nz)+(dist(x,z)<dist(x+nx,z+nz)?100:0)}
    }).filter(p=>p.length>2.7&&(!shell.front||shell.front.includes(p.j))).sort((a,b)=>a.rank-b.rank)
    for(const {j} of choices.slice(0,3)){
      shell.entry=[j,.5]
      if(valid())break
      delete shell.entry
    }
    if(version===3&&shell.entry&&shell.id)shell.occupancy={version:occupancyVersion}
    if(version===3&&shell.entry&&shell.skin){
      shell.terrace='roof'
      if(!valid()){delete shell.terrace;info.roofGap=fault}
      else for(const [j,ring] of over.entries()){
        const decks=pkg.street.decks??=[]
        decks.push({id:shell.id+'-span'+j,from:shell.id,level:shell.height,finish:'roof',ring})
        if(!valid()){decks.pop();info.spanOmitted=fault}
        else info.inferredSpan=true
      }
    }
  }
  for(const source of coverage.inventory||[])if(source.status==='pending'){
    source.status=source.parts.every(q=>q.status==='retained')?'retained':
      source.parts.some(q=>q.status==='retained')?'partly retained':'omitted'
  }
  if(!ext&&!terrain?.open&&version===3&&map.lookup!=='unavailable'){
    // A mapped pedestrian square is pavement. Turning each side into
    // a road would invent a route and four false crossings.
    for(const entry of coverage.inventory||[]){
      if(entry.kind!=='street area')continue
      const feature=map.vectors[Number(entry.ref.split('/')[1])]
      if(!footStreet(feature)||feature.tags?.brunnel)continue
      const pts=feature.points||feature.lonLat?.map(p=>point(local(site.geo,p)))
      if(!pts?.length)continue
      const shapes=contours(site,feature,pts)
      if(!shapes?.length)continue
      if(shapes.some(shape=>shape.length!==1||shape[0].length>24)){
        entry.status='complex pedestrian surface • keep openings';continue
      }
      const start=pkg.street.patches?.length||0
      const paving=pkg.street.patches??=[]
      for(const [ring] of shapes)paving.push({ring:ring.map(point),surface:'pavement'})
      if(!valid(true)){
        paving.length=start;entry.status='pedestrian surface omitted';entry.conflict=fault
      }else entry.status='pedestrian surface retained'
    }
  }
  const add=(id,kind,[x,z],turn=0,fields={})=>{
    if(x<=l+.38||x>=r-.38||z<=t+.38||z>=(ext?-8.9:b-.38))return false
    const generation=version===3&&['bench','tree','lamp'].includes(kind)?2:1
    pkg.objects.push({id,mesh:'br/'+kind+'@'+generation,x,z,turn,...fields})
    if(valid())return true
    pkg.objects.pop()
    return false
  }
  if(lanes.length){
    const [a,b,u,v,w]=lanes[0],L=length(lanes[0])
    const dx=(u-a)/L,dz=(v-b)/L,yaw=round(atan2(-dz,dx)*180/Math.PI)
    const pos=(f,side)=>point([a+dx*L*f-dz*side,b+dz*L*f+dx*side])
    const start=hypot(spawn[0]-a,spawn[1]-b)<L/2
    const at=(f,s)=>pos(start?f:1-f,s)
    function drive(){
      if(L>15.1&&w>4.35)for(const f of [.18,.27,.79,.88]){
        const offset=w/2-1.17
        if([offset,-offset,0].some(d=>add('parked','car',at(f,d),start?yaw:yaw>0?yaw-180:yaw+180)))break
      }
    }
    // Two-way native walks follow the curb. Stop on a failed fit. Never
    // move a mapped wall or a seam to make a vehicle or a walker fit.
    for(const side of [1,-1]){
      const s=side*(w/2+.93)
      for(const [f,g] of [[.24,.71],[.64,.37],[.16,.39]]){
        if(add(side===1?'pedestrian':'neighbour','walker',at(f,s),yaw,{to:at(g,s),outfit:side===1?9:2}))break
      }
      if(side===1&&!paths[0].foot)drive()
    }
    for(const [id,kind,f,offset] of [['litter','bin',.24,1.94],['seat','bench',.51,2.32],['post','lamp',.7,1.86],['plane','tree',.42,3.12],['linden','tree',.85,3.6]]){
      for(const side of [-1,1])if(add(id,kind,at(f,side*(w/2+offset)),side===1?yaw>0?yaw-180:yaw+180:yaw))break
    }
  }
  if(terrain?.open)for(const d of [2.4,-2.4])if(add('landing-seat','bench',point([spawn[0],spawn[1]+d])))break
  if(!pkg.objects.some(o=>o.mesh==='br/walker@1')){
    for(const sign of [-1,1])if(add('resident','walker',point([spawn[0]+sign*2.3,ext?-11:spawn[1]-4]),0,{outfit:7}))break
  }
  if(!valid()){
    // The gate still applies to a very small or crowded selection.
    // Locate a reachable public position or describe the precise error.
    const step=max(3,(r-l)/8)
    find:for(let z=t+1;z<b-1;z+=step)for(let x=l+1;x<r-1;x+=step)
      if(add('neighbour','walker',[x,z]))break find
  }
  Object.assign(coverage,{sourceOutlines:outlines,modeledOutlines:coverage.inventory?.filter(s=>s.status==='retained').length??houses.length,omittedVectorIndices:skipped,
    omittedSegments:lines.length-lanes.length,note:ext?'Only the protected route is verified. Continuation past its lip is inferred.':
    (site.outline?'Keep each complete surveyed building and any open street frontage. ':'Rings may be clipped at the claim. ')+'Preserve source points. Review all inferred finishes, access, people, vegetation and road widths. A missing outline never establishes an empty lot.'})
  return pkg
}
