// An auditable handoff from the exported map to work.json. The original
// linework is always retained at map.json/vectors/i. No omitted feature
// implies that another building, lane or activity is permitted there.
import {local,project} from './site.js'
import {roundMetric} from './reference.js'
import {edges,relation,joinedWalls,intersect} from './block-geometry.js'
import {clipContours,rectLoop,featureKey,signed,bounds2,apart} from './contours.js'
import {edgeDistance,houseBox,laneBox,conflict,installed,streetBox,threshold,touches,maxStoreys,maxExteriorHeight} from './contract.js'
const {abs,hypot,max,min}=Math

function clean(ring){
  const copy=ring.map(p=>p.map(roundMetric))
  // Collapse only tiny clipping slivers, keeping the original in map.json.
  while(copy.length>2){
    const j=copy.findIndex(([x,z],i)=>{
      const [u,v]=copy[(i+1)%copy.length]
      return hypot(x-u,z-v)<.501
    })
    if(j<0)break
    copy.splice(j,1)
  }
  return copy
}
export function identify(site,row,points){
  const where=row.lonLat||points.map(p=>site.geo?project(site.geo,p):p)
  return featureKey(row.geometry==='building outline'?'b':row.geometry==='street centreline'?'s':'f',where)
}
// Move only the clip boundary, never the source geometry. For a concave
// turn both inward normals still meet on its interior side. Self-crossing
// slivers are dropped by the same checker used for uploaded packages.
const margins=new WeakMap()
function margin(ring){
  if(margins.has(ring))return margins.get(ring)
  const normals=ring.map(([x,z],i)=>{
    const [u,v]=ring[(i+1)%ring.length],d=hypot(u-x,v-z)
    return [(z-v)/d,(u-x)/d]
  })
  const inner=ring.map(([x,z],i)=>{
    const [a,b]=normals.at(i-1),[u,v]=normals[i],f=.23/max(.09,1+a*u+b*v)
    return [x+f*(a+u),z+f*(b+v)]
  })
  margins.set(ring,inner)
  return inner
}
export function contours(site,row,path){
  const holes=row.holes||row.innerLonLat?.map(h=>h.map(p=>local(site.geo,p)))||[]
  const tracks=[path,...holes]
  // Cap the intersection work separately from content limits. Keeping the
  // raw evidence is more useful than silently dropping a large structure.
  if(tracks.reduce((d,r)=>d+r.length,0)>512)return null
  if(site.outline&&row.geometry==='building outline'){
    const within=relation(site.outline,{ring:path,edges:edges(path),box:bounds2(path)})
    if(within===2)return [tracks]
    if(within===0)return []
  }
  return clipContours(tracks,site.outline?margin(site.outline):rectLoop(site.bounds.map(n=>n-Math.sign(n)*.23)))
}
export function occupation(part,paths,info){
  let solid=part
  const over=[]
  for(const {strip:[x,z,u,v,w],id} of paths){
    const a=houseBox({ring:solid[0],holes:solid.slice(1)},0)
    if(!conflict(a,laneBox([x,z,u,v,w]),.08))continue
    // Keep the mapped centreline and the complete roof reference.
    // Infer only a shallow ground-floor recess where survey lines
    // overlap. Refuse deep, split or ambiguous cuts.
    const d=hypot(u-x,v-z),dx=(u-x)*.46/d,dz=(v-z)*.46/d
    const clip=laneBox([x-dx,z-dz,u+dx,v+dz,w+.54]).ring
    const kept=clipContours(solid,clip,true),removed=clipContours(solid,clip)
    if(kept.length!==1||!removed.length||removed.some(r=>r.length!==1)||
       abs(signed(kept[0][0]))<abs(signed(part[0]))*.86){
      info.conflict='Deep or split overlap with '+id+'. Resolve from evidence before adding a wall.'
      return
    }
    solid=kept[0]
    for(const [ring] of removed)over.push(clean(ring))
    ;(info.adjustments??=[]).push('Inferred ground setback on '+id+'. Confirm recess and overhead clearance. No lane moved.')
  }
  const [ring,...holes]=solid.map(clean)
  if(!ring||ring.length<3||abs(signed(ring))<4||holes.some(h=>h.length<3)){
    info.conflict='Clipped outline or courtyard too small to keep safely.'
    return
  }
  return {ring,...(holes.length?{holes}:{}),over}
}
// Generalised adjoining outlines from one survey sometimes occupy the
// same ground. Retain their true combined silhouette and source identities
// rather than discarding every second house as an overlap.
function coalesce(rows){
  const parts=q=>[q.shell.ring,...q.shell.holes||[]]
  rows.sort((a,b)=>b.rank-a.rank)
  for(let i=0;i<rows.length;i++){
    const a=rows[i],s=a.shell
    let box=bounds2(s.ring)
    for(let j=i+1;j<rows.length;j++){
      const b=rows[j],t=b.shell
      if(apart(box,bounds2(t.ring))||!intersect(s.ring,t.ring).some(r=>signed(r)>.002))continue
      const union=joinedWalls([parts(a),parts(b)])
      if(!union)continue
      const [ring,...holes]=union.map(clean)
      if(ring.length>96||ring.length<3||holes.some(r=>r.length<3)||holes.length>8)continue
      s.ring=ring
      if(holes.length)s.holes=holes
      else delete s.holes
      delete s.front
      a.rank+=b.rank
      a.over.push(...b.over)
      ;(a.linked??=[]).push(b.info)
      a.info.combinedWith=a.linked.map(q=>q.id)
      b.info.inferred='Overlapping source part. Combined in '+s.id+'. Confirm the party wall and heights.'
      s.roof='flat'
      s.levels=max(s.levels,t.levels)
      s.height=max(s.height||s.levels*3.25,t.height||t.levels*3.25)
      s.skin||='brick'
      rows.splice(j,1)
      box=bounds2(ring);j=i
    }
  }
}
export function plannedHouses(site,map,paths,coverage){
  const records=[],rows=[],skipped=[],ids=new Set()
  let outlines=0
  for(const [i,row] of (map.vectors||[]).entries()){
    const points=row.points||row.lonLat?.map(p=>local(site.geo,p).map(roundMetric))
    if(!points?.length)continue
    const id=identify(site,row,points)
    const source={id,ref:'vectors/'+i,kind:row.geometry,points:points.length,
      minHeight:row.tags?.render_min_height,heightHint:row.tags?.render_height,
      holes:row.holes?.length||row.innerLonLat?.length||0,status:'outside / reference only'}
    records.push(source)
    if(map.lookup==='unavailable'){source.status='unverified lookup';continue}
    if(row.geometry==='street centreline'){
      source.segments=paths.flatMap((p,j)=>p.ref===i?[j]:[])
      if(source.segments.length)source.status='centreline retained'
      else if(row.tags?.brunnel)source.status='grade-separated, check level in source'
      else source.status='check clipping, width or source class'
    }
    if(row.geometry==='street area'){
      source.status='check ground cover and level'
      if(row.inferredPaving)source.inferred=row.inferredPaving
    }
    if(row.geometry!=='building outline'||points.length<3)continue
    const clips=contours(site,row,points)
    if(clips&&!clips.length)continue
    outlines++
    source.status='pending'
    source.parts=[]
    if(ids.has(id)||!clips||source.minHeight>1){
      source.status=!clips?'review complex geometry':ids.has(id)?'duplicate reference':'verify raised section'
      skipped.push(i);continue
    }
    ids.add(id)
    for(const [j,poly] of clips.entries()){
      const name=id+(j?'-'+(j+1):''),area=Math.round(abs(signed(poly[0])))
      const info={id:name,area,status:'omitted',clipped:poly[0].map(p=>p.map(roundMetric))}
      source.parts.push(info)
      const plan=occupation(poly,paths,info)
      if(!plan){skipped.push(i);continue}
      const {ring,holes,over}=plan
      const {w,d}=houseBox({ring},0)
      const large=ring.length>12||max(w,d)>39||area>700||holes?.length||over.length
      const height=row.tags?.render_height
      const levels=Number.isFinite(height)?max(1,min(maxStoreys,Math.round(height/3.25))):large?3:1
      const shell={id:name,ring,levels,wall:'brick',roof:levels>2||large?'flat':'clay',seed:197+i}
      if(holes)shell.holes=holes
      if(Number.isFinite(height)&&height>=levels*2.55&&height<=min(maxExteriorHeight,levels*6.2))shell.height=height
      if(large||levels>18){
        shell.height??=levels*3.65
        shell.skin='office'
        info.inferred='Large continuous envelope. Replace height, usage, finish, openings and roof from evidence.'
      }
      const limit=site.bounds[2]-.24
      const front=ring.map((_,k)=>k).filter(k=>{
        const [x,z]=ring[k],[u,v]=ring[(k+1)%ring.length]
        if(site.outline)return edgeDistance(site.outline,(x+u)/2,(z+v)/2)>.245
        return !(abs(x-u)<.002&&abs(x)>limit||abs(z-v)<.002&&abs(z)>limit)
      })
      if(front.length&&front.length<ring.length)shell.front=front
      rows.push({i,shell,over,info,rank:area})
    }
  }
  coverage.inventory=records
  if(site.outline)coalesce(rows)
  return {rows:rows.sort((a,b)=>b.rank-a.rank),skipped,outlines}
}

