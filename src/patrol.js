import * as T from 'three'
import {dressOfficer} from './polis.js'
import {roadAxis} from './frontage.js'
import {actor} from './people.js'
import {intersects} from './layout.js'
const range=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)

function equip(p,police,male){

 function block(parent,x,y,z,w,h,d,color,geom){
  const m=new T.Mesh(geom||new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color}))
  parent.add(m);m.position.set(x,y,z);return m
 }
 if(police)dressOfficer(p,male)
 const gun=new T.Group()
 p.limbs[0].elbow.add(gun);gun.position.y=-.34;gun.visible=false
 block(gun,0,-.061,.044,.036,.213,.042,0x1d2128)
 block(gun,0,0,0,.035,.054,.107,0x23252b)
 const spark=block(gun,0,-.197,.044,.05,.106,.045,0xffd064)
 spark.material.emissive.set(0xff9122)
 p.armed={gun,spark,wait:0,police}
}

// Walk a clear tangent beside each fixture. Recycle only distant, idle walkers.
export function patrols({scene,people,boxes},player){
 const walkers=[6,7,9,8].map((id,i)=>{
  const p=actor(scene,id,-400-i,300,0)
  Object.assign(p,{walker:true,additional:true,direction:1,initialDirection:1,route:2})
  if(i<3)equip(p,i<2,i===1)
  people.push(p)
  return p
 })
 // Compare the entire path to active lanes, including the other end.
 let aisle
 function free(q,p){
  // Keep the short handoff and boarding lane clear. Patrols still spawn
  // with the same head count, on the next valid tangent to a fixture.
  if(aisle){
    // In Malmö the meeting extends west along one straight sidewalk.
    const x=Math.max(aisle.startX??aisle.x,Math.min(q.x,aisle.x))
    if(Math.hypot(q.x-x,q.z-aisle.z)<3.54)return false
  }
  if(range(q,player)<1.02)return false
  if(q.x>-53&&q.x<102&&Math.abs(q.z-roadAxis(q.x))<6.2)return false
  if(q.z>-35&&q.z<28&&q.x>106&&q.x<121)return false
  for(const other of people){
   if(other===p||other.hidden||Math.abs(other.level||0)>.7)continue
   if(range(q,other)<.84)return false
   if(!other.walker||other.action)continue
   const x=other.home?.[0],z=other.home?.[1],r=other.route||0
   const [a,b]=other.track||(other.walkZ?[{x,z:z-r},{x,z:z+r}]:[{x:x-r,z},{x:x+r,z}])
   const dx=b.x-a.x,dz=b.z-a.z
   const t=Math.min(1,Math.max(0,((q.x-a.x)*dx+(q.z-a.z)*dz)/(dx*dx+dz*dz||1)))
   if(Math.hypot(q.x-a.x-dx*t,q.z-a.z-dz*t)<.85)return false
  }
  return true
 }
 let next=0
 function plan(b,p){
  // The longest tangent ends less than 12 m from the fixture. A 14 m
  // broad phase also covers the walker and the vehicle clearance margin.
  const extent={x:b.x,z:b.z,w:28,d:28}
  const local=boxes.filter(o=>!o.broken&&intersects(extent,o))
  for(const r of [1.32,1.96,2.38,.96])for(const i of [3,9,0,6,2,8,1,7,4,10,5,11]){
   const a=i*Math.PI/6,dx=Math.cos(a),dz=Math.sin(a)
   const path=t=>({x:b.x+r*dx-t*dz,z:b.z+r*dz+t*dx,w:.72,d:.72})
   const check=[-1.26,-.84,-.42,0,.42,.84,1.26].map(path)
   if(check.some(q=>!free(q,p))||local.some(o=>check.some(q=>intersects(o.vehicle?{...q,w:1.04,d:1.04}:q,o))))continue
   // Grow a shared walking corridor along the pavement. Score both
   // ends so a walker passes several objects before reversing.
   const ends=[-1,1].map(side=>{
     let t=1.26
     while(t<11){
       const q=path((t+.45)*side)
       if(!free(q,p)||local.some(o=>intersects(q,o)))break
       t+=.45
     }
     return path(t*side)
   })
   if(range(...ends)>=8)return ends
  }
 }
 return (dt,reserved)=>{
  if((next-=dt)>0)return
  aisle=reserved
  next=.45
  const nearby=boxes.filter(b=>!b.broken&&(b.kind==='bollard'||b.kind==='lamp'||b.post)&&range(b,player)<33)
    .sort((a,b)=>range(a,player)-range(b,player))
  const taken=new Set(walkers.map(w=>w.fixture))
  for(const p of walkers){
   if(p.guided||p.action||p.angry||p.bump||p.flee>0||p.resting||p.chat||p.outing||p.cycle||p.fixture&&range(p,player)<45)continue
   let path
   const b=nearby.find(o=>![...taken].some(old=>old&&range(old,o)<12)&&(path=plan(o,p)))
   if(!b)continue
   taken.add(b);p.fixture=b;p.track=path;p.dest=1
   const [a,c]=path,f=.25+Math.random()*.5
   const x=a.x+(c.x-a.x)*f,z=a.z+(c.z-a.z)*f
   Object.assign(p,{x,z,home:[x,z,0]})
  }
 }
}
