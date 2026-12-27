// SPDX-License-Identifier: MIT
// Test the *rendered* joints and movement. A stored contact flag alone
// cannot demonstrate that the person bounced, settled, or stood up smoothly.
import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {actor,pose,resetActor} from '../src/people.js'
import {bumpPath} from '../src/contacts.js'
import {falls} from '../src/human/falls.js'
import {fieldPose} from '../src/central/field-motion.js'
const {abs,min,max,PI}=Math
const wp=(node,y=0,z=0)=>node.localToWorld(new Vector3(0,y,z))
const scene=new Scene()
const walker=actor(scene,2,0,0,-PI/2)

function run({angle=-PI/2,speed=14,offset=.42,rate=60,wall,post,brake=0}={}){
 const p=walker,dt=1/rate
 resetActor(p)
 Object.assign(p,{x:0,z:offset,angle,t:0,turn:0,pace:0,level:0})
 pose(p)
 const car={x:-2.495,z:0,speed,vx:speed,vz:0,angle:0,length:4.5,width:1.93}
 const solid=wall?{x:wall,z:0,w:.34,d:50,h:4}:post?{x:3,z:1.19,w:.17,d:.17,h:3}:null
 const world=falls(solid?[solid]:[])
 bumpPath(p,car,1,()=>true)
 let last,slide=0,apex=0,hipAtRest,hipMax=-Infinity,reversed=0,ground=0,rise=0
 let settle=0,stand=0,up,arm=0,knee=0,heel=Infinity,step=0,contacts=0,spin=0,down=0
 for(let i=1;i<=rate*6;i++){
   const time=i*dt
   p.t+=dt
   car.vx=car.speed=max(0,speed-time*brake)
   car.x=min(wall?wall-2.42:Infinity,car.x+car.vx*dt)
   p.bump=max(0,p.bump-dt)
   pose(p)
   if(!p.bump)fieldPose(p,dt,true)
   world.begin()
   world.apply(p,dt,1)
   const r=p.ragdoll
   const parts=[wp(p.trunk),wp(p.trunk,.66),...p.limbs.flatMap(l=>[
     wp(l.elbow,-.314),wp(l.foot,-.052,.138),wp(l.foot,-.052,-.066)])]
   assert(parts.every(v=>Number.isFinite(v.lengthSq())))
   const [hip,head]=parts
   if(!r){
     assert(last&&rise&&head.y>1.38)
     assert(parts.every((v,n)=>v.distanceTo(last[n])<.13),'abrupt release to animation')
     stand=time
     break
   }
   assert(r.driven&&world.steps<=6&&world.live<=1)
   for(const v of r.nodes){
     assert(v.y>=v.floor+v.rad-.0001)
     if(v.touch===r.vehicle)contacts++
     if(wall)assert(v.x+v.rad<=wall-.17+.0001,'crossed wall')
   }
   if(!r.plan){
     hipMax=max(hipMax,hip.x)
     reversed=max(reversed,hipMax-hip.x)
     if(!p.bump&&last)slide+=last[0].distanceTo(hip)
     spin=max(spin,abs(hip.x-head.x))
     apex=max(apex,hip.y)
     if(r.grounded)ground||=time
   }
   if(r.settled){
     if(!settle){
       assert(ground&&ground<=time&&hip.y<.34,'settled above street')
       settle=time;hipAtRest=hip.x
     }
     assert(!r.plan||world.steps===0)
   }
   if(r.plan){
     rise||=time
     assert(settle&&time-settle>=.1)
     up=r.plan.supine
     step=max(step,hip.distanceTo(last[0])/dt)
     heel=min(heel,parts[3].y,parts[4].y,parts[6].y,parts[7].y)
   }
   if(hip.y<.26)down+=dt
   if(!r.plan||time-rise<1){
     for(const l of p.limbs){
       const a=-l.elbow.rotation.x,b=l.knee.rotation.x
       assert(a>=-.001&&b>=-.001&&a<2.8&&b<2.65,'hinge inverted')
       arm=max(arm,a);knee=max(knee,b)
     }
   }
   last=parts
 }
 assert(ground&&settle&&rise&&stand&&stand>rise+1.30)
 assert(down>.18&&step<2.3&&heel>-.031,'ground contact and continuous supported rise')
 assert(arm>.53&&knee>.65&&spin>.27,'rigid body')
 resetActor(p)
 assert(!p.ragdoll&&!p.vehicleHit)
 return {apex,hipAtRest,slide,reversed,contacts,stand,up}
}
const front=run({offset:.1}),cross=run({angle:0}),wing=run({offset:1.15})
const slower=run({speed:7,brake:14,offset:.1}),fast=run({offset:.1,rate:30})
assert(front.apex>wing.apex&&front.apex>slower.apex&&front.contacts>0)
assert(front.slide>1&&front.hipAtRest>wing.hipAtRest+1)
assert.notEqual(front.up,cross.up)
assert(abs(fast.apex-front.apex)<.1&&abs(fast.hipAtRest-front.hipAtRest)<.25)
console.log('PASS direct, glancing and braked contact, joint limits, both rises and 30/60 Hz')
const wall=run({wall:5.5,offset:.44}),post=run({post:true})
assert(wall.reversed>.38&&wall.hipAtRest<5)
assert(post.reversed>.17&&post.hipAtRest<3)
console.log('PASS travel away from wall and thin post',wall.reversed,post.reversed)

