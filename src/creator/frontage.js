// A frontage is found only from the selected perimeter. A roof, including
// a wing that wraps around a corner, can never seed a new street search.
import {areaOf,blockIntervals} from './contract.js'
import {overlaps,blockLimits} from './site.js'
import {apart,bounds2} from './contours.js'
import {span,cross,along} from './street-network.js'
import {buffer,joinEdges,relation,normalize,subtract,unite} from './block-geometry.js'
const {abs,min,max,ceil}=Math
const pad=([a,b,c,d],n)=>[a-n,b-n,c+n,d+n]
const shift=([x,z],[dx,dz],d)=>[x+dx*d,z+dz*d]
// Parameter of the first surface along a perpendicular ray. A block edge
// seen in both directions produces two independent rows of street fronts.
function depth([x,z],[nx,nz],[a,b],[u,v]){
  const X=u-a,Z=v-b,k=cross(nx,nz,X,Z)
  if(abs(k)<1e-8)return Infinity
  const t=cross(a-x,b-z,nx,nz)/k
  return t>=-1e-6&&t<=1.000001?cross(a-x,b-z,X,Z)/k:Infinity
}
export function frontage(network,{a,b,road}){
  const roads=[],bands=[],roofs=new Set()
  const run=span(a,b)
  if(!road.width||run<.1)return {roads,bands,roofs}
  const walk=road.width/2+(road.kind==='path'?1.1:2.1)
  roads.push(...buffer([[a,b]],walk,true))
  const normal=[(b[1]-a[1])/run,(a[0]-b[0])/run]
  const reach=road.kind==='path'?32:52
  const box=pad(bounds2([a,b,shift(a,normal,reach),shift(b,normal,reach)]),.4)
  const screens=network.dividers.filter(s=>s!==road&&!apart(s.box,box)&&s.kind!=='land')
  const candidates=network.lots.filter(q=>!apart(q.box,box))
  // Sub-metre spacing also samples narrow fronts on bends. Keep the
  // occupied intervals instead of enveloping a row in a convex hull.
  const n=ceil(run/.86),rays=[],byBuilding=new Map()
  for(let i=0;i<n;i++){
    const p=along(a,b,(i+.5)/n)
    let d=reach,lot=null
    for(const s of screens){
      const h=depth(p,normal,s.a,s.b)
      if(h>(s.kind==='water'||s.kind==='barrier'?.18:road.width/2+.1)&&h<d)d=h
    }
    for(const q of candidates){
      for(const [u,v] of q.edges){
        const h=depth(p,normal,u,v)
        if(h>=0&&h<d){d=h;lot=q}
      }
    }
    let rear=d
    if(lot)for(const [u,v] of lot.edges){
      const h=depth(p,normal,u,v)
      if(h!==Infinity&&h>d)rear=max(rear,h)
    }
    rays.push({d,lot,rear})
    if(lot){
      if(!byBuilding.has(lot))byBuilding.set(lot,{length:0,depth:d})
      const seen=byBuilding.get(lot)
      seen.length+=run/n;seen.depth=min(seen.depth,d)
    }
  }
  // Seeing a back building through an alley is not a second frontage.
  // Stop beyond the near row even on a survey with no parallel service road.
  const near=[...byBuilding.values()].filter(q=>q.length>1.3).map(q=>q.depth).sort((a,b)=>a-b)
  // Back rows can be visible through as many gaps as there are houses.
  // Estimate the front building line from the near quarter of the setbacks.
  const typical=near.length?near[Math.floor((near.length-1)/4)]:reach
  for(const [q,s] of byBuilding){
    if(s.depth>max(typical+11,typical*1.68)&&s.depth>walk+11)continue
    const stretch=q.ring.map(([x,z])=>normal[0]*z-normal[1]*x)
    const exposure=min(3.1,(max(...stretch)-min(...stretch))*.24)
    if(s.length<exposure&&s.depth>walk+7)continue
    roofs.add(q)
  }
  // Join each actual visible interval to the road. Split at discontinuities
  // so a recessed shop or a forecourt doesn't become a long diagonal cut.
  for(let i=0;i<n;){
    const first=rays[i],start=i++
    if(!roofs.has(first.lot))continue
    while(i<n&&rays[i].lot===first.lot&&abs(rays[i].d-rays[i-1].d)<2.4)i++
    const u=along(a,b,start/n),v=along(a,b,i/n)
    bands.push([u,v,shift(v,normal,rays[i-1].d+.56),shift(u,normal,first.d+.56)])
  }
  // Keep the side yards between neighbouring exposed facades together.
  // Terminate at the nearer rear line (or the next actual obstacle).
  // Never span an opening wider than a neighbouring property.
  let previous=-1,cap=Infinity
  for(const [j,ray] of rays.entries()){
    if(!roofs.has(ray.lot)){cap=min(cap,ray.d);continue}
    const left=rays[previous],gap=(j-previous-1)*run/n
    if(previous>=0&&j>previous+1&&left.lot!==ray.lot&&
      gap<=max(byBuilding.get(left.lot).length,byBuilding.get(ray.lot).length)*1.3){
      const rear=min(left.rear,ray.rear,cap-1,typical*2.7)
      if(rear>walk){
        const u=along(a,b,(previous+.2)/n),v=along(a,b,(j+.8)/n)
        bands.push([u,v,shift(v,normal,rear),shift(u,normal,rear)])
      }
    }
    cap=Infinity;previous=j
  }
  return {roads,bands,roofs}
}

