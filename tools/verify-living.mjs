// SPDX-License-Identifier: MIT
// Geometry/pose/behavior checks. No browser, accounts or simulation FPS claims.
import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {actor,pose,resetActor} from '../src/people.js'
import {social} from '../src/motion.js'
import {bumpPath} from '../src/contacts.js'
import {fieldPose} from '../src/central/field-motion.js'
import {stairs,density} from '../src/crowd.js'
import {accepts,disposition,remember,observe,roleOf} from '../src/human/state.js'
import {falls} from '../src/human/falls.js'
const scene=new Scene
const dt=1/60,{abs,PI,cos,sin,hypot}=Math
const make=(i,x=0,z=0,a=0)=>actor(scene,i,x,z,a)
const player=make(0),student=make(2),arvin=make(5,11,7.65)
const finite=p=>p.body.traverse(j=>{
  if(!j.isMesh)assert([...j.position.toArray(),...j.quaternion.toArray()].every(Number.isFinite))
})
const origin=(j,y=0,z=0)=>j.localToWorld(new Vector3(0,y,z))
assert.equal(roleOf(arvin),'Arvin')
assert.equal(roleOf(player),'player')
for(const p of [player,student,arvin]){
 let slips=0,pins=0,previous=null
 const styles=new Set()
 Object.assign(p,{x:0,z:0,angle:0})
 for(let i=0;i<470;i++){
   const speed=i<32?0:i<149?1.32:i<230?2.89:i<298?4.92:i<408?0:1.04
   if(i>=350&&i<403)p.angle+=.042
   p.t+=dt;p.x+=sin(p.angle)*speed*dt;p.z+=cos(p.angle)*speed*dt
   const x=p.x,z=p.z,yaw=p.angle
   pose(p)
   assert(fieldPose(p,dt,true))
   assert.equal(p.x,x);assert.equal(p.z,z);assert.equal(p.angle,yaw)
   finite(p)
   const q=p.nwSteps
   styles.add(q.mode)
   const f=q.feet.find(f=>f.planted&&f.side===q.support)
   if(f&&previous?.side===f.side&&!f.constrained&&q.mode==='walk'&&q.speed<1.6){
     if(hypot(f.x-previous.x,f.z-previous.z)>.002)slips++
     pins++
   }
   previous=f&&{...f}
 }
 for(const s of ['rest','setoff','walk','jog','run','stop','pivot'])assert(styles.has(s),s)
 assert(pins>62&&slips===0,JSON.stringify({pins,slips}))
 resetActor(p)
 console.log('PASS',roleOf(p),'walk, jog, run, start/stop, pivot, planted samples',pins)
}
{
 let dualHeight=0,contacts=0,misses=0,worst=0
 const p=player
 p.shoeFloor=stairs
 for(let i=0;i<172;i++){
   p.t+=dt;p.x=0;p.z=5.81-i*.017;p.angle=PI;p.level=Math.min(.93,Math.max(0,(5.52-p.z)*.155/.36))
   pose(p);fieldPose(p,dt,true)
   const [a,b]=p.nwSteps.feet
   if(abs(a.floor-b.floor)>.13)dualHeight++
   for(const [j,l] of p.limbs.entries()){
     const f=p.nwSteps.feet[j]
     if(!f.planted||f.constrained)continue
     const foot=origin(l.foot,-.073,f.pitch>=0?.159:-.075)
     const dy=Math.abs(foot.y-(p.level+f.floor))
     worst=Math.max(worst,dy)
     if(dy>.045)misses++
     contacts++
   }
 }
 assert(dualHeight>39&&contacts>85&&misses<contacts/6,JSON.stringify({dualHeight,contacts,misses,worst}))
 console.log('PASS independent station treads',dualHeight,'contact samples',contacts,'outside 45 mm',misses)
 resetActor(p)
 p.shoeFloor=(x,z)=>z*.134
 for(let i=0;i<75;i++){
   p.t+=dt;p.z=i*.016;p.level=p.z*.134
   pose(p);fieldPose(p,dt,true)
 }
 assert(p.nwSteps.feet.some(f=>f.floor>.013))
 for(let n=0;n<80;n++){
   p.t+=dt;pose(p);fieldPose(p,dt,true)
   assert(p.nwSteps.feet.every(f=>abs(f.banking)<.92))
 }
 p.shoeFloor=null
 resetActor(p)
}
const pair=(target=arvin,d=1.6,walls=[],gather=[],extras=[])=>{
 resetActor(player);resetActor(target)
 Object.assign(target,{x:0,z:d,angle:PI})
 const group=social(player,[target,...extras],walls,()=>false,(...args)=>{gather.push(args)},()=>{},()=>.34)
 function tick(){
   group.update(dt,true)
   pose(player);fieldPose(player,dt,!player.action)
   group.pose(dt)
 }
 return {group,tick}
}
{
 const paid=[],{group,tick}=pair(arvin,1.48,[],paid)
 assert(group.start(arvin,true,null))
 for(let i=0;i<132;i++){
   tick()
   if(i!==49)continue
   assert.equal(player.action,'hug')
   assert(abs(arvin.z-.41)<.004)
   for(const [a,b] of [[arvin,player],[player,arvin]]){
     for(const l of a.limbs){
       const end=b.trunk.worldToLocal(origin(l.elbow,-.311))
       assert(end.z<-.048&&end.z>-.285&&abs(end.x)<.21&&end.y>.098&&end.y<.46,JSON.stringify(end))
     }
   }
 }
 assert.equal(paid.length,1);assert.equal(paid[0][0],true)
 assert.equal(disposition(arvin).encounter,'hug')
 player.z=-8
 for(let i=0;i<230;i++)tick()
 player.z=0;arvin.x=0;arvin.z=2.1;arvin.angle=PI
 for(let i=0;i<22;i++)tick()
 assert.equal(arvin.mind.mood,'greet')
 group.reset()
 assert.equal(disposition(arvin).encounter,null)
 console.log('PASS reciprocal hug, wrists around both torsos, greet later, reset')
}
{
 const paid=[],{group,tick}=pair(student,1.58,[],paid)
 assert(group.start(student,false,null))
 let last,ground=false,recovered=false,peak=0,frozen=false,nearest=2
 for(let i=0;i<198;i++){
   tick();finite(student)
   const tip=origin(student.trunk,.665,.022)
   if(i<=16)nearest=Math.min(nearest,tip.distanceTo(origin(player.limbs[0].elbow,-.328)))
   if(last)peak=Math.max(peak,last.distanceTo(tip))
   if(student.ragdoll){
     ground||=tip.y<.248
     frozen||=student.ragdoll.settled
     if(frozen&&tip.y>.66&&tip.y<1.38)recovered=true
     assert(group.impacts.steps<=6)
   }
   last=tip
 }
 assert(ground&&recovered&&frozen&&last.y>1.49&&peak<.25&&nearest<.27,
  JSON.stringify({ground,recovered,frozen,head:last.y,peak,nearest}))
 assert.equal(paid.length,1);assert.equal(paid[0][0],false)
 assert.equal(accepts(student),false)
 assert(group.start(student,true,null))
 assert.equal(student.action,'decline')
 for(let i=0;i<72;i++)tick()
 assert.equal(paid.length,1)
 for(let i=0;i<9;i++)remember(student,'witness')
 assert.equal(disposition(student).history.length,5)
 assert(!accepts(student))
 group.reset()
 assert.equal(accepts(student),true)
 console.log('PASS strike contact, settle, rise, memory, refusal without reward', {peak,nearest})
}
{
 const wall={x:0,z:.7,w:1,d:.21,h:1.86}
 const {group}=pair(arvin,1.45,[wall])
 assert(!group.start(arvin,true,null))
 assert(!group.start(arvin,false,null))
 wall.h=.54;assert(!group.start(arvin,true,null))
 const extra=make(3,0,.94)
 assert(!pair(arvin,1.93,[],[],[extra]).group.start(arvin,true,null))
 console.log('PASS occluded and low-blocked approach rejected')
}

