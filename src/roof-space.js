import * as T from 'three'
const {abs,min,max,hypot}=Math

// Index the rendered triangles at a landing, including inside faces of walls.
// A static scene batch can cover several buildings, so a mesh bounding box
// is only a broad-phase test. Slice the actual triangles at walking height.
export function roofSpace(block,site){
 const floors=new Map(),walls=[],p=new T.Vector3(),a=p.clone(),b=p.clone(),c=p.clone()
 const level=site.level
 block.updateWorldMatrix(true,true)
 block.traverseVisible(o=>{
  if(!o.isMesh||o.isInstancedMesh||o.material.visible===false||o.userData.rule)return
  const g=o.geometry,v=g.attributes.position
  if(!g.boundingBox)g.computeBoundingBox()
  const bounds=g.boundingBox.clone().applyMatrix4(o.matrixWorld)
  if(bounds.max.y<level-.1||bounds.distanceToPoint(p.set(site.x,level,site.z))>62)return
  const read=(i,q)=>q.fromBufferAttribute(v,g.index?g.index.getX(i):i).applyMatrix4(o.matrixWorld)
  const count=g.index?.count||v.count
  for(let i=0;i<count;i+=3){
   read(i,a);read(i+1,b);read(i+2,c)
   const lo=min(a.y,b.y,c.y),hi=max(a.y,b.y,c.y)
   if(hi<level-.1||lo>level+30)continue
   if(hi-lo<.02){
    if(hi<level+1.25&&abs(hi-level)>.1)continue
    const key=Math.round(hi*50)/50
    const tri=new T.Triangle(a.clone(),b.clone(),c.clone())
    if(tri.getArea()<.045)continue
    tri.a.y=tri.b.y=tri.c.y=key
    if(!floors.has(key))floors.set(key,[])
    floors.get(key).push(tri)
   }else if(hi>level+.16&&lo<level+1.79){
    const cuts=[max(level+.155,lo+.004),min(level+1.795,hi-.004)]
    for(const y of cuts){
     const points=[]
     const edge=(u,v)=>{
      if((u.y<y)===(v.y<y))return
      const t=(y-u.y)/(v.y-u.y)
      points.push([u.x+t*(v.x-u.x),u.z+t*(v.z-u.z)])
     }
     edge(a,b);edge(b,c);edge(c,a)
     if(points.length===2)walls.push([...points[0],...points[1],hi-level])
    }
   }
  }
 })
 const blocked=(x,z,r=.29,over=0)=>walls.some(([a,b,c,d,h])=>{
   if(h<=over)return false
   if(x<min(a,c)-r||x>max(a,c)+r||z<min(b,d)-r||z>max(b,d)+r)return false
   const u=c-a,v=d-b,k=max(0,min(1,((x-a)*u+(z-b)*v)/(u*u+v*v||1)))
   return (a+u*k-x)**2+(b+v*k-z)**2<r*r
 })
 // Preserve contiguous roof sections that were split into material batches.
 const supports=(x,z)=>{for(const [h,ts] of floors)if(abs(h-level)<.1&&ts.some(t=>t.containsPoint(p.set(x,h,z))))return true;return false}
 // Low parapets can be crossed only with a real deck on the far
 // side. Sample a swept corridor to reject a taller second wall.
 function hop(person,dx,dz,deck){
   const d=hypot(dx,dz)
   if(!d||!blocked(person.x+dx,person.z+dz,.34))return
   let top=.54
   for(let k=.05;k<2.58;k+=.075){
     const x=person.x+k*dx/d,z=person.z+k*dz/d
     if(!deck(x,z)||blocked(x,z,.31,1.35))return
     if(blocked(x,z,.31,.93))top=1.35
     else if(blocked(x,z,.31,.54))top=max(top,.93)
     if(k<.84||blocked(x,z,.37))continue
     if(![-.26,.26].every(u=>[-.26,.26].every(v=>deck(x+u,z+v))))return
     return {x:person.x,z:person.z,dx:x-person.x,dz:z-person.z,top,t:0,duration:.48+.11*k}
   }
 }
 return {blocked,supports,floors,hop}
}

export function routes(block,site,space=roofSpace(block,site)){
 const options=[],ray=new T.Raycaster(),p=new T.Vector3()
 const clear=(a,b)=>{
  const d=b.clone().sub(a)
  ray.far=d.length()-.05;ray.set(a,d.normalize())
  return !ray.intersectObject(block,true).length
 }
 const heights=[...space.floors.keys()].sort((a,b)=>b-a)
 for(const h of heights){
  if(h<=site.level+3)continue
  const ts=space.floors.get(h)
  const supports=(x,z)=>ts.some(t=>t.containsPoint(p.set(x,h,z)))
  let checked=0
  for(const tri of ts){
   if(tri.getArea()<.3)continue
   const {x,z}=tri.getMidpoint(p)
   const d=hypot(x-site.x,z-site.z)
   if(d<2.6||d>34||options.some(a=>hypot(a.x-x,a.z-z)<5.5))continue
   if(![-1.28,0,1.28].every(u=>[-1.28,0,1.28].every(v=>supports(x+u,z+v))))continue
   if(++checked>18)break
   const ux=(x-site.x)/d,uz=(z-site.z)/d
   let lip=0
   while(lip<d-.8&&supports(x-ux*(lip+.12),z-uz*(lip+.12)))lip+=.12
   const edge={x:x-ux*lip,z:z-uz*lip}
   const level=h+.055
   const launch=Math.max(.82,d-lip-.85)
   let base
   for(let l=launch;l>=.8;l-=.22){
    const xx=site.x+ux*l,zz=site.z+uz*l
    if(site.supports&&!site.supports(xx,zz)||space.blocked(xx,zz,.42))continue
    const start=new T.Vector3(xx,site.level+1.04,zz)
    const apex=new T.Vector3(xx,level+2,zz),end=new T.Vector3(x,level+.08,z)
    if(!clear(start,apex)||!clear(apex,end.clone().setY(level+2))||!clear(end,end.clone().setY(level+2)))break
    base={x:xx,z:zz};break
   }
   if(!base)continue
   options.push({x,z,level,supports,yaw:Math.atan2(-ux,-uz),edge,base})
   if(options.length>=16)return options
  }
 }
 return options
}
