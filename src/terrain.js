import * as T from 'three'
import {railIndex} from './parapets.js'
const {abs,hypot,min,max,floor}=Math

// Index the actual world triangles, irrespective of how a package batched
// them. A query touches just the bins under the player's feet and shoulders.
export function terrain(block,boxes=[]){
 const bins=new Map(),a=new T.Vector3(),b=a.clone(),c=a.clone(),p=a.clone()
 const cell=x=>floor(x/4),key=(i,j)=>i*100000+j
 const rails=railIndex()
 let dirty=true
 function build(){
  bins.clear();rails.clear();dirty=false
  // Movable props have their own collision proxies. Indexing the baked
  // triangles as well would leave a ghost barrier when a prop is removed.
  const movable=new Map()
  for(const b of boxes){
   const parts=b.parts||b.pane
   if(!Array.isArray(parts))continue
   for(const {attr,offset,src} of parts){
    if(!attr||!src)continue
    if(!movable.has(attr))movable.set(attr,new Uint8Array(attr.count))
    movable.get(attr).fill(1,offset,offset+src.length/3)
   }
  }
  block.updateWorldMatrix(true,true)
  for(const root of block.children)root.traverseVisible(o=>{
   if(!o.isMesh||o.isInstancedMesh||o.userData.rule||o.material.visible===false||o.userData.vehicle)return
   const g=o.geometry,v=g.attributes.position
   const skip=movable.get(v)
   const read=(i,q)=>q.fromBufferAttribute(v,g.index?g.index.getX(i):i).applyMatrix4(o.matrixWorld)
   for(let i=0,n=g.index?.count||v.count;i<n;i+=3){
    if(skip?.[g.index?g.index.getX(i):i])continue
    read(i,a);read(i+1,b);read(i+2,c)
    const hi=max(a.y,b.y,c.y),lo=min(a.y,b.y,c.y)
    if(hi<.095)continue
    const l=min(a.x,b.x,c.x),r=max(a.x,b.x,c.x),t=min(a.z,b.z,c.z),d=max(a.z,b.z,c.z)
    const flat=hi-lo<.018
    const fine=o.userData.packageSurface
    if(flat&&hi>1.91&&max(r-l,d-t)>.39&&(b.x-a.x)*(c.z-a.z)-(c.x-a.x)*(b.z-a.z)<0)
      rails.cap(a,b,c,hi)
    if(!fine&&(flat?(min(r-l,d-t)<.23||abs((b.x-a.x)*(c.z-a.z)-(c.x-a.x)*(b.z-a.z))<.105):
      (hi-lo<.2||max(r-l,d-t)<.43)))continue
    const tri=new T.Triangle(a.clone(),b.clone(),c.clone())
    // Project roof triangles onto XZ. Remember the original plane for
    // height interpolation on both sides of ridges, including hipped ends.
    const det=(b.x-a.x)*(c.z-a.z)-(c.x-a.x)*(b.z-a.z)
    const walk=!flat&&hi>2&&abs(det)>(fine?.000001:.095)&&abs(tri.getNormal(p).y)>.405
    const part={hi,lo,tri,det,walk}
    for(let u=cell(l);u<=cell(r);u++)for(let v=cell(t);v<=cell(d);v++){
     const k=key(u,v)
     if(!bins.has(k))bins.set(k,{tops:[],faces:[],slopes:[]})
     bins.get(k)[flat?'tops':walk?'slopes':'faces'].push(part)
    }
   }
  })
 }
 function height(x,z,limit){
  if(dirty)build()
  let h=0
  for(const f of bins.get(key(cell(x),cell(z)))?.tops||[])
   if(f.hi>h&&f.hi<=limit+.001&&f.tri.containsPoint(p.set(x,f.hi,z)))h=f.hi
  return h
 }
 function roofAt(x,z,limit){
  let h=height(x,z,limit)
  for(const f of bins.get(key(cell(x),cell(z)))?.slopes||[]){
   if(f.hi<h||f.lo>limit)continue
   const {a,b,c}=f.tri,u=((x-a.x)*(c.z-a.z)-(z-a.z)*(c.x-a.x))/f.det
   const v=((z-a.z)*(b.x-a.x)-(x-a.x)*(b.z-a.z))/f.det
   if(u<-.00001||v<-.00001||u+v>1.00001)continue
   const y=a.y+(b.y-a.y)*u+(c.y-a.y)*v
   if(y<=limit+.001)h=max(y,h)
  }
  return h
 }
 // A roof may have an internal ceiling or a second mass below it.
 // Use the exposed surface at the feet, never the buried slab.
 function tread(x,z,level,reach=.45){
  const h=roofAt(x,z,level+reach)
  return h>1.7&&h+.055>=level-reach?h+.055:null
 }
 function room(x,z,h){
  if(solid(x,z,h,.22)||roofAt(x,z,h+1.79)>h+.28)return false
  return [-.23,.23].every(u=>[-.23,.23].every(v=>tread(x+u,z+v,h,.58)!=null))
 }
 function climb(p,dx,dz,maxRise=3){
  const d=hypot(dx,dz)
  if(!d)return
  const ux=dx/d,uz=dz/d,yaw=Math.atan2(-ux,-uz),tall=maxRise>3
  const pos=k=>({x:p.x+k*ux,z:p.z+k*uz})
  const start=p.level
  let edge
  for(let k=.05;k<=(tall?5.5:1.75);k+=tall?.17:.065){
   const {x,z}=pos(k),h=roofAt(x,z,start+maxRise)+.055
   if(h-start<.245)continue
   if(!edge){
    if(k>(tall?3.9:d+.56))return
    if(h-start<k*1.38+.12&&!solid(x,z,start,.15,true))continue
    edge={x,z,h}
   }
   if(tall&&edge.h-start<=3.01)return
   if(h-start>maxRise+.001||!room(x,z,h)||hypot(x-edge.x,z-edge.z)<.225)continue
   let clear=true
   for(let l=0;l<=k;l+=.115){
    const sample=pos(l)
    if(solid(sample.x,sample.z,h,.155)||roofAt(sample.x,sample.z,h+1.7)>h+.21){clear=false;break}
   }
   if(!clear||solid(p.x,p.z,start,.1,false,h-start+1.62))continue
   return {x,z,level:h,yaw,edge,base:{x:p.x,z:p.z},supports:(u,v)=>tread(u,v,h,.55)!=null}
  }
 }
 const q=new T.Vector3()
 function solid(x,z,level,r=.26,structural=false,head=1.77){
  if(dirty)build()
  for(let i=cell(x-r);i<=cell(x+r);i++)for(let j=cell(z-r);j<=cell(z+r);j++){
   const bin=bins.get(key(i,j))
   if(!bin)continue
   for(const f of bin.faces){
    if(f.hi<=level+.18||f.lo>=level+head||structural&&(f.hi<level+.26||f.lo>level+.48))continue
    for(const y of [max(f.lo,level+.18),min(f.hi,level+head)]){
     f.tri.closestPointToPoint(p.set(x,y,z),q)
     if(q.y>=level+.175&&p.distanceToSquared(q)<r*r)return true
    }
   }
   if(!structural)for(const f of bin.tops)if(f.hi>level+.18&&f.hi<level+head&&f.tri.containsPoint(p.set(x,f.hi,z)))return true
  }
  return false
 }
 function ledge(person,dx,dz,allow){
  const n=hypot(dx,dz)
  if(n<.0001)return
  const ux=dx/n,uz=dz/n,base=person.level||0
  const at=k=>[person.x+k*ux,person.z+k*uz]
  // There must be a riser close to us, a reachable lip, clearance the
  // whole way across and enough room for both feet beyond that lip.
  let edge=0
  for(let k=.05;k<=1.28;k+=.065){
   const [x,z]=at(k),h=height(x,z,base+3)
   if(h<=base+(person.rooftop?.145:.21))continue
   if(!edge&&h-base>1.91&&!solid(x,z,base,.16))continue
   if(!edge)edge=k
   if(edge>n+.46)return
   if(!allow(x,z,h)||solid(x,z,h,.28))continue
   if(![-.2,.2].every(u=>[-.2,.2].every(v=>abs(height(x+u,z+v,h+.07)-h)<.08)))continue
   let clear=true
   for(let s=0;s<=k;s+=.103){
    const [u,v]=at(s)
    if(!allow(u,v,h)||solid(u,v,h,.21)){clear=false;break}
   }
   if(!clear)continue
   if(solid(person.x,person.z,base,.12,false,h-base+1.65))return
   return {x,z,level:h,yaw:Math.atan2(-ux,-uz),supports:(u,v)=>abs(height(u,v,h+.12)-h)<.13}
  }
 }
 // Find a nearby clear shoulder position when a landing or package seam
 // leaves the avatar wedged. Never cross a wall to reach another roof.
 function unstick(person,dx,dz,blocked){
  const dir=Math.atan2(dx,dz)
  const wedged=solid(person.x,person.z,person.level,.19)||blocked(person.x,person.z)
  for(const distance of [.24,.42,.66,.9,1.12]){
   for(let j=0;j<20;j++){
    const a=dir+Math.ceil(j/2)*(j%2?-1:1)*Math.PI/10
    const ux=Math.sin(a),uz=Math.cos(a)
    if(!wedged&&dx*ux+dz*uz<.02*Math.hypot(dx,dz))continue
    let h=person.level,clear=true
    for(let i=1,n=Math.ceil(distance/.045);i<=n;i++){
     const x=person.x+i*distance*ux/n,z=person.z+i*distance*uz/n
     h=tread(x,z,h,.24)
     if(h===null||blocked(x,z)||solid(x,z,h,.036)){clear=false;break}
    }
    const x=person.x+distance*ux,z=person.z+distance*uz
    if(clear&&!solid(x,z,h,.235)&&room(x,z,h))return {x,z,level:h}
   }
  }
 }
 const ray=new T.Ray(),hit=new T.Vector3(),tested=new Set()
 function protect(x,y,z,camera){
  if(dirty)build()
  ray.origin.set(x,y,z)
  ray.direction.copy(camera).sub(ray.origin)
  const length=ray.direction.length()
  if(length<.1)return
  ray.direction.normalize()
  let limit=length
  tested.clear()
  const dx=ray.direction.x,dz=ray.direction.z
  for(let t=0;t<=limit+1;t++){
   const u=x+dx*t,v=z+dz*t
   for(let i=cell(u-.58);i<=cell(u+.58);i++)for(let j=cell(v-.58);j<=cell(v+.58);j++){
    const bin=bins.get(key(i,j))
    if(!bin||tested.has(bin))continue
    tested.add(bin)
    for(const list of [bin.faces,bin.slopes,bin.tops])for(const f of list){
     if(f.lo>max(y,camera.y)||f.hi<min(y,camera.y))continue
     const {a,b,c}=f.tri
     if(ray.intersectTriangle(a,b,c,false,hit)){
       const d=hit.distanceTo(ray.origin)
       if(d>.018)limit=min(limit,max(.025,d-.26))
     }
    }
   }
  }
  if(limit<length)ray.at(limit,camera)
 }
 function rail(p,ux,uz,reach){
  if(dirty)build()
  return rails.hit(p,ux,uz,reach)
 }
 return {unstick,protect,height,solid,ledge,roofAt,tread,room,climb,rail,invalidate(){dirty=true}}
}