export function intact(ring,lots){
  return !lots.some(l=>relation(ring,l)===1)
}

// Separate tiled parts of a continuous roof can share an edge or overlap.
// Coalesce sub-wall gaps which have no decimetre clearance for both the
// game boundary and the wall inset. Don’t hop to a new address across a yard.
function wings(lot,lots){
  if(lot.wings)return lot.wings
  const box=pad(lot.box,.36),connected=[]
  for(const other of lots)if(other!==lot&&!apart(box,other.box)&&
    relation(lot.ring,{...other,box:pad(other.box,.36)},.36))connected.push(other)
  return lot.wings=connected
}
export function enclose(net,parts){
  const bases=[],bands=[],roofs=new Set()
  for(const p of parts){
    bases.push(...p.roads)
    bands.push(...p.bands)
    for(const lot of p.roofs)roofs.add(lot)
  }
  const main=unite(bases)
  if(!main.length)return
  for(const lot of net.lots)if(main.some(r=>relation(r,lot)))roofs.add(lot)
  for(const q of roofs)for(const wing of wings(q,net.lots))roofs.add(wing)
  const plots=[...roofs].map(l=>l.ring)
  // Preserve the recesses of real buildings. Clip a verge back around a
  // separate rear outbuilding, instead of acquiring that second row.
  const shapes=joinEdges([...main,...bands,...buffer(plots,.94)])
  if(shapes.length!==1)return
  const box=pad(bounds2(shapes[0]),2)
  const close=net.lots.filter(q=>!apart(box,q.box))
  const avoid=close.filter(q=>!roofs.has(q)&&relation(shapes[0],q,.25))
  const outside=avoid.filter(q=>relation(shapes[0],q)!==2).map(q=>q.ring)
  const clipped=outside.length?subtract(shapes,buffer(outside,.2)):shapes
  if(clipped.length!==1)return
  for(const tolerance of [.19,.085,.025]){
    const ring=normalize(clipped[0],tolerance)
    if(ring.length<3||!areaOf(ring))continue
    let ok=true
    const inside=[]
    for(const q of close){
      const where=relation(ring,q)
      if(where===1||roofs.has(q)&&where!==2||where===2&&relation(ring,q,.16)!==2){ok=false;break}
      if(where===2)inside.push(q.index)
    }
    if(ok)return {ring,inside}
  }
}