{
 // Rolls and non-chassis impulses retain the .62 s fallback trajectory.
 const car={x:0,z:0,vx:14,vz:0,speed:14,angle:0}
 const group=Array.from({length:6},(_,i)=>make(2+i,.7,i*.18,PI))
 const land=group.map((p,i)=>{
   bumpPath(p,car,i%2?1:-1,()=>true)
   return {x:p.tx,z:p.tz,power:p.tumble}
 })
 const impacts=falls([])
 let maxSteps=0,lo=Infinity,hi=-Infinity,active=0,first=false,low=false,burst=0
 const jump=[]
 const ref=group[0]
 for(let i=0;i<142;i++){
   impacts.begin(0)
   for(const [j,p] of group.entries()){
     p.bump=Math.max(0,p.bump-dt)
     const k=1-(p.bump/.62)**3
     p.x=p.bx+(p.tx-p.bx)*k;p.z=p.bz+(p.tz-p.bz)*k
     p.t+=dt;pose(p)
     const solved=impacts.apply(p,dt,2+j)
     assert.equal(p.x,p.bx+(land[j].x-p.bx)*k);assert.equal(p.z,p.bz+(land[j].z-p.bz)*k)
     if(!solved)continue
     first||=p===ref
     finite(p)
     jump[j]=Math.max(jump[j]||0,p.ragdoll.hip.y)
     low||=p.ragdoll.hip.y<.22
     for(const v of p.ragdoll.nodes)assert(v.y>=v.rad-.0001)
     for(const l of p.ragdoll.limbs){
       const leg=l.ankle.distanceTo(l.knee)
       lo=Math.min(lo,leg/l.ankle.len)
       hi=Math.max(hi,leg/l.ankle.len)
     }
   }
   active=Math.max(active,impacts.live)
   maxSteps=Math.max(maxSteps,impacts.steps)
 }
 assert(first&&low&&jump[0]>1.08&&jump[0]>jump[2],jump)
 assert(lo>.94&&hi<1.05,JSON.stringify({lo,hi}))
 assert(active===3&&maxSteps<=18)
 assert(group.every(p=>!p.ragdoll))
 console.log('PASS six non-chassis contacts, preserved sweeps, bounded solves', {active,maxSteps,lo,hi})
 const b=group[3]
 resetActor(b)
 bumpPath(b,{...car,speed:1,vx:1},1,()=>true)
 assert(b.gentle&&!impacts.apply(b,dt))
 for(let i=0;i<100;i++){
   impacts.begin()
   pose(player)
   impacts.apply(player,dt,0,i<80?i/80:null)
   finite(player)
 }
 assert(!player.ragdoll)
 player.t=0;player.action='down'
 for(let i=0;i<180;i++){
   impacts.begin()
   player.t+=dt;pose(player)
   impacts.apply(player,dt)
 }
 assert(player.ragdoll?.settled&&impacts.steps===0)
 assert(origin(player.trunk,.67).y<.51)
 resetActor(player);assert(!player.ragdoll)
 console.log('PASS glance, bike fall, player down, frozen cost and reset')
}