// Ray-sample the actual façade alongside mapped streets. A street
// witness for a court or a recessed entrance is easy to miss if we
// only rank the longest walls. This suggests an angle, never a door.
function recesses(home,lane,index,[left,top,right,bottom]){
  const [u,v,X,Z,w]=lane,L=hypot(X-u,Z-v)
  if(L<8)return []
  const dx=(X-u)/L,dz=(Z-v)/L
  const local=home.ring.map(([x,z])=>[(x-u)*dx+(z-v)*dz,(x-u)*dz-(z-v)*dx])
  const result=[]
  for(const sign of [-1,1]){
    const samples=[]
    for(let i=0;i<L;i++){
      let nearest=Infinity,edge
      for(const [j,[a,b]] of local.entries()){
        const [c,d]=local[(j+1)%local.length]
        if((a>i)===(c>i))continue
        const dist=sign*(b+(d-b)*(i-a)/(c-a))
        if(dist>1.5&&dist<nearest){nearest=dist;edge=j}
      }
      samples.push({dist:nearest,edge})
    }
    const nx=sign*dz,nz=-sign*dx
    for(let i=3;i<samples.length-3;i++){
      const {dist,edge}=samples[i]
      if(dist>64||dist<samples[i-1].dist||dist<=samples[i+1].dist)continue
      let start=i
      while(start>0&&abs(samples[start-1].dist-dist)<.01)start--
      const middle=(start+i)/2
      let before=Infinity,after=Infinity
      for(let j=1;j<=14;j++){
        before=min(before,samples[start-j]?.dist??Infinity)
        after=min(after,samples[i+j]?.dist??Infinity)
      }
      const lip=max(before,after),depth=dist-lip
      if(depth<2.1||depth<lip*.2)continue
      const center=[u+middle*dx,v+middle*dz]
      const room=(c,n,a,b)=>abs(n)<.00001?Infinity:(c-(n>0?a+.78:b-.78))/n
      const offset=max(0,min(w/2-.65,room(center[0],nx,left,right),room(center[1],nz,top,bottom)))
      const sx=center[0]-nx*offset,sz=center[1]-nz*offset
      result.push({score:31+min(depth,20),sx,sz,x:center[0]+nx*dist,z:center[1]+nz*dist,
        gap:dist+offset,foreground:lip+offset,lane:index,building:home.id,edge,height:home.height||3.2*home.levels,
        witness:'recess',recession:roundMetric(depth)})
    }
  }
  return result
}

