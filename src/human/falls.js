// SPDX-License-Identifier: MIT
// World-axis, metre-scale articulated motion. Only a near, on-screen full
// chassis impact transfers root motion to this solver. Other gameplay keeps
// ownership of navigation, damage, clocks, the roll and player input.
import {Vector3,Matrix4,Quaternion,MathUtils} from 'three'
import {launch,surfaces,chassis,resolve,rebound,stayOnDeck} from './impact.js'
import {renderFall} from './recovery.js'

const {abs,min,max,sin,cos,hypot,sqrt,atan2}=Math
const {clamp}=MathUtils
const V=()=>new Vector3()
const step=1/90
const d=V(),tmp=V(),guide=V(),bias=V(),el=V(),dir=V()
const yaw=new Quaternion(),vertical=new Vector3(0,1,0)

function link(a,b,length,rate=1,minimum=length){
 d.subVectors(b,a)
 const m=d.length()
 if(m<.00001||m>=minimum&&m<=length)return
 const k=(m-(m<minimum?minimum:length))*rate/(m*(a.im+b.im))
 a.addScaledVector(d,k*a.im);b.addScaledVector(d,-k*b.im)
}
function keep(x,base,axis,lo,hi){
 const h=tmp.subVectors(x,base).dot(axis)
 const shift=(clamp(h,lo,hi)-h)/(x.im+base.im)
 x.addScaledVector(axis,shift*x.im)
 base.addScaledVector(axis,-shift*base.im)
}

// Preserve the hinge plane continuously. The bend pole lives in body space,
// with slack for internal/external rotation. A full leg can neither invert
// on extension nor telescope when a foot meets the road.
function hinge(a,b,c,guide,limit,minimum){
 link(a,b,b.len)
 link(b,c,c.len)
 link(a,c,b.len+c.len-.0015,.97,minimum)
 dir.subVectors(c,a)
 const span=dir.length()
 if(span<.001)return
 dir.multiplyScalar(1/span)
 const height=clamp((b.len*b.len-c.len*c.len+span*span)/(2*span),-b.len,b.len)
 const bend=sqrt(max(0,b.len*b.len-height*height))
 guide.addScaledVector(dir,-guide.dot(dir))
 if(guide.lengthSq()<.0001)return
 guide.normalize()
 bias.subVectors(b,a)
 bias.addScaledVector(dir,-bias.dot(dir))
 if(bias.lengthSq()>.0001){
   bias.normalize()
   const along=bias.dot(guide)
   // Keep the unconstrained swing where anatomical. Near an inversion
   // use the body's pole so the limbs cannot switch sides in one tick.
   guide.lerp(bias,clamp((along+.5)*limit+.21,0,1)).normalize()
 }
 el.copy(a).addScaledVector(dir,height).addScaledVector(guide,bend)
 // Share plane correction across the links to avoid creating thrust.
 el.sub(b).clampLength(0,.026)
 const w=.57/(b.im+(a.im+c.im)*.25)
 b.addScaledVector(el,w*b.im)
 a.addScaledVector(el,-w*a.im*.5)
 c.addScaledVector(el,-w*c.im*.5)
 link(a,b,b.len,.94)
 link(b,c,c.len,.98)
}