// Scene-local perception. A visible victim does not identify a hidden
// player. Ignore distant passers-by and people on different decks.
{
 const {neighbours}=await import('../src/human/notice.js')
 const {temperaments}=await import('../src/human/state.js')
 resetActor(player)
 const civilian=(i,x,z,k)=>{
   const p=make(i,x,z,PI)
   p.mind.traits=temperaments[k]
   return p
 }
 const injured=civilian(1,0,1,1),owner=civilian(2,2,2,0),officer=civilian(7,-3,3,2)
 officer.armed={police:true,wait:2}
 const flee=civilian(6,-2,3,5),watch=civilian(4,1,4,2),alert=civilian(9,-1,4,0)
 const balcony=civilian(8,3,1,2),far=civilian(12,-5,34,2),hidden=civilian(11,2,3,2)
 balcony.level=4.3
 const partial=civilian(10,4,2,2)
 const others=[officer,owner,watch,alert,flee,far,hidden,balcony,partial,injured]
 const local=neighbours(player,others,(p,q)=>p!==hidden&&!(p===partial&&q===player),
  ()=>.5,(p,a)=>p.action=a)
 local.incident(injured,owner)
 assert.equal(others.filter(p=>p.angry).length,2)
 assert.equal(disposition(officer).role,'police')
 assert.equal(disposition(officer).response,'respond')
 assert.equal(disposition(owner).response,'defend')
 assert.equal(disposition(watch).response,'watch')
 assert.equal(disposition(alert).response,'alert')
 assert.equal(disposition(flee).response,'flee')
 assert(flee.flee>0&&Number.isFinite(flee.escape))
 assert.equal(disposition(partial).history[0].event,'heard-impact')
 assert(!partial.angry)
 for(const p of [injured,far,balcony,hidden])assert.equal(disposition(p).history.length,0)
 const view=disposition(watch)
 view.history[0].event='unknown'
 assert.equal(disposition(watch).history[0].event,'saw-offence')
 for(let n=0;n<370;n++)observe(watch,player,6.6,dt,()=>true)
 assert.equal(disposition(watch).feeling,'rest')
 remember(watch,'hurt')
 observe(watch,player,2,dt,()=>true)
 assert.equal(disposition(watch).feeling,'avoid')
 assert(!accepts(watch))
 console.log('PASS local witnesses only, owner, patrol, alert, flee, watch, occlusion, memory and recovery')
}
{
 const {lend,clearStreetHistory}=await import('../src/human/identity.js')
 const p=actor(scene,8,2,4,0,null,5),a={},b={}
 const look={...p.identity}
 for(let i=0;i<30;i++){
   p.detail(i%2===0,i%3===0?'portrait':false)
   assert.deepEqual(p.identity,look)
 }
 lend(p,a,null,5,resetActor)
 remember(p,'hurt')
 p.home=[180,361,0]
 lend(p,b,a,5,resetActor)
 assert(!a.actor&&!disposition(p).history.length)
 p.home=[2,4,0]
 lend(p,a,b,5,resetActor)
 assert.equal(disposition(p).encounter,'hurt')
 lend(p,b,a,5,resetActor)
 clearStreetHistory()
 lend(p,a,b,5,resetActor)
 assert.equal(disposition(p).encounter,null)
 console.log('PASS same person at three distances, isolated records on reuse and clear on new life')
}
{
 const {approaching,errand}=await import('../src/human/routines.js')
 const {roadAxis}=await import('../src/frontage.js')
 const m=make(4,-17,8,0),line=roadAxis(-17)
 const moving={x:-22.3,z:line-2.36,pilot:true,lane:{dir:{x:1,z:0},velocity:4.7}}
 m.walker=true
 const cross=errand(m,[m],[],[moving])
 resetActor(player)
 assert(cross)
 m.z=line-6.2
 const walk=(p,dx,dz)=>{p.x+=dx;p.z+=dz}
 // A driver in the adjacent lane gives the curb walker no sweeping
 // contact. A close car cuts across the projected step.
 moving.z=line-4.1
 assert.equal(approaching(m,[moving],0,1.42),moving)
 for(let i=0;i<140;i++)cross(player,dt,walk,()=>true)
 assert.equal(m.routine.index,0)
 assert.equal(m.z,line-6.2)
 moving.level=4
 assert(!approaching(m,[moving],0,1.42))
 moving.level=0
 moving.x=-10
 assert(!approaching(m,[moving],0,1.42))
 for(let i=0;i<650&&m.routine.index<2;i++)cross(player,dt,walk,()=>true)
 assert(m.z>line+5.9&&abs(m.x+17)<.4&&m.routine.index===2&&m.wait>0,JSON.stringify([m.x,m.z,line,m.routine]))
 console.log('PASS wait for crossing traffic, ignore separated deck, cross at marked zebra when clear')
}
{
 const m=make(4),p=make(3,0,2.1,PI)
 let gaze=0
 const {expressionPose,react}=await import('../src/human/state.js')
 p.x=1
 for(let i=0;i<33;i++)observe(m,p,2.3,dt,()=>false)
 assert(!m.mind.noticed)
 for(let i=0;i<42;i++){
   observe(m,p,2.3,dt,()=>true);pose(m);expressionPose(m,dt)
   gaze=Math.max(gaze,m.head.rotation.y)
 }
 assert(m.mind.noticed&&gaze>.22)
 react(m,'pleased',2)
 for(let i=0;i<34;i++){observe(m,p,2.3,dt,()=>true);pose(m);expressionPose(m,dt)}
 const fist=m.limbs[0],mesh=fist.elbow.children.find(o=>o.isMesh)
 const open=mesh.geometry.attributes.position.array.slice()
 fist.grip(1)
 assert(open.some((val,i)=>Math.abs(val-mesh.geometry.attributes.position.array[i])>.015))
 fist.grip(0)
 assert.deepEqual(mesh.geometry.attributes.position.array,open)
 console.log('PASS visible gaze, hidden approach, reversible hand curl')
}
// Check the actual soles and hands, not just the particle contact flags.
// A reclining hip must not lift off the pavement to fit a tucked shin.
for(const p of [student,arvin]){
 const {tick,group}=pair(p,1.73)
 assert(group.start(p,false,null))
 let low=Infinity, lift=0, hands=Infinity, soles=0, early=0, last
 for(let i=0;i<180;i++){
   tick()
   if(!p.ragdoll||p.t<1.46)continue
   const hip=origin(p.trunk)
   if(p.t<1.82)early=Math.max(early,hip.y)
   if(last)lift=Math.max(lift,Math.abs(hip.y-last.y))
   last=hip
   let foot=Infinity
   for(const l of p.limbs){
     hands=Math.min(hands,origin(l.elbow,-.311).y)
     for(const z of [-.066,.138])foot=Math.min(foot,origin(l.foot,-.052,z).y)
   }
   low=Math.min(low,foot)
   if(p.t>1.82)soles=Math.max(soles,foot)
 }
 const show={lift,early,low,hands,soles}
 console.log('Getting up',p.outfit,JSON.stringify(show))
 assert(lift<.079&&early<.301&&low>-.01&&hands>-.01&&soles<.05,JSON.stringify(show))
}
{
 const {routines}=await import('../src/daily.js')
 const occupied=make(5,0,2.27,PI),between=make(6,0,.55)
 const {group}=pair(occupied,2.27,[],[],[between])
 occupied.walker=true
 routines({people:[occupied,between],boxes:[],fleet:[]},{})()
 let reserved=true
 occupied.resting={active:true,reset(){reserved=false}}
 assert(!group.start(occupied,true,null))
 assert(reserved&&occupied.resting&&occupied.z===2.27)
 between.x=6
 assert(group.start(occupied,true,null))
 assert(!reserved&&!occupied.resting&&Math.abs(occupied.z-1.39)<.001)
 group.reset()
 const bike={x:0,z:2.27,angle:PI,rider:occupied}
 occupied.cycle={bike,side:1}
 assert(!group.start(occupied,true,null))
 assert(bike.rider===occupied&&occupied.cycle.bike===bike)
 group.reset()
 console.log('PASS invalid approach preserves both the occupied seat and the cyclist')
}
{
 const {neighbours}=await import('../src/human/notice.js')
 resetActor(player)
 player.z=-9
 const injured=make(1,0,3),witness=make(6,0,0,0)
 const local=neighbours(player,[injured,witness],()=>true,()=>.5,(p,a)=>p.action=a)
 local.incident(injured)
 assert(!witness.angry&&disposition(witness).history[0].event==='heard-impact')
 resetActor(player)
 console.log('PASS witnessing an impact does not identify a source behind the observer')
}