// Shortlist reproducible street witnesses from the starter, separately
// from protected locations and arrival. No photograph, access right or
// correspondence between a name and a particular doorway is implied.
export function reviewViews(site,map,pkg,coverage){
  if(site.kind!=='area'||pkg.street?.version!==3||!coverage.inventory)return
  const {houses,lanes}=pkg.street,boxes=houses.map(houseBox)
  const [l,t,r,d]=site.bounds,round=roundMetric
  const candidates=[],keys=value=>new Set(String(value||'').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(q=>q.length>3))
  const wanted=keys(pkg.name)
  for(const item of coverage.inventory){
    if(item.kind!=='building outline'||item.status==='outside / reference only'||item.status==='unverified lookup')continue
    const raw=map.vectors[Number(item.ref.split('/')[1])]
    const points=raw.points||raw.lonLat?.map(p=>local(site.geo,p))
    if(!points?.length||points.length<3)continue
    const holes=raw.holes||raw.innerLonLat?.map(h=>h.map(p=>local(site.geo,p)))||[]
    const contains=touches(houseBox({ring:points,holes},0),0,0,.001)
    const match=[...keys(raw.name||raw.tags?.name)].some(k=>wanted.has(k))
    let distance=Infinity
    for(const [j,[x,z]] of points.entries()){
      const [u,v]=points[(j+1)%points.length],a=x-u,b=z-v
      const f=max(0,min(1,(x*a+z*b)/(a*a+b*b||1)))
      distance=min(distance,hypot(x-f*a,z-f*b))
    }
    const units=(item.parts||[]).filter(q=>q.status==='retained').map(q=>q.house)
    const priority=(match?1000:0)+(contains?700:0)-distance
    candidates.push({feature:item.id,source:item.ref,status:item.status,units,
      basis:match?'name overlap':contains?'contains pin':'nearest outline',metresToWall:round(distance),priority})
  }
  candidates.sort((a,b)=>b.priority-a.priority)
  const suggested=[],occupied=pkg.objects.filter(o=>Object.hasOwn(installed,o.mesh)).map(streetBox)
  // Look back at a frontage from an actual mapped lane. Never move a
  // street, actor, doorway or building to manufacture an inspection shot.
  for(const q of candidates.slice(0,4)){
    const views=[]
    for(const k of q.units){
      const h=houses[k],edges=h.front||h.ring.map((_,i)=>i)
      for(const [i,lane] of lanes.slice(0,12).entries())views.push(...recesses(h,lane,i,site.bounds))
      for(const edge of edges){
        const {x,z,nx,nz,length}=threshold(h.ring,[edge,.5])
        if(length<1.6)continue
        for(const [j,[u,v,X,Z]] of lanes.slice(0,12).entries()){
          const dx=X-u,dz=Z-v,L=hypot(dx,dz)
          const f=max(0,min(1,((x-u)*dx+(z-v)*dz)/(L*L)))
          const sx=u+f*dx,sz=v+f*dz,gap=hypot(sx-x,sz-z)
          if(gap<2.8||gap>66||sx<l+.65||sx>r-.65||sz<t+.65||sz>d-.65)continue
          const face=((sx-x)*nx+(sz-z)*nz)/gap
          if(face<.44||occupied.some(p=>touches(p,sx,sz,.54)))continue
          const score=face*16+min(length,18)*.54-min(18,abs(gap-15))*.4-(j>0?3:0)
          views.push({score,x,z,sx,sz,gap,lane:j,building:h.id,edge,height:h.height||3.2*h.levels})
        }
      }
    }
    let count=0
    for(const v of views.sort((a,b)=>b.score-a.score).slice(0,28)){
      const {x,z,sx,sz,gap,building,edge,lane,height}=v
      if(sx<l+.45||sx>r-.45||sz<t+.45||sz>d-.45||occupied.some(p=>touches(p,sx,sz,.54)))continue
      if(suggested.some(s=>hypot(s.view[0]-sx,s.view[1]-sz)<3.3))continue
      let visible=true
      for(let f=.19;f<gap;f+=.41){
        const a=x+(sx-x)*f/gap,b=z+(sz-z)*f/gap
        if(boxes.some(o=>touches(o,a,b,.035))){visible=false;break}
      }
      if(!visible)continue
      const yaw=Math.atan2(sx-x,sz-z),pitch=min(.57,Math.atan2(max(0,height*.46-1.64),v.foreground||gap))
      suggested.push({feature:q.feature,building,edge,lane,witness:v.witness||'elevation',recession:v.recession,view:[sx,sz,yaw,pitch].map(round),
        cameraLonLat:project(site.geo,[sx,sz]).map(m=>+m.toFixed(7)),bearingDegrees:round((360-yaw*180/Math.PI)%360)})
      if(++count===2)break
    }
  }
  return {candidates:candidates.slice(0,5).map(({priority,...c})=>c),suggested,
    limits:'Candidate IDs only. Unit and edge indices start at zero. Verify subject, visibility, camera and safe footing after editing. Coordinates follow the current mapped lane. Heights are estimates. No photo or proof of a real entrance.',
    commands:suggested.length?'python3 view-draft.py --navigation --only --tag approach '+suggested.map(o=>'--view '+o.view.join(' ')).join(' '):'No clear mapped approach. Inspect the default view and choose a clear point on the real ground.'}
}