// Preserve each committed flight across a pressure increase and a change
// of processing order. The fourth impact keeps its cheap existing path.
{
 const pool=falls([])
 const group=Array.from({length:4},(_,i)=>actor(scene,2+i,0,i*3,-PI/2))
 const cars=group.map((p,i)=>({x:-2.495,z:p.z-.15,speed:14,vx:14,vz:0,angle:0,length:4.5,width:1.93}))
 const held=new Map()
 for(let n=0;n<288;n++){
   pool.begin(n<6?0:3)
   const order=n<6?[0,1,2]:[3,2,1,0]
   for(const i of order){
     const p=group[i],m=cars[i]
     if(i===3?n===6:n===0)bumpPath(p,m,1,()=>true)
     m.x+=m.vx/60
     p.bump=max(0,p.bump-1/60)
     p.t+=1/60;pose(p)
     pool.apply(p,1/60,1)
     const r=p.ragdoll
     if(n===0)held.set(i,r)
     if(i===3){assert(!r);continue}
     if(n<36)assert(r===held.get(i)&&r.driven&&!r.settled,'lost an airborne solve')
     if(r?.settled)assert(r.grounded)
     if(r)assert.equal(r,held.get(i))
   }
   assert(pool.live<=3&&pool.steps<=18)
 }
 for(const r of held.values())assert(r.plan&&r.settled)
 assert(group.every(p=>!p.ragdoll))
 console.log('PASS pressure transition, flight reservation, fallback and release')
}
// A single moving chassis contacts two pedestrians at different offsets.
// Measure the actual pose and contact phases rather than prescribing arcs.
{
 const world=falls([])
 const m={x:-2.495,z:0,speed:18,vx:18,vz:0,angle:0,length:4.5,width:1.93}
 const pair=[-.18,.89].map((z,i)=>{
   const p=actor(scene,5+i,0,z,i?-.38*PI:-.5*PI)
   pose(p)
   bumpPath(p,m,Math.sign(z),()=>true)
   return {p,touched:0,heel:0,turn:0,span:0,split:0,down:0,stood:0,top:0}
 })
 const dt=1/60
 for(let n=1;n<=360;n++){
   m.x+=dt*m.speed
   world.begin()
   for(const a of pair){
     const {p}=a
     p.bump=max(0,p.bump-dt)
     p.t+=dt;pose(p)
     if(!p.bump)fieldPose(p,dt,true)
     world.apply(p,dt,1)
     const r=p.ragdoll
     if(!r){a.stood||=n;continue}
     const hip=wp(p.trunk),head=wp(p.trunk,.66)
     if(r.nodes.some(v=>v.touch===r.vehicle))a.touched++
     if(!r.plan){
       a.top=max(a.top,hip.y)
       const feet=p.limbs.map(l=>wp(l.foot))
       const thighs=p.limbs.map(l=>wp(l.knee).sub(wp(l.hip)))
       a.split=max(a.split,thighs[0].angleTo(thighs[1]))
       a.heel=max(a.heel,...feet.map(f=>f.y-head.y))
       a.span=max(a.span,abs(feet[0].y-feet[1].y))
       a.turn=max(a.turn,abs(head.x-hip.x))
     }
     if(r.settled)a.down||=n
   }
   assert(world.live<=2&&world.steps<=4)
 }
 const [centre,edge]=pair
 for(const a of pair){
   assert(a.touched&&a.turn>.48&&a.span>.21&&a.down&&a.stood>a.down+80)
   assert(a.split<2.10,'unnatural split on corner contact')
 }
 assert(centre.heel>.48&&centre.top>edge.top+.22&&centre.touched>edge.touched)
 assert(centre.p.z<0&&edge.p.z>0&&centre.down>edge.down+6)
 console.log('PASS shared chassis, distinct rolls, bounded hip opening and independent landings')
}