// Shortcuts along the outside of the selection. Join nearby tips across
// a recess only if the removed detour is significant. The endpoints stay
// on measured corners, including on oblique street grids. Work in metres.
function pockets(ring,width){
  const n=ring.length,loop=ring.concat(ring),options=[]
  const turn=([x,z],[a,b],[u,v])=>cross(a-x,b-z,u-x,v-z)
  const tip=ring.map((p,i)=>turn(ring.at(i-1),p,loop[i+1])>0)
  for(let i=0;i<n;i++)if(tip[i]){
    const a=loop[i]
    let length=0
    // Limit work on densely digitised blocks. Later passes can join shorter runs.
    for(let j=i+1;j<min(i+n-1,i+128);j++){
      const b=loop[j],gap=span(a,b)
      length+=span(loop[j-1],b)
      if(length>width*7||gap>width*3)break
      if(j===i+1||!tip[j%n]||gap>width||gap<.15||length-gap<.65)continue
      // A simple street corner is not an inlet. Allow a shallower
      // indentation if both ends continue the same building line.
      if(length<gap*1.48&&(length<gap*1.12||
        abs(turn(a,b,ring.at(i-1)))>gap*span(a,ring.at(i-1))*.36||
        abs(turn(a,b,loop[j+1]))>gap*span(b,loop[j+1])*.36))continue
      const patch=loop.slice(i,j+1)
      if(patch.some(p=>turn(a,b,p)<-.001))continue
      const area=-areaOf(patch)
      if(area>.2&&area<width*width*1.35)options.push({i,j,patch,area,saved:length-gap})
    }
  }
  return options.sort((a,b)=>b.saved-a.saved||a.area-b.area)
}

// Fill only the empty pockets. A waterway, protected open space, rail
// cut or another row of roofs wins over a straighter outline. Shared
// edges stay in place and the new ground belongs to one adjacent chunk.
export function boundFronts(net,rings,width=32){
  let [rim,extra]=unite(rings)
  if(!rim||extra)return rings
  const fixed=net.dividers.filter(s=>s.kind==='water'||s.kind==='barrier')
  const solid=[...net.lots,...net.land.filter(q=>q.park)]
  let budget=areaOf(rim)*.18,answer=rings
  // Closing a comb of small slots can expose the mouth of one larger
  // hooked gap. Recheck the new rim, sharing one budget across passes.
  for(let pass=0;pass<3;pass++){
    const used=new Set(),n=rim.length
    for(const {i,j,patch,area} of pockets(rim,width)){
      if(area>budget||patch.some((_,k)=>i+k<j&&used.has((i+k)%n)))continue
      const box=pad(bounds2(patch),.16)
      if(solid.some(q=>!apart(box,q.box)&&overlaps(patch,q.ring,.15))||
         fixed.some(s=>!apart(box,s.box)&&blockIntervals(patch,s.a,s.b).length))continue
      // Check the actual area gained. Reject chords through another arm
      // or ones that would silently fill an enclosed courtyard.
      const [joined,other]=unite([rim,patch])
      if(other||!joined||abs(areaOf(joined)-areaOf(rim)-area)>.1)continue
      let best,owner=-1,score=0
      for(const [k,r] of answer.entries()){
        if(apart(box,bounds2(r))||areaOf(r)+area>blockLimits.area)continue
        const [combined,split]=rings.length===1?[joined]:unite([r,patch])
        if(!combined||split||abs(areaOf(combined)-areaOf(r)-area)>.1)continue
        const shared=r.length+patch.length-combined.length
        if(shared>score){owner=k;best=combined;score=shared}
      }
      if(!best)continue
      if(answer===rings)answer=rings.slice()
      answer[owner]=best
      rim=joined
      budget-=area
      for(let k=i;k<j;k++)used.add(k%n)
    }
    if(!used.size)break
  }
  return answer
}
