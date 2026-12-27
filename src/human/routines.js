// SPDX-License-Identifier: MIT
// These are activities attached to real game objects & places (metres in
// the station frame), not new map features. Street pools use their checked
// endpoints. They do not inherit Central's errands on another pavement.
import {roadAxis} from '../frontage.js'
import {react} from './state.js'
import {hold} from './contact.js'
import {Vector3,BoxGeometry,Mesh,MeshLambertMaterial,Color,Float32BufferAttribute} from 'three'
const {abs,min,max,cos,sin,atan2,hypot,PI}=Math
const distance=(p,q)=>hypot(q.x-p.x,q.z-p.z)
const turn=(p,a,dt)=>{
 const d=atan2(sin(a-p.angle),cos(a-p.angle))
 p.angle+=max(-dt*3.48,min(dt*3.48,d))
 return abs(d)
}
function glance(p,dt,heading,time){
 const k=sin(min(PI,max(0,time)*2.65))*.69
 turn(p,heading+k,dt)
 p.pace=0
}
const handset=new BoxGeometry(.073,.148,.011)
const color=[]
for(let i=0;i<24;i++){
 const c=new Color(i>=20?0x94bfc3:0x242931)
 color.push(c.r,c.g,c.b)
}
handset.setAttribute('color',new Float32BufferAttribute(color,3))
const phoneMaterial=new MeshLambertMaterial({vertexColors:true})
export function putAway(p){
 if(p.phone)p.phone.visible=false
}
const palm=new Vector3()
// Offset knee contacts on the bench, transfer weight onto the elbows and
// support the relaxed hand on a thigh. The seating system owns the root
// placement and the exit path for the entire pose.
function seated(p){
 const time=p.mind.clock
 const lean=.135+.035*sin(time*1.35+p.mind.phase)
 const h=p.body.scale.y
 const k=p.resting.weight**2
 p.trunk.rotation.x+=lean*k
 p.trunk.rotation.z+=.048*k
 p.head.rotation.x-=.106*k
 for(const l of p.limbs){
   const tilt=l.s<0?.16:-.055
   const gap=.91-.37/h-.073-.412*cos(tilt)
   const thigh=-Math.acos(min(1,max(-1,gap/.418)))
   l.hip.rotation.set(l.hip.rotation.x+(thigh-l.hip.rotation.x)*k,l.s*.158*k,0)
   l.knee.rotation.x+=(tilt-thigh-l.knee.rotation.x)*k
   l.foot.rotation.x-=tilt*k
   if((l.s<0&&p.mind.mood==='phone')||p.studyBag&&l.s>0)continue
   palm.set(-l.s*.042,.103,-.063)
   l.knee.localToWorld(palm)
   hold(l,palm,k,.63,-.44)
   l.grip?.(.18*k)
 }
}
export function activityPose(p){
 const m=p.mind
 if(!p.head||p.far||!m||p.guest||p.action||p.flee||p.bump||p.angry||p.chat||p.armed||p.cycle)return
 if(p.resting?.weight>.05)seated(p)
 const t=m.clock-m.since
 if(m.mood==='phone'){
   const k=min(1,max(0,t*2.7),max(0,m.until-m.clock)*3)
   const f=k*k*(3-2*k)
   p.trunk.rotation.x+=(p.resting?.029:.056)*f
   p.head.rotation.x+=.50*f
   p.head.rotation.y-=.151*f
   const l=p.limbs[0]
   l.arm.rotation.set((-.322+.049*sin(t*2.7))*f+(1-f)*l.arm.rotation.x,.35*f,-.128*f)
   l.elbow.rotation.set((-1.98+.081*sin(t*4.2))*f+(1-f)*l.elbow.rotation.x,.29*f,.18*f)
   l.grip?.(.43*f)
   if(!p.phone){
     const prop=new Mesh(handset,phoneMaterial)
     prop.name='Handset'
     prop.position.set(.013,-.356,.033)
     prop.rotation.set(2.62,-.17,.08)
     l.elbow.add(prop)
     p.phone=prop
   }
   p.phone.visible=f>.1
 }else if(p.stopFor&&p.stopFor>0){
   const f=min(1,p.stopFor*2.5)
   p.head.rotation.y+=f*.49*sin(m.clock*2.06+m.phase)
   p.trunk.rotation.y+=f*.16*cos(m.clock*2.06+m.phase)
 }
}
// Local hazard only, using the existing traffic lane velocities and the
// current physical vehicle's vector. The driver and damage rules don't change.
export function approaching(p,fleet,rx=0,rz=0){
 for(const car of fleet){
   if(car.retired||car.wrecked||abs((car.level||0)-(p.level||0))>1.66||
      abs(car.x-p.x)>19||abs(car.z-p.z)>19)continue
   const lane=car.pilot&&car.lane
   const vx=lane?lane.dir.x*lane.velocity:car.vx||cos(car.angle)*(car.speed||0)
   const vz=lane?lane.dir.z*lane.velocity:car.vz||-sin(car.angle)*(car.speed||0)
   if(vx*vx+vz*vz<.075)continue
   const dx=car.x-p.x,dz=car.z-p.z,u=vx-rx,v=vz-rz
   const t=min(1.43,max(0,-(u*dx+v*dz)/(u*u+v*v||1)))
   const w=car.bike?.79:1.55,h=car.bike?1.38:2.86
   if(abs(dx+u*t)<(abs(vx)>abs(vz)?h:w)&&abs(dz+v*t)<(abs(vx)>abs(vz)?w:h))
     return car
 }
}
function idle(p,time){
 p.wait=time;p.pace=0
 if(p.mind?.mood==='rest'&&time>=2.2&&!p.armed&&!p.guest&&!p.dog)react(p,'phone',time-.15)
}
export function pauseAtEnd(p,random){
 const m=p.mind
 const rest=p.armed?.91:!m?.traits?.warmth?1:m.traits.key==='hurried'?.54:1.12
 idle(p,rest*(.86+random()*3.32))
 if(p.armed)p.stopFor=p.wait
}
// A short backward step is always collision-checked, including other feet.
export function attend(p,player,d,dt,crowd,boxes){
 const m=p.mind
 if(!m||p.guest||p.dog||p.armed||p.cycle||p.resting||p.guided||p.ragdoll)return false
 if(m.mood==='avoid'&&m.noticed&&d<2&&d>.01||m.mood==='startled'&&m.clock-m.since<.67){
   const near=m.mood==='avoid',q=near?player:m
   const target=atan2(q.x-p.x,q.z-p.z)
   const ad=turn(p,target,dt)
   p.pace=0
   if(!p.placeActor&&!p.stockRoute&&!p.southRoute&&near&&ad<.39&&d<m.traits.space+.32){
     const a=p.angle
     crowd(p,-sin(a)*dt*.64,-cos(a)*dt*.64,boxes,dt)
     p.angle=a;p.reverse=true
   }
   return true
 }
 if(m.mood==='phone'&&m.noticed&&d<2.1)react(p,'curious',1.14,player.x,player.z)
 return false
}
// Stops sampled against the station pavement. A crossing uses the same
// zebra centres as the road markings and the 6B yielding calculation.
function stops(p){
 const [x,z]=p.home
 if(!p.walker||p.guest||p.dog||p.additional&&p.track)return
 if((x===-17&&z===8)||(x===22&&z===12.4)){
   const a=x===-17?-17:29,c=roadAxis(a)
   return [[a,c-6.2,'look'],[a,c+6.6,'wait'],[a,c+6.2,'look'],[a,c-6.6],[x,z,'wait']]
 }
 if(x===17.6&&z===6.7)return [[14.8,9.1],[-1.42,9.05],[-1.42,5.75],[-1.42,3.54,'station'],[-1.42,6.17],[.12,10.6],[15.3,9.1],[x,z,'wait']]
 if(x===11&&z===7.65)return [[9.52,6.5],[9.5,5.36,'seat'],[12.7,7.88,'wait'],[x,z]]
 if(x===-20.5&&z===11.6)return [[-22.7,8.48,'meet'],[-21.08,9.86],[x,z,'wait']]
 if(x===-35&&z===7)return [[-24.22,8.42,'meet'],[-30.6,7.8],[-35,7,'wait']]
}
export function errand(p,people,boxes,fleet){
 const goals=stops(p)
 if(!goals)return
 return function commute(player,dt,crowd,clear){
   if(!p.routine)p.routine={index:0,stall:0,checks:0,last:0}
   const r=p.routine
   if(r.pause>0){r.pause-=dt;return false}
   const [x,z,task]=goals[r.index],u=x-p.x,v=z-p.z,d=hypot(u,v)
   const zebra=goals[0][2]==='look',lane=zebra&&(r.index===1||r.index===3)
   const next=()=>{r.index=(r.index+1)%goals.length;r.stall=r.checks=0}
   if(d<.125){
     p.pace=0
     if(task==='look'){
       const dir=r.index===0?1:-1
       r.checks+=dt
       glance(p,dt,dir===1?0:PI,r.checks)
       // Look both ways. Moving cars keep priority even if the player
       // has deliberately taken control of the approaching vehicle.
       if(r.checks<1.38||approaching(p,fleet,0,1.42*dir))return true
     }
     if(task==='wait')idle(p,3.22+(p.mind?.phase||0)*.47)
     if(task==='station'){
       p.wait=4.26;p.stopFor=p.wait
     }
     if(task==='seat'){
       const seat=boxes.find(b=>b.kind==='bench'&&b.seat!=null&&!b.broken&&!b.taken&&
         abs(b.x-x)<.26&&abs(b.z-4.5)<.2&&distance(player,b)>2.85)
       if(seat)p.outing={x,z,bench:seat,time:3}
     }
     if(task==='meet'){
       const other=people.find(q=>q!==p&&q.daily&&q.g.visible&&q.commute&&!q.angry&&!q.action&&
         !q.chat&&!q.flee&&!q.bump&&!q.guided&&!q.resting&&!q.cycle&&
         distance(q,p)>1&&distance(q,p)<2.16&&Math.abs(q.z-p.z)<.72)
       if(other&&clear((other.x+p.x)/2,(other.z+p.z)/2,.4,.4)){
         p.chat={with:other,time:6.42,lead:true}
         other.chat={with:p,time:6.42,lead:false}
         if(other.routine)other.routine.index=1
         p.wait=other.wait=0
       }else if((r.checks+=dt)<9.7){turn(p,x< -23?PI*.5:-PI*.5,dt);return true}
     }
     next()
     return true
   }
   if(!lane&&distance(p,player)<1.76&&(p.mind.noticed||distance(p,player)<1.23)){
     turn(p,atan2(player.x-p.x,player.z-p.z),dt);p.pace=0;return true
   }
   const a=atan2(u,v),ad=turn(p,a,dt)
   if(ad>.65){p.pace=0;return true}
   const speed=lane?1.47:p.walkSpeed
   if((r.scan=(r.scan||0)-dt)<=0){
     r.scan=.146
     r.yielding=!!approaching(p,fleet,u*speed/d,v*speed/d)
   }
   if(r.yielding){p.pace=0;return true}
   const ox=p.x,oz=p.z
   const k=min(1,speed*dt/d)
   let dx=u*k,dz=v*k
   // Keep the zebra and stair approaches narrow. Give a blocker a moment
   // before taking a step around them on the same piece of pavement.
   if(r.stall>.42&&(!lane||abs(p.x-x)<.96)){
     const side=sin(r.stall*2.7)>.24?1:-1
     dx+=v*k*side;dz-=u*k*side
   }
   crowd(p,dx,dz,boxes,dt)
   if(hypot(ox-p.x,oz-p.z)<dt*.3)r.stall+=dt
   else r.stall=max(0,r.stall-dt*.24)
   if(r.stall>3.5&&!lane){r.stall=0;r.pause=2.4}
   return true
 }
}