function basis(r){
 const {left,right,hip,chest,X,Y,Z,H}=r
 X.subVectors(right.arm,left.arm).normalize()
 Y.subVectors(chest,hip).normalize()
 Z.crossVectors(X,Y).normalize()
 X.crossVectors(Y,Z)
 H.subVectors(right.root,left.root)
 H.addScaledVector(Y,-H.dot(Y)).normalize()
 if(H.dot(X)<.74)H.lerp(X,.7).normalize()
}
function midpoint(a,b,m){
 tmp.lerpVectors(a,b,.5).sub(m)
 const k=m.im/(m.im+(a.im+b.im)*.25)
 m.addScaledVector(tmp,k)
 a.addScaledVector(tmp,k-1)
 b.addScaledVector(tmp,k-1)
}
// A corner contact can pull one leg away while the pelvis is still
// turning. Limit *relative* opening from the two hip sockets. A fixed
// world-space foot span would fight the body's turn or flatten a tuck.
function opening(r,a,b,maxSpan){
 d.subVectors(a,r.left.root).sub(b).add(r.right.root)
 const span=d.lengthSq()
 if(span<=maxSpan*maxSpan)return
 d.multiplyScalar((1-maxSpan/sqrt(span))*.87/(a.im+b.im))
 a.addScaledVector(d,-a.im)
 b.addScaledVector(d,b.im)
}
function constrain(r){
 const {X,Y,Z,H,hip,chest,head,limbs,left,right,span,height,neck}=r
 link(hip,chest,height)
 link(left.arm,right.arm,span)
 link(left.root,right.root,r.width)
 midpoint(left.arm,right.arm,chest)
 midpoint(left.root,right.root,hip)
 basis(r)
 link(head,chest,neck)
 link(head,hip,height+neck,.82,height+neck*.91)
 keep(head,chest,X,-.092,.092)
 keep(head,chest,Z,-.11,.145)
 // Connect the hip bar to the shoulder bar with compliant diagonals.
 // This transmits angular momentum while allowing finite spinal twist.
 for(const l of limbs){
   const {s,arm,elbow,hand,root,knee,ankle}=l
   link(arm,hip,l.diag)
   link(root,chest,l.back)
   link(arm,root,l.side+.022,.82,l.side-.013)
   keep(root,hip,X,.68*l.hipX-(s<0?.05:0),.68*l.hipX+(s>0?.05:0))
   keep(knee,root,H,s>0?-.064:-.344,s>0?.344:.064)
   keep(knee,root,Z,-.201,knee.len)
   keep(knee,root,Y,-knee.len,.253)
   link(knee,chest,2,.8,.265)
   link(ankle,hip,2,.72,.24)
   // The shin can trail the thigh but cannot bend through it.
   hinge(root,knee,ankle,guide.copy(Z).addScaledVector(H,s*.19).addScaledVector(Y,.19),.8,.29)
   keep(elbow,arm,X,s>0?-.125:-.35,s>0?.35:.125)
   keep(elbow,arm,Z,-.234,.344)
   link(elbow,chest,2,.72,.196)
   link(elbow,hip,2,.72,.191)
   link(hand,head,2,.77,.166)
   link(hand,chest,2,.77,.191)
   link(hand,hip,2,.78,.198)
   // An abducted arm may rotate freely. The forearm still flexes
   // towards the face, rather than snapping through the upper arm.
   hinge(arm,elbow,hand,guide.copy(Z).negate().addScaledVector(X,.73*s)
      .addScaledVector(Y,-.69),1.26,.162)
 }
 if(r.driven){
   opening(r,left.knee,right.knee,1.54*left.knee.len)
   opening(r,left.ankle,right.ankle,1.59*(left.knee.len+left.ankle.len))
 }
 link(left.knee,right.knee,3,.85,.138)
 link(left.ankle,right.ankle,3,.77,.135)
 link(left.hand,right.hand,3,.8,.076)
}
// Pair constraints only redistribute energy. In free flight, restore the
// integrated centre velocity and discard any spurious rotation added by
// projecting an inverted or overextended joint back into its limits.
const linear=V(),result=V()
function momentum(r,out){
 out.setScalar(0)
 let energy=0
 for(const v of r.nodes){
   out.addScaledVector(v.vel,1/v.im)
   energy+=v.vel.lengthSq()/v.im
 }
 out.multiplyScalar(1/r.mass)
 return max(0,energy/r.mass-out.lengthSq())
}
// One joint follows the arrow. All other joints keep their normal gravity,
// hinge limits and collision response. The actor's navigation sweep owns
// the horizontal flight, never this solver.
function pinJoint(r){
 const {pin,hold}=r
 const {point,dir,normal,progress}=pin
 tmp.lerpVectors(r.origin,point,progress).addScaledVector(dir,-.225*progress)
 tmp.x-=r.ox;tmp.z-=r.oz;tmp.y-=r.oy
 hold.lerp(tmp,.83)
 for(const v of r.nodes){
   d.copy(v);d.x+=r.ox;d.y+=r.oy;d.z+=r.oz
   const gap=d.sub(point).dot(normal)
   if(gap<v.rad)v.addScaledVector(normal,v.rad-gap)
 }
}
function simulate(p,r,dt,boxes){
 surfaces(r,p,boxes)
 r.carry+=min(dt,.067)
 let count=min(6,Math.floor((r.carry+1e-6)/step))
 while(count>0&&!r.settled){
   chassis(r,count--,step)
   for(const v of r.nodes){
     v.prev.copy(v)
     v.vel.multiplyScalar(.998)
     v.vel.y-=9.81*step
     v.addScaledVector(v.vel,step)
     v.contact=v.supported=false;v.touch=null
   }
   const kineticBefore=momentum(r,linear)
   for(let i=0;i<5;i++){
     constrain(r)
     if(r.pin)pinJoint(r)
     resolve(r,i)
   }
   let kinetic=0,surface=false,moving=false
   for(const v of r.nodes){
     if(v.touch)surface=true
     if(v.touch&&v.touch===r.vehicle)moving=true
     rebound(r,v,step)
   }
   const angular=momentum(r,result)
   const transferred=max(0,linear.lengthSq()-result.lengthSq())
   const available=kineticBefore+(moving?.36:surface?.035:0)+transferred*.72
   const factor=min(.996,sqrt(min(available,38)/max(angular,.000001)))
   if(surface){
     const cap=sqrt(linear.lengthSq()+kineticBefore)
     linear.copy(result)
     if(!moving&&linear.lengthSq()>cap*cap)linear.setLength(cap)
   }
   for(const v of r.nodes){
     v.vel.sub(result).multiplyScalar(factor).add(linear)
     kinetic+=v.vel.lengthSq()
   }
   stayOnDeck(r)
   const onGround=r.hip.supported||r.chest.supported||r.head.supported||
     r.left.arm.supported||r.right.arm.supported
   if(onGround)r.grounded++
   if(onGround&&r.age>.34){
     const drag=kinetic<9?.914:.98
     for(const v of r.nodes)v.vel.multiplyScalar(v.supported?drag:.985)
   }
   r.quiet=onGround&&kinetic<.39?r.quiet+1:0
   r.motion=kinetic
   r.carry-=step;r.solveCount++
   if(onGround&&(r.quiet>=12||r.grounded>70&&kinetic<5||r.age>3.7))r.settled=true
   if(r.pin&&r.pin.progress===1&&r.age>2.2)r.settled=true
 }
 basis(r)
 if(r.driven){
   // Track the real pelvis, including rebounds. Do not copy the initial
   // fallback endpoint or inject solved momentum back into the vehicle.
   const x=r.ox+r.hip.x,z=r.oz+r.hip.z
   p.x=x;p.z=z;p.g.position.set(x,p.level||0,z)
 }
}
function start(p,kind){
 const angle=p.angle||0,scale=p.body.scale
 const boost=kind==='bump'?p.tumble||.16:kind==='bike'?.64:
   kind==='fall'&&p.playImpact?.profile.fall?min(.76,p.playImpact.profile.push*.15):0
 const side=kind==='bump'?p.side||1:kind==='bike'?1:p.stance<0?-1:1
 const hit=kind==='bump'&&p.vehicleHit
 const r={kind,angle,age:0,carry:0,settled:false,quiet:0,grounded:0,reflected:0,
   nodes:[],limbs:[],X:V(),Y:V(),Z:V(),H:V(),side,was:0,walls:[],solveCount:0,
   driven:!!hit,hit,ox:hit?p.bx:p.x,oz:hit?p.bz:p.z,oy:p.level||0,segments:[]}
 const mix=kind==='bump'?atan2(p.tx-p.bx,p.tz-p.bz):
   angle+atan2(kind==='bike'?1:.21*side,-1)
 const fx=sin(mix),fz=cos(mix)
 // Read the live scaled joints before the first physics tick.
 p.g.updateWorldMatrix(true,true)
 const inverse=new Matrix4().copy(p.g.matrixWorld).invert()
 yaw.setFromAxisAngle(vertical,angle)
 function particle(joint,y,weight,radius,force,up,drift=0){
   const v=V().set(0,y,0).applyMatrix4(joint.matrixWorld).applyMatrix4(inverse).applyQuaternion(yaw)
   r.nodes.push(v)
   v.im=1/weight;v.rad=radius;v.floor=0;v.n=V()
   v.prev=v.clone();v.exact=V()
   v.vel=new Vector3(fx*force+fz*drift,up,fz*force-fx*drift)
   return v
 }
 const drop=kind==='land'||kind==='down'&&p.fallSpeed
 const s=kind==='down'?1.09:kind==='land'?.54:1
 const lift=drop?-min(8.7,(p.fallSpeed||5.3)*.84):boost?1.14+boost*boost*2.35:0
 p.fallSpeed=0
 const spin=side*(.42+.59*boost)
 const waist=r.hip=particle(p.trunk,0,9,.142,.42*s-boost*1.16,lift)
 const high=p.limbs[0].arm.position.y
 r.chest=particle(p.trunk,high,17,p.festival?.177:.15,2.1*s+boost,lift+.18,-spin)
 r.head=particle(p.trunk,p.head?p.head.position.y+.10:.67,5.25,.126,4.14*s+boost*1.65,lift+.04,-spin*1.56)
 r.neck=r.chest.distanceTo(r.head)
 r.height=r.chest.distanceTo(waist)
 r.segments.push([waist,r.chest,.139])
 for(const l of p.limbs){
   const t=l.s*side
   const root=particle(l.hip,0,3.8,.102,.41*s-boost*1.1,lift+.23*t)
   const arm=particle(l.arm,0,3.8,.093,2.34+boost,lift+.63*t,spin*.12)
   const elbow=particle(l.elbow,0,1.93,.069,.57+boost*.68,lift+t*.47,.35*l.s)
   const hand=particle(l.elbow,-.314,1.09,.046,.16-1.08*boost,lift+1.21+t*.59,.78*l.s)
   const knee=particle(l.knee,0,5.6,.083,-.42-.91*boost,lift-.12+t*.28,.14*l.s)
   const ankle=particle(l.foot,0,2.7,.087,-.36-boost*1.95,lift+.47*t,.32*l.s)
   const hipX=l.hip.position.x*scale.x
   elbow.len=arm.distanceTo(elbow)
   hand.len=elbow.distanceTo(hand)
   knee.len=-l.knee.position.y*scale.y
   ankle.len=-l.foot.position.y*scale.y
   r.limbs.push({s:l.s,j:l,root,hipX,arm,elbow,hand,knee,ankle,back:root.distanceTo(r.chest),
     side:root.distanceTo(arm),diag:arm.distanceTo(waist)})
   r.segments.push([root,knee,.075],[knee,ankle,.055],[arm,elbow,.061],[elbow,hand,.047])
 }
 ;[r.left,r.right]=r.limbs
 r.span=r.left.arm.distanceTo(r.right.arm)
 r.width=r.left.root.distanceTo(r.right.root)
 r.mass=r.nodes.reduce((a,v)=>a+1/v.im,0)
 if(kind==='fall'&&p.playImpact?.pin&&!p.playImpact.pin.released){
   r.pin=p.playImpact.pin
   const at=r.pin.at
   tmp.set(at.x-r.pin.x,at.y-r.oy,at.z-r.pin.z)
   r.hold=r.nodes.reduce((a,b)=>a.distanceToSquared(tmp)<b.distanceToSquared(tmp)?a:b)
   r.origin=r.hold.clone().add(tmp.set(r.pin.x,r.oy,r.pin.z))
 }
 basis(r)
 if(hit)launch(r)
 return r
}

