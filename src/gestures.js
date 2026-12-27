import * as T from 'three'
import {lookoutHand} from './lookout-hand.js'
import {inkPose} from './ink.js'
import {intersects} from './layout.js'
const {sin,cos,hypot,atan2,PI,min,max,abs}=Math
const mix=T.MathUtils.lerp, ease=T.MathUtils.smoothstep

// Approach the contact point, face it, then fire one effect on the contact
// frame. Keep the rig free to resume its normal gait or be interrupted.
const down=new T.Vector3(0,-1,0),bend=new T.Vector3()
const qa=new T.Quaternion(),qb=new T.Quaternion(),forearm=new T.Quaternion()
export function grip({arm,elbow},world,w){
 const dir=arm.parent.worldToLocal(world).sub(arm.position)
 const a=-elbow.position.y,b=.33,d=T.MathUtils.clamp(dir.length(),.085,a+b-.001)
 dir.normalize()
 const along=(a*a+d*d-b*b)/(2*d)
 bend.copy(down).addScaledVector(dir,dir.y).normalize().multiplyScalar(Math.sqrt(max(0,a*a-along*along))).addScaledVector(dir,along)
 const end=dir.multiplyScalar(d).sub(bend).normalize()
 qa.setFromUnitVectors(down,bend.normalize())
 qb.copy(qa).invert().multiply(forearm.setFromUnitVectors(down,end))
 arm.quaternion.slerp(qa,w);elbow.quaternion.slerp(qb,w)
}
export function gestures(p){
 const hand=p.limbs.find(l=>l.s<0)
 const cloth=new T.Mesh(new T.BoxGeometry(.195,.058,.17),new T.MeshStandardMaterial({color:0x63cfd4,roughness:1}))
 cloth.name='Microfibre cloth'
 cloth.position.set(0,-.37,.012);cloth.visible=false;hand.elbow.add(cloth)
 const fruit=new T.Mesh(new T.SphereGeometry(.084,12,10),new T.MeshStandardMaterial({color:0xc63427}))
 fruit.name='Picked apple';fruit.visible=false;fruit.position.set(0,-.335,.032)
 const leaf=new T.Mesh(new T.SphereGeometry(.045,8,6),new T.MeshStandardMaterial({color:0x618b28}))
 leaf.scale.set(1,.27,.54);leaf.position.set(.03,-.085,0);fruit.add(leaf);hand.elbow.add(fruit)
 const marker=new T.Mesh(new T.CylinderGeometry(.017,.021,.205,10),new T.MeshStandardMaterial({color:0x151519}))
 marker.position.set(0,-.35,.074);marker.rotation.x=1.57;marker.visible=false;hand.elbow.add(marker)
 let job
 function reset(){
  shadeEyes(0)
  if(job?.dog)job.dog.paused=false
  if(job?.npc)job.npc.guided=false
  job=null;marker.visible=cloth.visible=fruit.visible=false
 }
 function start(kind,point,boxes,contact,opts={}){
  if(job)return false
  let x=point.x,z=point.z
  const dx=x-p.x,dz=z-p.z,d=hypot(dx,dz)||.001
  const heading=atan2(dx,dz)
  let travel=max(0,d-(opts.distance??.62))
  if(opts.stationary)travel=0
  for(let k=.05;k<=travel+.049;k+=.05){
   const u=p.x+dx/d*k,v=p.z+dz/d*k
   if(opts.step&&!opts.step(u,v)||boxes.some(b=>!b.broken&&intersects({x:u,z:v,w:.55,d:.55},b))){
    travel=max(0,k-.06);break
   }
  }
  if(!opts.stationary&&d-travel>(opts.reach??1.08))return false
  const duration=({railSlide:2.35,apple:2.86,branch:2.55,slam:2.55,spin:2.02,wipe:1.75,pet:1.78,kick:.94,smash:.83,sit:.14,tag:2.94,draw:1.55,inspect:1.15,brush:1.46})[kind]||.94
  job={kind,contact,ink:opts.ink,pose:opts.pose,heading,duration:opts.duration??duration,t:0,walk:max(.18,travel/2.95),from:p.angle,x:p.x,z:p.z,
    dx:dx/d*travel,dz:dz/d*travel,orbit:opts.orbit,npc:opts.npc,end:opts.end,dog:opts.dog,height:point.y??1.22}
  if(opts.npc){
   if(opts.viewTarget)job.frame={prop:opts.viewTarget,end:opts.end,offset:opts.offset}
   job.npcOrigin={x:opts.npc.x,z:opts.npc.z,angle:opts.npc.angle}
   Object.assign(job,{offset:opts.offset,side:opts.side,yaw:opts.yaw})
   opts.npc.guided=true
  }
  if(opts.dog)opts.dog.paused=true
  return true
 }
 function move(dt){
  const j=job
  if(p.action){reset();return}
  j.t+=dt
  const walk=ease(j.t,0,j.walk)
  p.angle=j.from+atan2(sin(j.heading-j.from),cos(j.heading-j.from))*ease(j.t,0,min(j.walk,.32))
  p.x=j.x+j.dx*walk;p.z=j.z+j.dz*walk
  p.pace=min(1,hypot(j.dx,j.dz)/j.walk/3)*sin(PI*walk)
  p.stride+=p.pace*dt*14
  const t=(j.t-j.walk)/j.duration
  if(t>0&&j.orbit){
   const a=j.heading+PI+2*PI*ease(t,.074,.92)
   p.x=j.orbit.x+sin(a)*.61;p.z=j.orbit.z+cos(a)*.61;p.angle=a+PI+.55*sin(PI*t)**2
  }
  if(j.npc&&t>0){
   const a=ease(t,.17,.59),n=j.npc,f=ease(t,0,.15)
   const heading=j.yaw-j.side*(1.17-.8*sin(a*PI))
   p.angle=j.heading+atan2(sin(heading-j.heading),cos(heading-j.heading))*f
   const x=mix(j.npcOrigin.x,j.end.x,a),z=mix(j.npcOrigin.z,j.end.z,a)
   p.x=mix(p.x,x+j.offset.x,f);p.z=mix(p.z,z+j.offset.z,f)
   p.pace=.82*sin(a*PI);p.stride+=dt*p.pace*11
   if(!j.hit){
    n.x=x;n.z=z
    const turn=j.yaw-j.npcOrigin.angle
    n.angle=j.npcOrigin.angle+atan2(sin(turn),cos(turn))*ease(t,.07,.29)
    n.pace=sin(a*PI);n.stride+=dt*n.pace*10
   }
  }
  if(!j.hit&&t>=(j.kind==='sit'?0:j.kind==='pet'?.32:j.kind==='slam'?.773:.48)){
   j.hit=true;j.contact?.()
   if(j.kind==='sit'){reset();return}
  }
  if(t>=1)reset()
 }
 function pose(){
  if(!job)return
  const {kind,t:clock,walk,duration,height}=job,t=(clock-walk)/duration
  if(t<=0)return
  if(job.pose)return job.pose(t)
  const weight=ease(t,0,.24)*(1-ease(t,.79,1))
  const wave=sin(PI*t*6),swing=cos(PI*t*6)
  const hit=ease(t,.21,.48)*(1-ease(t,.49,.79))
  if(kind==='apple'||kind==='branch'){
    const climb=ease(t,.04,.41)-ease(t,.55,.88)
    const cycle=sin(t*PI*10)
    job.rise=1.36*climb;p.g.position.y+=job.rise
    p.trunk.rotation.x=.22*weight
    fruit.visible=kind==='apple'&&t>=.48&&t<.98
    for(const l of p.limbs){
      l.hip.rotation.x=weight*(-.95+l.s*.61*cycle)
      l.knee.rotation.x=weight*(1.31-l.s*.58*cycle)
      l.arm.rotation.x=weight*(-2.05+l.s*cycle*.56)
      l.elbow.rotation.x=-.37*weight
      if(l===hand&&t>.39){
        l.arm.rotation.x=-2.72+1.93*ease(t,.46,.61)
        l.elbow.rotation.x=kind==='apple'?-2.22*ease(t,.76,.93):-.64
      }
    }
    return
  }
  if(kind==='railSlide'){
    // Mount the inside rail, slide along its actual slope, spring clear.
    const mount=ease(t,.04,.39),slide=ease(t,.36,.83),exit=ease(t,.8,1)
    const z=mix(-2.39,-.77,slide),y=1.8-(z+1.67)*.82
    const seated=mount-exit,leap=sin(PI*mount),land=sin(PI*exit)
    p.g.position.x=mix(p.x,-.55,seated)
    p.g.position.z=mix(p.z,z,seated)
    p.g.position.y+=(y-.88)*seated+.36*leap+.11*land
    p.g.rotation.y+=atan2(-sin(p.angle),cos(p.angle))*weight
    p.trunk.rotation.x=.44*leap-.21*seated+.5*land
    p.trunk.rotation.z=-.12*seated
    for(const l of p.limbs){
      l.hip.rotation.x=-1.52*seated-.81*(leap+land)
      l.knee.rotation.x=(.78+l.s*.22)*seated+1.24*(leap+land)
      l.arm.rotation.z=l.s*(l===hand?.1:1.29)*weight
      l.arm.rotation.x=-1.74*leap+.3*seated-.88*land
      l.elbow.rotation.x=-.24*weight
    }
    if(t>.34&&t<.84)grip(hand,new T.Vector3(-.56,y+.06,z-.15),ease(t,.34,.44)*(1-ease(t,.74,.84)))
    return
  }
  if(kind==='spin'){
    const swing=sin(PI*ease(t,.06,.94)),lift=swing*swing
    p.body.rotation.z=lift*.35;p.body.position.y+=.21*lift-.067*weight*(1-lift)
    p.trunk.rotation.y+=.31*lift
    for(const l of p.limbs){
      if(l!==hand){l.arm.rotation.x=.45*lift;l.arm.rotation.z=1.38*lift;l.elbow.rotation.x=-.35*lift}
      l.hip.rotation.x=(.78+l.s*.41)*lift;l.hip.rotation.z=l.s*.38*lift
      l.knee.rotation.x=(.62+l.s*.56)*lift+.29*weight
    }
    if(job.orbit)grip(hand,new T.Vector3(job.orbit.x,p.g.position.y+1.53,job.orbit.z),ease(t,0,.1)*(1-ease(t,.91,1)))
    else hand.arm.rotation.x=-1.52*weight
    return
  }
  if(kind==='slam'){
    const n=job.npc,side=job.side
    const grab=ease(t,0,.16)*(1-ease(t,.78,.94))
    const pull=ease(t,.55,.703),strike=ease(t,.706,.773)
    const low=height<1.08?1:0
    p.trunk.rotation.x+=grab*(.18-.26*pull+.54*strike+.23*low*pull)
    p.trunk.rotation.y+=side*grab*(.21+.28*pull-.63*strike)
    p.body.position.y-=grab*pull*(.08+.22*low)
    if(!job.hit){
      n.trunk.rotation.x=.18*grab-.54*pull+1.33*strike
      n.body.position.y-=(low*.39+.06)*strike
      if(n.head)n.head.rotation.x=-.24*pull+.62*strike
      const wrist=n.limbs.find(l=>l.s===side)
      wrist.arm.rotation.z=side*.58*grab;wrist.elbow.rotation.x=-1.19*grab
      const point=wrist.elbow.localToWorld(new T.Vector3(0,-.31,0))
      const neck=n.trunk.localToWorld(new T.Vector3(0,.64,-.088))
      grip(p.limbs[0],point.lerp(neck,ease(t,.42,.64)),grab)
      grip(p.limbs[1],n.trunk.localToWorld(new T.Vector3(side*.14,.48,.015)),ease(t,.26,.56))
    }else{
      for(const l of p.limbs)l.arm.rotation.x=-1.32*grab
    }
    return
  }
  if(kind==='tag'&&job.ink){job.rise=inkPose(job.ink,p,hand,marker,t);return}
  const kneel=kind==='pet'||kind==='draw'||kind==='brush'||height<.79&&kind==='touch'
  const wipe=kind==='wipe'||kind==='brush'
  cloth.visible=wipe&&weight>.13
  if(kind==='wipe'||kind==='brush'||kind==='pet'){
   p.trunk.rotation.z+=.09*wave*weight
   p.body.position.y-=weight*(.05+.042*swing)
  }
  if(kind==='drum'){
   for(const l of p.limbs){
    l.arm.rotation.x=-weight*(1.08+l.s*.21*wave)
    l.elbow.rotation.x=-weight*(.85+l.s*.58*swing)
   }
   p.trunk.rotation.x+=.22*weight;p.trunk.rotation.y+=.23*wave*weight
   return
  }
  const tilt=kind==='kick'?-.21*hit:kneel?.64:.13
  p.trunk.rotation.x+=weight*tilt
  p.trunk.rotation.y+=weight*(kind==='smash'?.68*hit-.24:wipe?.29*wave:.18)
  if(kneel)p.body.position.y-=.40*weight
  if(p.head)p.head.rotation.x+=weight*(kneel?.18:kind==='inspect'?.31:0)
  for(const l of p.limbs){
   const active=l===hand
   const aim=(joint,a)=>joint.rotation.x=mix(joint.rotation.x,a,weight)
   if(kneel){aim(l.hip,active?-.28:-1.22);aim(l.knee,active?1.87:1.28)}
   if(kind==='kick'){
    aim(l.hip,active?-.32-1.09*hit:.08);aim(l.knee,active?1.36-1.23*hit:.23)
    aim(l.arm,active?.88*hit:-.97*hit);l.arm.rotation.z+=l.s*.52*weight
   }else if(active){
    let arm=-.87-.33*wave,elbow=-.82+.45*wave
    if(kind==='smash'){arm=-.31-1.08*hit;elbow=-2.08+2.01*hit}
    if(kind==='inspect'){arm=-.77;elbow=-1.93}
    if(kind==='wipe'){arm=-1.15+.32*swing;elbow=-.58-.22*wave}
    if(kneel){arm=kind==='pet'?-.82+.20*wave:-.48+.23*wave;elbow=-.36+.24*swing}
    aim(l.arm,arm);aim(l.elbow,elbow)
    l.arm.rotation.z=weight*(wipe||kind==='draw'?.25*wave:.05)
   }else{
    aim(l.arm,kind==='smash'?-.72:kneel?-.45:.14)
    aim(l.elbow,kind==='smash'?-1.42:-.71)
   }
  }
 }
 const shadeEyes=lookoutHand(p,p.limbs.find(l=>l.s>0))
 return {start,move,pose,reset,shadeEyes,get rise(){return job?.rise||0},
   get frame(){return job?.frame},
   get camera(){
    if(!job)return 0
    const finish=job.walk+job.duration
    if(job.frame)return ease(job.t,0,max(.5,job.walk+.13))*(1-ease(job.t,finish-.51,finish))
    return ease(job.t,0,.33)*(1-ease(job.t,finish-.31,finish))
   },
   get progress(){return job?(job.t-job.walk)/job.duration:0},get contacted(){return !!job?.hit},
   get active(){return !!job},get kind(){return job?.kind}}
}
