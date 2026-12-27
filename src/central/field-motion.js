// SPDX-License-Identifier: MIT
// Original, root-free locomotion clips. Joystick/navigation own x, z, speed,
// heading and collisions. This module writes only the local visual rig.
import {Euler,Quaternion} from 'three'
import keys from './locomotion.json' with {type:'json'}
import {solveLeg} from '../pedestrian-study.js'
const {cos,sin,atan2,min,max,abs,hypot,sqrt,PI}=Math
const bounded=(x,a=0,b=1)=>max(a,min(x,b))
const turn=x=>atan2(sin(x),cos(x))
const fade=(x,a=0,b=1)=>{const u=bounded((x-a)/(b-a));return u*u*(3-2*u)}
const mix=(x,y,k)=>x+(y-x)*k
function sample(clip,u,c){
  // Nonuniform Hermite interpolation with monotone interior slopes.
  let j=0
  while(j+2<clip.length&&clip[j+1][0]<u)j++
  const l=clip[max(0,j-1)],a=clip[j],b=clip[j+1],r=clip[min(clip.length-1,j+2)]
  const dt=b[0]-a[0],x=bounded((u-a[0])/dt),y=1-x
  for(let i=1;i<a.length;i++){
    const v=b[i]-a[i]
    const m=(a[i]-l[i])*v>0?(b[i]-l[i])*dt/(b[0]-l[0]):0
    const n=(r[i]-b[i])*v>0?(r[i]-a[i])*dt/(r[0]-a[0]):0
    c[i]=mix(a[i],b[i],x*x*(3-2*x))+x*y*(m*y-n*x)
  }
  return c
}
const look=new Euler(),ankle=new Quaternion()
function goal(p,h,s,across,ahead,out){
  const c=cos(h),z=sin(h)
  out.x=p.x+across*s*c+ahead*z
  out.z=p.z-across*s*z+ahead*c
  out.yaw=h+s*.063
  return out
}
// Aim a landing at the middle of the coming stance. Advance around the
// bend with the hips, so the inside foot takes the shorter arc.
function landing(p,q,s,width,reach,out){
  if(!q.bend)return goal(p,p.angle,s,width,reach,out)
  const d=reach*q.progress
  const a=bounded(q.yawRate*abs(d)/max(.4,q.speed),-.55,.55)
  const x=s*width*cos(a)+d*sin(a*.5)
  const z=d*(1-a*a/6)-s*width*sin(a)
  goal(p,p.angle,s,max(.075,x*s),z,out)
  out.yaw+=a
  return out
}
function remember(f){
 f.fromX=f.x;f.fromZ=f.z;f.fromA=f.yaw;f.fromH=f.height;f.fromP=f.pitch
}
function swing(f,to,u,lift,pitch){
 const a=fade(u)
 f.x=mix(f.fromX,to.x,a);f.z=mix(f.fromZ,to.z,a)
 f.yaw=f.fromA+turn(to.yaw-f.fromA)*a
 f.height=lift
 f.pitch=pitch
 f.planted=false
}
function setup(p){
 const traits=p.mind?.traits
 const rest=traits?.rest||p.stance
 const width=(p.nwField==='walker'?.105:.119)+.018*rest+.008*cos(p.outfit)
 const relaxedToe=.066+.046*sin(p.outfit*2.83+.58)
 const tempo=(traits?.stride||1)*bounded(p.body.scale.y,.92,1.08)
 const feet=p.limbs.map(l=>{
   const f=goal(p,p.angle,l.s,width,l.s*relaxedToe,{side:l.s,height:0,pitch:0,planted:true})
   remember(f);return f
 })
 return {x:p.x,z:p.z,heading:p.angle,width,relaxedToe,feet,goal:{},support:1,tempo,
  offset:p.mind?.phase||0,restBias:rest,armStyle:traits?.swing||1,effort:0,carry:0,
  c:new Float64Array(11),jog:new Float64Array(11),start:new Float64Array(7),stop:new Float64Array(7),
  pivot:new Float64Array(7),rest:new Float64Array(7),speed:0,travel:0,beat:0,weight:0,
  bodyRoll:0,yawRate:0,pitch:0,arms:0,elbow:.29,twist:0,hip:0,run:0,drop:.02,
  active:false,stopTime:1,t:0,walkTime:0,mode:'rest',events:0,steps:0}
}
export function clearPose(p){
  // Remove only offsets which the stock action solver does not overwrite.
  p.body.position.x=0
  p.body.position.z=0
  p.body.rotation.y=0
  p.trunk.position.x=p.trunk.position.z=0
  for(const l of p.limbs){
    l.hip.position.z=0
    l.foot.rotation.y=l.foot.rotation.z=0
    l.knee.rotation.y=l.knee.rotation.z=0
  }
  p.nwPose=false
}
function settle(p,q,dt){
  if(q.active){
    q.active=false;q.stopTime=0
    q.endDrop=q.actualDrop||q.drop;q.endArm=q.arms;q.endPitch=q.pitch;q.endWeight=q.weight
    q.endTwist=q.twist;q.endElbow=q.elbow;q.endHip=q.hip
    for(const f of q.feet)remember(f)
  }
  q.stopTime=min(1,q.stopTime+dt/.43)
  const t=q.stopTime, stop=sample(keys.stop,t,q.stop)
  const rest=sample(keys.rest,((q.t+.7*p.stance+7)%4.6)/4.6,q.rest)
  const w=stop[4]
  q.mode=t<1?'stop':'rest'
  // Collect the swinging foot first. The loaded foot stays locked until
  // weight has moved onto it. When necessary take a second small step.
  for(const f of q.feet){
    const first=f.side!==q.support
    const u=t>=1?1:first?bounded(t/.56):bounded((t-.56)/.44)
    const to=goal(p,p.angle,f.side,q.width,q.relaxedToe*f.side,q.goal)
    const distance=hypot(to.x-f.fromX,to.z-f.fromZ)
    const k=bounded(distance/.34)
    if(u>0){
      const lift=f.fromH*(1-fade(u))+.069*k*sin(PI*u)**2
      swing(f,to,u,lift,mix(f.fromP,0,fade(u))+.13*k*sin(2*PI*u))
      f.planted=u>=1
    }
  }
  q.drop=mix(.021+rest[3],q.endDrop||.021,w)+stop[3]
  q.weight=mix(rest[1]-.006,q.endWeight||0,w)+q.support*stop[1]
  q.arms=(q.endArm||0)*w
  q.elbow=mix(.282,q.endElbow||.28,w)
  q.twist=mix(rest[6],q.endTwist||0,w)
  q.hip=(q.endHip||0)*w
  q.pitch=mix(.023+rest[2],q.endPitch||.023,w)+stop[2]
  q.run*=w;q.effort*=w;q.walkTime=0
  // The weight transfer runs across several breaths. Feet stay locked.
  const bias=q.restBias*(.045+.017*cos(q.t*.91+q.offset))+.019*sin(q.t*.78+q.offset)
  q.weight+=bias*(1-w)
  q.twist+=(-bias*1.84+.058*sin(q.t*.82+q.offset))*(1-w)
  q.pitch+=(.026*q.restBias+.009*cos(q.t*1.91+q.offset))*(1-w)
}
function stride(p,q,dist,change,dt){
  const speed=dist/max(dt,.001)
  const pivot=(1-fade(speed,.1,.76))*fade(abs(change)/max(dt,.001),.22,1.3)
  const run=fade(q.speed,1.84,3.54)
  // Jog and full sprint share contact times, with deeper heel recovery,
  // drive from the shoulders and more flight as the stride opens.
  const fast=q.effort=fade(q.speed,3.35,5)
  // Two steps per arm-swing cycle. At an ordinary 1.2 to 1.35 m/s
  // this follows about .86 to .89 cycles a second. Shorter steps at
  // low stick travel and a reach limit keep the pace distance-driven.
  const v=q.active?q.speed:speed
  const comfortable=bounded(v/(1.65+.31*(v-1)),.26,.78)
  const normal=mix(comfortable,1.002+.218*fast,run)*q.tempo*(1-.28*q.steps)
  const length=mix(normal,.365,pivot)
  // Spend some of each step on turning instead of overreaching.
  const arc=.21*q.bend*(1-pivot)
  const stepDist=dist+abs(change)*(.012+.424*pivot+arc)
  q.progress=q.speed/max(.001,q.speed+arc*abs(q.yawRate))
  const side=p.reverse?-1:1
  const stopWidth=q.width
  const walkWidth=p.nwField==='walker'?.091:.085
  const spacing=mix(walkWidth,stopWidth,pivot)+.034*q.bend
  if(!q.active){
    q.active=true;q.travel=0;q.walkTime=0
    q.support=p.reverse?-1:1
    if(pivot>.2)q.support=change>0?-1:1
    q.length=bounded(length*.5+.03,.20,.407)
    q.startLength=true
    for(const f of q.feet)remember(f)
  }
  q.walkTime+=dt
  q.run=run
  q.travel+=stepDist
  if(q.travel>=q.length){
    q.travel-=q.length
    q.length=length
    q.startLength=false
    q.support=-q.support;q.events++
    const lead=side*(length*.5*(1-.41*run)-q.travel)*(1-pivot)
    for(const f of q.feet){
      if(f.side===q.support){
        landing(p,q,f.side,spacing,lead,f)
        f.height=0;f.pitch=-.165+.057*run
      }
      remember(f)
    }
  }
  // With an abrupt joystick change, never let a support foot stretch
  // more than one comfortable step behind the body.
  const u=q.beat=bounded(q.travel/q.length)
  const a=sample(keys.walk,u,q.c),b=sample(keys.jog,u,q.jog)
  const start=sample(keys.setoff,bounded(q.walkTime/.34),q.start)
  const swivel=sample(keys.pivot,u,q.pivot)
  const power=fade(q.speed,.07,.87), strength=mix(power,.26,pivot)
  for(let i=1;i<a.length;i++)a[i]=mix(a[i],b[i],run)
  q.mode=pivot>.4?'pivot':q.walkTime<.34?'setoff':fast>.45?'run':run>.35?'jog':'walk'
  const first=q.startLength
  for(const f of q.feet){
    if(f.side===q.support){
      const airborne=run*fade(u,.62,.998)
      if(run>.01&&u>.62){
        const end=goal(p,p.angle,f.side,spacing,-.305*side,q.goal)
        f.x=mix(f.x,end.x,airborne);f.z=mix(f.z,end.z,airborne)
      }
      f.height=(.12+.05*fast)*airborne
      f.pitch=a[9]*side*strength*(first?start[4]:1)
      f.planted=f.height<.001
    }else{
      const lead=(q.length*(1-u)+.5*length*(1-.41*run))*(1-pivot)
      const to=landing(p,q,f.side,spacing,lead*side,q.goal)
      const lift=mix((a[7]*(1-.18*run+.39*fast)+.078*q.steps*sin(PI*u))*mix(.48,1,power),swivel[5],pivot)*(first?.65:1)
      const pitch=a[8]*side*strength
      swing(f,to,u,lift,mix(f.fromP,pitch,fade(u,0,.18)))
    }
  }
  const gait=q.support*side, k=start[4]
  const blend=1-Math.exp(-dt*22)
  q.drop=mix(.023,a[1],strength*fade(q.walkTime,0,.135))+.48*start[3]+pivot*swivel[3]
  q.weight=mix(q.weight,q.support*(mix(a[2],swivel[1],pivot)+start[1]),blend)
  q.hip=gait*a[3]*strength*k*(1+.36*fade(q.speed,.82,1.5)*(1-run))*(1-.65*q.bend)
  q.arms=mix(q.arms,gait*a[5]*strength*k*q.armStyle*(1+.21*fast),blend)
  q.elbow=mix(q.elbow,mix(.29,a[6],strength),blend)
  q.twist=mix(q.twist,gait*a[4]*strength*k*(1+.19*fast)+q.yawRate*(.027+pivot*.018),blend)
  q.pitch=mix(q.pitch,mix(.02,a[10]+.066*fast+.043*q.steps,power)+start[2]+pivot*swivel[2],blend)
}
// Sample a tread about the middle of the planted shoe. Never let a foot
// seek another floor, the road below a bridge, or the top of a high prop.
function surface(p,q,f){
 if(!p.shoeFloor)return 0
 const y=p.level||0
 const forward=sin(f.yaw),along=cos(f.yaw)
 const mid=p.shoeFloor(f.x+forward*.037,f.z+along*.037,y)
 if(!Number.isFinite(mid)||abs(mid-y)>.34)return 0
 const diff=mid-y
 if(abs(diff)<.004&&!q.steps)return 0
 if(abs(diff)>.043)q.nextSlope=1
 if(f.planted||f.height<.075){
   const toe=p.shoeFloor(f.x+.145*forward,f.z+.145*along,y)
   const heel=p.shoeFloor(f.x-.063*forward,f.z-.063*along,y)
   const rise=toe-heel
   // Rest flat on a discrete step, tip the ankle on a continuous slope.
   if(Number.isFinite(rise)&&abs(rise)>.004&&abs(rise)<.121&&abs(.5*(toe+heel)-mid)<.033){
     f.pitch-=atan2(rise,.208)*(1-fade(f.height,0,.074))
   }
 }
 return diff
}
function solve(p,q,dt){
 const {body,trunk}=p, sc=body.scale
 const pelvis=q.lag+bounded(q.yawRate*.056,-.21,.21)*q.bend
 const heading=p.angle+pelvis, dx=cos(heading),dz=sin(heading)
 const anchor=q.feet[0].side===q.support?q.feet[0]:q.feet[1]
 let stance=anchor.side*((anchor.x-p.x)*dx-(anchor.z-p.z)*dz)
 // A stick reversal can outrun the stance before the next heel strike.
 // In that case release the old plant and bring that foot under its hip.
 if(q.bend&&stance<.038){
   const offset=(.038-stance)*anchor.side
   anchor.x+=dx*offset;anchor.z-=dz*offset
   anchor.yaw=heading+anchor.side*.063
   anchor.planted=false
   stance=.038
 }
 // Preserve vertical continuity when an extended support leg releases.
 // Rise into the next step progressively, allowing the knee to fold.
 const riseSpeed=.35+.17*fade(q.speed,1.15,2.2)+.55*q.run
 const restingFloor=(q.actualDrop||q.drop)-dt*(riseSpeed+q.steps*.83)
 q.nextSlope=0
 let drop=max(q.drop,restingFloor)
 // The root follows a smooth stair ramp. Preserve that trajectory while
 // planting each ankle on its own step, including the downhill foot.
 for(let i=0;i<2;i++){
   const l=p.limbs[i],f=q.feet[i]
   const neutral=f.pitch
   const floor=f.floor=surface(p,q,f)
   const h=f.banking=f.pitch
   f.pitch=neutral
   const toe=h>=0?.159:-.075
   // Roll the shoe around the heel or forefoot, compensating the ankle
   // offset in model space. The lock itself is stored in world coordinates.
   const shift=toe*(1-cos(h))+.073*sin(h)
   const x=f.x-p.x+sin(f.yaw)*shift*sc.z,z=f.z-p.z+cos(f.yaw)*shift*sc.z
   l.hip.position.z=q.hip*l.s
   let lat=((x*dx-z*dz)-q.weight)/sc.x-l.hip.position.x
   let ahead=(x*dz+z*dx)/sc.z-l.hip.position.z
   // Swing outside the hip and the planted ankle, even when the
   // player changes direction immediately after heel strike.
   if(!f.planted&&q.bend&&f!==anchor){
     const gap=max(.082+.035*q.bend*sin(PI*q.beat)**2,min(.30,.175-stance))
     lat=l.s*max(lat*l.s,(gap-l.s*q.weight)/sc.x-l.s*l.hip.position.x)
   }
   f.sole=(.073*cos(h)+toe*sin(h))*sc.y+f.height+floor
   // A free knee can flex more as the foot passes forward. Absorb
   // overshoot here rather than jolting the entire pelvis down.
   const projected=.91-(max(q.drop,restingFloor)+f.sole)/sc.y
   const reach=f.planted?.423:min(.43,sqrt(max(.036,.824**2-projected**2)))
   const factor=min(1,reach/max(.0001,hypot(lat,ahead)))
   f.constrained=f.planted&&factor<1
   lat*=factor;ahead*=factor
   f.lateral=lat;f.ahead=ahead
   const below=sqrt(max(.05,.824**2-ahead**2-lat**2))
   drop=max(drop,(.91-below)*sc.y-f.sole)
 }
 body.position.set(q.weight*cos(pelvis),-drop,-q.weight*sin(pelvis));body.rotation.set(0,pelvis,0)
 q.steps=mix(q.steps,q.nextSlope,1-Math.exp(-dt*(q.nextSlope?24:5)))
 const lean=bounded(q.yawRate,-3,3)*.035
 const relaxed=(1-fade(q.speed,.07,.87))*(1-q.bend)*(q.active?0:q.stopTime)
 const sway=relaxed*(.89*q.restBias+.36*sin(q.t*1.17+q.offset))
 const breath=sin(q.t*1.8+q.offset)
 const effort=q.effort
 const role=p.nwField==='walker'?.92:1
 trunk.rotation.set(q.pitch+.015*relaxed,q.twist*role,-q.weight*(.92-.77*relaxed)-lean-.021*sway+.009*breath)
 trunk.position.z=.006*breath*relaxed
 trunk.position.x=-q.weight*.18
 if(p.head){
   p.head.rotation.y=bounded(.35*(p.turn||0)-q.twist*.62+lean*.52,-.72,.72)
   p.head.rotation.z=-trunk.rotation.z*.76
   p.head.rotation.x=-q.pitch*.66+.012*cos(q.t*2.8)
 }
 for(let i=0;i<2;i++){
   const l=p.limbs[i],f=q.feet[i],s=l.s
   const down=.91-(drop+f.sole)/sc.y
   const hipZ=atan2(f.lateral,down)
   const leg=solveLeg(f.ahead,hypot(down,f.lateral),0)
   l.hip.quaternion.setFromEuler(look.set(leg.hip,0,hipZ,'ZXY'))
   l.knee.rotation.set(leg.knee,0,0)
   const yaw=bounded(turn(f.yaw-heading),-.62,.62)
   ankle.setFromEuler(look.set(f.banking,yaw,0,'YXZ'))
   l.foot.quaternion.copy(l.hip.quaternion).multiply(l.knee.quaternion).invert().multiply(ankle)
   const swing=q.arms*s, idle=.022*sin(q.t*1.65+s*.83)
   // Upper arm leads. Wrists trail with a soft elbow through reversals.
   const flex=mix(.378,1.085,q.run)-.36*swing+.34*(q.elbow-mix(.31,1.08,q.run))+.10*effort
   const hang=s*sway
   const lift=max(0,hang)
   const dropSide=max(0,-hang)
   l.arm.rotation.set(.152+swing*role+.17*q.run+idle+.109*hang,-s*.084+swing*.096-.076*sway,
       s*(.119+.094*abs(swing)+.051*q.run+.034*lift)+q.weight*.47+lean*.68)
   l.elbow.rotation.set(-flex+.029*sin(q.t*1.46+s)-.265*lift+.071*dropSide,
     -s*(.07+.097*lift),-s*(.06+.26*q.run+.041*lift))
   if(!p.angry&&!p.flee){
     // A loaded hip, offset clavicles and asymmetric arm rests avoid a
     // symmetrical idle pose. Keep walking hands clear of the pockets.
     const bend=relaxed*max(0,s*sin(q.offset+1.6)+.14*sin(q.t*1.43))
     l.arm.rotation.z+=s*(.026+.064*bend)
     l.arm.rotation.x+=.12*bend-.055*relaxed
     l.elbow.rotation.x-=.36*bend+.049*relaxed
     l.elbow.rotation.z-=s*(.036+.16*bend)
     if(p.outfit===2&&s>0){
       l.elbow.rotation.x-=.255*relaxed
       l.elbow.rotation.z-=.19*relaxed
     }
   }
   if(p.studyBag&&s===1){
     l.arm.rotation.set(.133+swing*.42,-.036,.206)
     l.elbow.rotation.set(-.188-.099*q.run,0,-.045)
   }
 }
 q.actualDrop=drop
 p.nwPose=true
}
export function fieldPose(p,dt,allowed,paired=false){
  const chasing=p.angry&&p.action==='run'&&!p.armed?.gun.visible
  if(!p.nwField||!allowed||p.heldArcade||((p.action||p.angry)&&!chasing&&!paired)||p.bump||!p.g.visible){
    p.nwSteps=null;return false
  }
  let q=p.nwSteps
  // The controlled rail can traverse more than one step between frames
  // on a slow renderer. Sample the in-place clip at the intervening
  // positions. No synthetic ticks enter game simulation or frame metrics.
  const railJump=dt>.08&&dt<=2.5
  if(!q||hypot(p.x-q.x,p.z-q.z)>(railJump?dt*3.0:.72)||p.t<q.lastTick||p.t-q.lastTick>.18)q=p.nwSteps=setup(p)
  dt=bounded(dt,0,railJump?2.5:.08)
  const dx=p.x-q.x,dz=p.z-q.z
  const n=railJump?Math.ceil(dt/.05):1
  const delta=hypot(dx,dz)/n
  // Keep the stick authoritative. Only the visual hips take time to
  // catch up if a snapped input demands several steps in a single frame.
  const requested=turn(p.angle-q.heading)
  const limit=7.5*dt+2*delta*n
  const yaw=bounded(requested,-limit,limit)/n
  q.lag=yaw*n-requested
  dt/=n
  q.lastTick=p.t
  const speed=bounded(delta/max(dt,.001),0,5.25)
  for(let i=1;i<=n;i++){
    let body=p
    if(i<n||abs(q.lag)>.00001){
      body=q.rail||=Object.create(null)
      body.nwField=p.nwField;body.reverse=p.reverse;body.stance=p.stance
      body.angle=q.heading+i*yaw
      body.x=q.x+dx*i/n;body.z=q.z+dz*i/n
    }
    q.t+=dt
    q.speed=mix(q.speed,speed,1-Math.exp(-dt*18))
    q.yawRate=mix(q.yawRate,bounded(yaw/max(.001,dt),-5,5),1-Math.exp(-dt*11))
    q.bend=fade(abs(q.yawRate),.14,2.1)
    if((delta>.0003||abs(yaw)>.0045)&&dt>0)stride(body,q,delta,yaw,dt)
    else settle(body,q,dt)
  }
  solve(p,q,dt)
  q.heading=p.angle+q.lag;q.x=p.x;q.z=p.z
  return true
}
