// Work in the same east/south metre frame as the exported game. Only a
// measured edge can close a face. In particular, neither a tile frame nor
// the edge of a search window may become a street.
import {areaOf,edgeDistance} from './contract.js'
import {local,blockLimits} from './site.js'
import {apart,bounds2} from './contours.js'
import {clipped} from './reference.js'
import {planWidth,footStreet} from './street-plan.js'
import {edges} from './block-geometry.js'
const {abs,min,max,round,hypot}=Math
export const cross=(x,z,u,v)=>x*v-u*z
export const along=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
export const span=(a,b)=>hypot(a[0]-b[0],a[1]-b[1])
export const bearing=(x,z)=>abs(x)>abs(z)?(x>0?'east':'west'):(z>0?'south':'north')
export function projection([x,z],[a,b],[u,v]){
  const s=u-a,t=v-b
  return ((x-a)*s+(z-b)*t)/(s*s+t*t||1)
}
export const closest=(a,b,p=[0,0])=>along(a,b,max(0,min(1,projection(p,a,b))))
const padded=([l,t,r,b],d)=>[l-d,t-d,r+d,b+d]
function outline(pts){
  const ring=pts.filter((p,i)=>span(p,pts.at(i-1))>.04)
  if(areaOf(ring)<0)ring.reverse()
  return ring
}
function described(points){
  const ring=outline(points)
  if(ring.length<3||areaOf(ring)<.12)return
  return {ring,edges:edges(ring),box:bounds2(ring),area:areaOf(ring),distance:edgeDistance(ring,0,0)}
}
export function gather(map,geo){
  const roads=[],lots=[],land=[],dividers=[],roadsByName=[]
  // A tiled survey may have less coverage near a pole. Ignore tile seams
  // as dividers and keep the last metres for checking nearby buildings.
  const extent=map.lookup==='openfreemap'&&map.bbox?
    min(490,abs(local(geo,[map.bbox[0],map.bbox[1]])[1])-1):490
  const frame=[-extent,-extent,extent,extent]
  function lines(pts,width,name,kind,closed=false){
    for(let i=closed?0:1;i<pts.length;i++){
      const cut=clipped(pts.at(i-1),pts[i],frame)
      if(!cut||span(...cut)<.14)continue
      const [a,b]=cut
      if(closed&&[0,1].some(k=>abs(a[k])>=extent-.25&&a[k]===b[k]))continue
      const d=hypot(...closest(a,b))
      const q={a,b,d,width,kind,name,box:padded(bounds2(cut),1.5)}
      if(kind==='street'||kind==='path'){
        roads.push(q)
        if(name)roadsByName.push(q)
      }
      dividers.push(q)
    }
  }
  for(const [index,row] of (map.vectors||[]).entries()){
    const points=row.points||row.lonLat?.map(p=>local(geo,p))||[]
    if(points.length<2)continue
    const tags=row.tags||{},kind=row.geometry,n=String(row.name||tags.name||'').trim()
    if(kind==='building outline'){
      const lot=described(points)
      if(lot)lots.push({...lot,index})
      continue
    }
    if(tags.brunnel||Number(tags.layer)||tags.bridge==='yes'||tags.tunnel==='yes')continue
    if(kind==='street centreline'){
      if(['rail','transit'].includes(tags.class)){lines(points,0,n,'barrier');continue}
      const path=footStreet(row)||tags.subclass==='steps'||tags.class==='steps'||row.width<=3.1
      const width=planWidth(row)||(path?2.5:0)
      // Parking aisles, driveways and parallel sidewalks are part of
      // the block. Public routes through a block are legitimate edges.
      if(width&&![tags.service,tags.subclass,tags.footway,tags.cycleway].some(t=>
        ['driveway','parking_aisle','sidewalk','crossing','access'].includes(t)))
        lines(points,min(18,max(1.3,width)),n,path?'path':'street')
      else if(['motorway','trunk'].includes(tags.class))lines(points,0,n,'barrier')
    }else if(kind==='waterway'||kind==='water edge')lines(points,0,n,'water',kind==='water edge')
    else if(kind==='park'||kind==='land use'||kind==='land cover'||kind==='street area'){
      const plot=described(points)
      if(plot&&plot.area>=90&&!apart(frame,plot.box)){
        const park=kind==='park'||['park','garden','grass','recreation_ground','forest','wood','allotments','meadow','farmland','orchard','cemetery','village_green','vineyard'].includes(tags.class)
        land.push({...plot,park,name:n,kind})
        if(park)lines(points,0,n,'land',true)
      }
    }
  }
  for(const ring of map.shore||[])lines(ring,0,'','water',true)
  roads.sort((a,b)=>a.d-b.d)
  roadsByName.sort((a,b)=>(a.d+(a.kind==='path'?6:0))-(b.d+(b.kind==='path'?6:0)))
  land.sort((a,b)=>a.area-b.area)
  dividers.sort((a,b)=>a.d-b.d)
  const name=roadsByName.find(s=>s.d<72)?.name
  return {roads,lots,land,dividers,name,extent:min(extent-.1,blockLimits.extent)}
}
// Connect a survey endpoint to a crossing few decimetres away. Never
// project across parallel lanes, move the source in the kit or close a
// real gap with a line to the outer frame.
function network(dividers){
  const lines=dividers.slice(0,4200),cuts=lines.map(r=>[r.a,r.b])
  const cells=new Map(),nodes=new Map(),links=[]
  for(const [i,row] of lines.entries()){
    const {a,b,box:[l,t,r,h]}=row,x=b[0]-a[0],y=b[1]-a[1],len=hypot(x,y)
    const met=new Set()
    for(let u=Math.floor(l/32);u<=r/32;u++)for(let v=Math.floor(t/32);v<=h/32;v++){
      const key=u+v*64
      let here=cells.get(key)
      if(!here)cells.set(key,here=[])
      for(const j of here){
        if(met.has(j))continue
        met.add(j)
        const other=lines[j]
        if(apart(row.box,other.box))continue
        const {a:p,b:q}=other,U=q[0]-p[0],V=q[1]-p[1],d=cross(x,y,U,V),len2=hypot(U,V)
        if(abs(d)<1e-7){
          for(const [start,end,pts,k] of [[a,b,[p,q],i],[p,q,[a,b],j]])
            for(const w of pts)if(span(closest(start,end,w),w)<.075)cuts[k].push(w)
          continue
        }
        const s=p[0]-a[0],z=p[1]-a[1],f=cross(s,z,U,V)/d,g=cross(s,z,x,y)/d
        const tol=abs(d)/(len*len2)>.28?1.12:.14
        if(f*len< -tol||(f-1)*len>tol||g*len2< -tol||(g-1)*len2>tol)continue
        const pt=along(a,b,f)
        cuts[i].push(pt);cuts[j].push(pt)
      }
      here.push(i)
    }
  }
  function node(p){
    const id=p.map(n=>round(n*10)).join()
    if(!nodes.has(id))nodes.set(id,{p:p.map(n=>round(n*10)/10),next:new Map()})
    return nodes.get(id)
  }
  for(const [i,row] of lines.entries()){
    let prev
    for(const pt of cuts[i].sort((p,q)=>projection(p,row.a,row.b)-projection(q,row.a,row.b))){
      const n=node(pt)
      if(prev&&prev!==n){
        let e=prev.next.get(n)
        if(!e){
          e={a:prev.p,b:n.p,node:n,road:row}
          const rev={a:n.p,b:prev.p,node:prev,road:row,twin:e}
          e.twin=rev;prev.next.set(n,e);n.next.set(prev,rev)
          links.push(e,rev)
        }else if(row.width>e.road.width)e.road=e.twin.road=row
      }
      prev=n
    }
  }
  for(const n of nodes.values()){
    const angle=e=>Math.atan2(e.b[1]-e.a[1],e.b[0]-e.a[0])
    n.order=[...n.next.values()].sort((a,b)=>angle(a)-angle(b))
  }
  // Following the next turn extracts a planar face. Split excursions
  // back to a visited vertex so a dead end never cuts out a fake block.
  const faces=[]
  for(const first of links){
    if(first.seen)continue
    const path=[],index=new Map()
    let e=first
    while(!e.seen){
      e.seen=true
      index.set(e.twin.node,path.length);path.push(e)
      if(index.has(e.node)){
        const loop=path.splice(index.get(e.node))
        for(const q of loop)index.delete(q.twin.node)
        const ring=loop.map(q=>q.a),area=areaOf(ring)
        if(area>=85){
          const face={id:faces.length,ring,loop,area,box:bounds2(ring),distance:edgeDistance(ring,0,0)}
          faces.push(face)
          for(const q of loop)q.face=face
        }
      }
      const order=e.node.order
      e=order.at(order.indexOf(e.twin)-1)
    }
  }
  return {faces:faces.sort((a,b)=>a.area-b.area),links}
}

export function streetNetwork(map,geo){
  const area=gather(map,geo)
  Object.assign(area,network(area.dividers))
  area.partial=area.dividers.length>4200
  return area
}