// Budget one pool per game. Four live 90 Hz solves (including a player
// slot), up to six substeps each per frame. Sleepers cost no solver work.
export function falls(boxes){
 let capacity=3,live=0,steps=0
 // An arriving pedestrian earlier in the iteration must not steal an
 // airborne body's slot, even if graphics pressure rises this frame.
 // Tighten admissions immediately. Existing solves finish within the
 // original three NPC maximum. Drop unused reservations after one frame.
 let prior=new Set(),active=new Set()
 function begin(pressure=0){
   capacity=pressure>1?2:3;live=steps=0
   const swap=prior;prior=active;active=swap;active.clear()
   for(const r of prior)if(r.settled)prior.delete(r)
 }
 function apply(p,dt,distance=0,bike=null,landing=null){
   if(p.guest||!p.limbs?.[0]?.foot||!p.trunk)return false
   const hit=p.bump>0&&!p.gentle
   // A 6B roll releases a pursuer's root after the original .62 s.
   // Keep the visual rise moving into that run without delaying pursuit.
   const resume=p.angry&&p.action==='run'&&!p.armed?.gun.visible
   const kind=hit?'bump':bike!=null?'bike':landing!=null?'land':p.action==='fall'||p.action==='down'?p.action:''
   let r=p.ragdoll
   if(r&&(kind&&r.kind!==kind||!kind&&(r.kind!=='bump'||p.action&&!resume||p.guided)||
     hit&&p.bump>r.was+.01||kind==='land'&&landing+.1<r.was||kind==='fall'&&r.was>p.t+.067)){
     r=p.ragdoll=null
   }
   if(!r&&!kind)return false
   if(r?.pin?.released){
     r.pin=null;r.settled=false;r.age=r.quiet=r.grounded=0
   }
   const retained=r&&prior.delete(r)
   if(!r){
     if((distance>24||live+prior.size>=capacity||hit&&(p.bump<.49||p.vehicleHit?.fallback)||
         kind==='fall'&&p.t>.29)&&!p.festival){
       if(hit&&p.vehicleHit)p.vehicleHit.fallback=true
       return false
     }
     r=p.ragdoll=start(p,kind)
   }
   const time=kind==='fall'||kind==='down'?p.t:bike??landing??0
   r.was=hit?p.bump:time
   r.age+=dt
   const fixedRise=r.kind==='bump'&&resume?(r.age-.47)/.48:
     r.kind==='land'?(time-.42)/.58:r.kind==='bike'?(time-.44)/.56:
     r.kind==='fall'&&!p.staysDown?(p.t-1.59)/1.01:0
   if(!r.settled&&fixedRise<=0){
     if((retained||live+prior.size<capacity||p.festival)&&(distance<24||r.solveCount)){
       const old=r.solveCount
       simulate(p,r,dt,boxes)
       steps+=r.solveCount-old
       if(!p.festival&&!r.settled)active.add(r)
       live++
     }else if(!r.solveCount){
       p.ragdoll=null
       return false
     }else r.settled=true
   }
   // Never start unfolding in mid-air simply because the .62 s vehicle
   // debounce has elapsed. End the solve before taking the recovery pose.
   if(r.kind==='bump'&&!r.driven&&r.age>.99)r.settled=true
   if(r.settled&&r.landed==null)r.landed=r.age
   const rise=r.kind==='bump'&&!resume?
     (r.age-max(.86,(r.landed??r.age)+.14))/(r.driven?1.39:1.04):fixedRise
   if(rise>=1){p.ragdoll=null;return false}
   if(rise>0)r.settled=true
   // The feet for the next idle belong under the recovered hips. Never
   // inherit a running gait from a long slide or a turn on the road.
   if(r.driven){
     r.replant=rise<.79
     if(r.replant)p.nwSteps=null
   }
   r.dt=dt
   if(!r.settled&&r.solveCount){
     // The 90 Hz accumulators alternate one and two steps on a 60 Hz
     // screen. Sample the interval between ticks once, for drawing only.
     const f=clamp(r.carry/step,0,1)
     for(const v of r.nodes){v.exact.copy(v);v.lerpVectors(v.prev,v.exact,f)}
     basis(r)
     renderFall(p,r,0)
     for(const v of r.nodes)v.copy(v.exact)
     basis(r)
   }else renderFall(p,r,clamp(rise,0,1))
   return true
 }
 return {begin,apply,get live(){return live},get steps(){return steps}}
}
