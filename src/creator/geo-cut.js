// Clipper supplies topology only. Reattach every original WGS84 vertex
// and compute new intersections on the source segments in a canonical
// order. Never round a neighbour to the Builder Kit's local metre grid.
import Clipper from 'clipper-lib'
import {boxOf,compare,disjoint,inBox,nearLon,onSheet,ordered,worldLon} from './geo-ring.js'
const {Clipper:C,ClipType:T,PolyType:P,PolyFillType:F}=Clipper
const scale=1e11
const {abs,min,max}=Math
const tag=p=>p.X+','+p.Y
const point=([x,y])=>({X:Math.round(x*scale),Y:Math.round(y*scale)})
const orient=(a,b)=>compare(a,b)<=0?[a,b]:[b,a]
const segmentOrder=([a,b],[p,q])=>compare(a,p)||compare(b,q)
const lines=(r,o)=>r.map((v,i)=>orient(v,r.at(i-1))).map(([a,b])=>{
  const u=[nearLon(a[0],o),a[1]],v=[nearLon(b[0],o),b[1]]
  return {a:u,b:v,box:boxOf([u,v])}
})
function meet(p,q){
  let a=p.a,b=p.b,c=q.a,d=q.b
  if(segmentOrder([a,b],[c,d])>0)[a,b,c,d]=[c,d,a,b]
  const x=b[0]-a[0],y=b[1]-a[1],u=d[0]-c[0],v=d[1]-c[1],det=x*v-y*u
  if(!det)return
  const t=((c[0]-a[0])*v-(c[1]-a[1])*u)/det
  // Axis-line cuts preserve the coordinate of the straight side as well.
  return [x===0?a[0]:u===0?c[0]:a[0]+x*t,y===0?a[1]:v===0?c[1]:a[1]+y*t]
}
function inside(r,[x,y]){
  let hit=false
  for(let i=0;i<r.length;i++){
    const [u,v]=r[i],[a,b]=r.at(i-1)
    if((v>y)!==(b>y)&&x<u+(y-v)*(a-u)/(b-v))hit=!hit
  }
  return hit
}
const rectangle=([l,b,r,t])=>[[l,b],[l,t],[r,t],[r,b]]
function overlay(subject,cut,op){
  const o=subject[0][0][0]
  const originals=new Map(),edges=[]
  const machine=new C(C.ioStrictlySimple|C.ioPreserveCollinear),result=[]
  function add(r,kind,hole=false){
    const sheet=onSheet(r,o),path=sheet.map(point)
    for(let i=0;i<path.length;i++){
      const key=tag(path[i])
      if(!originals.has(key))originals.set(key,r[i])
    }
    edges.push(...lines(r,o))
    if(C.Orientation(path)===hole)path.reverse()
    machine.AddPath(path,kind,true)
  }
  subject.forEach((r,i)=>add(r,P.ptSubject,i>0))
  cut.forEach(r=>add(r,P.ptClip))
  if(!machine.Execute(op,result,F.pftNonZero,F.pftNonZero))throw Error('Could not resolve the shared map outline.')
  function restore(p){
    const v=originals.get(tag(p))
    if(v)return v
    const guess=[p.X/scale,p.Y/scale]
    // The integer sweep can differ by a few units at a shallow angle.
    // Use only pairs whose actual intersection agrees with that node.
    const box=edges.filter(e=>inBox(guess,e.box,1e-8))
    let best,distance=Infinity
    for(let i=0;i<box.length;i++)for(let j=0;j<i;j++){
      const m=meet(box[i],box[j])
      if(!m||!inBox(m,box[i].box,1e-13)||!inBox(m,box[j].box,1e-13))continue
      const d=max(abs(m[0]-guess[0]),abs(m[1]-guess[1]))
      if(d<distance){distance=d;best=m}
    }
    if(!best||distance>1e-8)throw Error('A geographic crossing needs a more precise reference.')
    return [worldLon(best[0]),best[1]]
  }
  const parts=[],holes=[]
  for(const path of result){
    const ring=ordered(path.map(restore))
    if(C.Orientation(path))parts.push([ring])
    else holes.push(ring)
  }
  for(const h of holes){
    const owner=parts.find(([r])=>inside(onSheet(r,h[0][0]),h[0]))
    if(!owner)throw Error('An enclosed claim could not be separated.')
    owner.push(h)
  }
  return parts
}
export function mergeRings(a,b){
  // Both faces are already planar and clockwise. Cancel their oppositely
  // directed edges without sending any inherited geometry through a second
  // clipping operation. Split a long edge at exact neighbouring T vertices.
  // A single affine kit frame cannot straddle both meridians. Near a
  // pole, grow towards lower latitudes instead of enclosing the pole.
  const sheet=a.concat(b).map(([x])=>nearLon(x,a[0][0]))
  if(Math.max(...sheet)-Math.min(...sheet)>=179)return
  const o=a[0][0],id=p=>tag(point([nearLon(p[0],o),p[1]])),out=new Map()
  function add(p,q){
    const u=id(p),v=id(q)
    if(u===v)return
    if(!out.delete(v+'/'+u))out.set(u+'/'+v,{u,v,p})
  }
  function trace(r,s){
    const other=onSheet(s,o)
    for(let i=0;i<r.length;i++){
      const p=r.at(i-1),q=r[i],x=nearLon(p[0],o),y=p[1],u=nearLon(q[0],o)-x,v=q[1]-y
      const d=u*u+v*v
      const on=[]
      for(let j=0;j<other.length;j++){
        const a=other[j][0]-x,b=other[j][1]-y
        if(abs(a*v-u*b)>2e-13*Math.sqrt(d))continue
        const t=(a*u+b*v)/d
        if(t>0&&t<1)on.push({t,node:s[j]})
      }
      let prev=p
      for(const {node} of on.sort((a,b)=>a.t-b.t)){add(prev,node);prev=node}
      add(prev,q)
    }
  }
  trace(a,b);trace(b,a)
  const next=new Map()
  for(const entry of out.values()){
    if(next.has(entry.u))return
    next.set(entry.u,entry)
  }
  const start=next.keys().next().value
  if(!start)return
  const result=[]
  let k=start
  do{
    const edge=next.get(k)
    if(!edge)return
    result.push(edge.p)
    next.delete(k)
    k=edge.v
  }while(k!==start)
  if(!next.size&&result.length>=3)return ordered(result)
}
// Enclosed holdings are not fillable holes. Partition at a deterministic
// cut through one of them until each free face has a single exterior.
function splitEnclosed(face,depth=0){
  if(face.length===1)return [face[0]]
  if(depth>32)throw Error('Too many enclosed properties in this area.')
  const o=face[0][0][0]
  const [l,b,r,t]=boxOf(onSheet(face[0],o))
  const [x,y,u,v]=boxOf(onSheet(face[1],o))
  const a=(x+u)/2,z=(y+v)/2
  const split=(u-x)/(r-l)>(v-y)/(t-b)?
    [[l-.0001,b-.0001,r+.0001,z],[l-.0001,z,r+.0001,t+.0001]]:
    [[l-.0001,b-.0001,a,t+.0001],[a,b-.0001,r+.0001,t+.0001]]
  return split.flatMap(bounds=>overlay(face,[rectangle(bounds)],T.ctIntersection).flatMap(f=>splitEnclosed(f,depth+1)))
}
export function freeFaces(ring,cuts){
  const o=ring[0][0],bounds=boxOf(onSheet(ring,o))
  const masks=cuts.filter(r=>!disjoint(bounds,boxOf(onSheet(r,o))))
  if(!masks.length)return [ring]
  return overlay([ring],masks,T.ctDifference).flatMap(face=>splitEnclosed(face))
}
// Split oversized source features before they can become a minimum.
// This is independent of tap position and of the +/- control.
export function divideFace(ring,vertical){
  const [l,b,r,t]=boxOf(onSheet(ring,ring[0][0]))
  const x=(l+r)/2,y=(b+t)/2
  const boxes=vertical?[[l-.0001,b-.0001,x,t+.0001],[x,b-.0001,r+.0001,t+.0001]]:
    [[l-.0001,b-.0001,r+.0001,y],[l-.0001,y,r+.0001,t+.0001]]
  return boxes.flatMap(bounds=>overlay([ring],[rectangle(bounds)],T.ctIntersection).map(([r])=>r))
}
