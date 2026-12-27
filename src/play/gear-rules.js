import {inReach} from './line-range.js'
import {Raycaster,Vector2} from 'three'

const {min,max,sin,cos,hypot,abs,PI}=Math

// Arcade timing and motion profiles. Duration is measured in game seconds.
// A burst has three visible beats, one world contact and one ledger event.
// All cartridge weapons share the same visible-part hit and down state.
// Individual timing, recoil, push and the rifle's three beats stay distinct.
const bullet=(delay,duration,push)=>({bullet:true,delay,duration,push,fall:true,down:true})
export const shots={
  pop:bullet(.54,.32,.24),
  burst:{...bullet(.36,.63,.72),beats:3},
  shotgun:bullet(.9,.57,3.85),
  bow:{delay:.93,duration:.68,push:6.4,fall:true},
  minigun:bullet(.149,.52,2.44),
  paintball:{delay:.33,duration:.36,push:.11},
  puff:{delay:1.55},vista:bullet(.87,.52,0)
}
const props={
  hose:{duration:.66,push:2.32,fall:true},
  prop:{duration:.51,push:.84},
  brick:{duration:.7,push:1.58,fall:true},
  bottle:{duration:.37,push:.52}
}
export const isBullet=id=>shots[id]?.bullet===true
export const isShot=id=>Object.hasOwn(shots,id)
export const throwable=id=>id==='brick'||id==='bottle'
export const dousing=id=>id==='extinguisher'||id==='hose'
export const club=id=>id==='bat'||id==='crowbar'
export const automatic=id=>id==='minigun'||id==='burst'||dousing(id)
export const aimable=id=>isShot(id)||dousing(id)||throwable(id)||club(id)||id==='grapple'

// Input opens a single sustained action. Simulation ticks can never catch
// up by emitting a backlog of shots. Swapping the physical instance cancels
// the action even if the new one has the same ID.
export function rotor(){
  let current=null,wait=0,age=0,left=0,target=null
  const tagged=new Set()
  function stop(){current=target=null;wait=age=left=0;tagged.clear()}
  function toggle(equipment,latched,subject){
    if(current||!automatic(equipment?.id)){stop();return false}
    current=equipment
    // Rifle fire is already a three-beat packet. A short rotary burst
    // instead emits three successive shots after the visible spin-up.
    left=latched?Infinity:equipment.id==='minigun'?3:1
    target=latched?null:subject
    if(equipment.id==='minigun')wait=.29
    return true
  }
  function tick(dt,equipment,controlled,emit){
    if(!current)return false
    if(!controlled||current!==equipment){stop();return false}
    age+=dt
    if((wait-=dt)>0)return false
    const id=current.id
    wait=shots[id]?.delay??.125
    emit(id,target)
    if(--left===0)stop()
    return true
  }
  function first(target){
    if(!current||tagged.has(target))return false
    tagged.add(target)
    return true
  }
  return {toggle,stop,tick,first,get active(){return !!current},get speed(){return min(1,age/.29)}}
}

export function tagActor(who,id,dx,dz){
  const profile=shots[id]||props[id]
  if(!profile?.duration||who.bump||who.guided||who.ragdoll?.driven||
    who.action==='flinch'&&!profile.fall||
    ['down','fall','hug','brace','decline','pause'].includes(who.action))return false
  const d=hypot(dx,dz)||1
  who.leaveDaily?.()
  who.action=profile.fall?'fall':'flinch'
  who.playImpact={id,dx:dx/d,dz:dz/d,profile}
  who.angry=false;who.staysDown=!!profile.down
  who.pace=who.t=0
  // Keep the struck side of the costume facing the same way after a mark.
  if(id!=='paintball')who.angle=Math.atan2(-dx,-dz)
  return true
}

// Let ordinary collision and the existing, capped articulated solver handle
// displacement. Sweep long moves so even a short phone frame cannot skip a rail.
export function impactMotion(p,dt,walk){
  const response=p.playImpact
  if(!response)return false
  const {dx,dz,profile:{duration,push,fall,beats=1}}=response
  if(p.action!==(fall?'fall':'flinch')||p.bump){p.playImpact=null;return false}
  const age=min(1,p.t/duration),last=max(0,(p.t-dt)/duration)
  const amount=push*((1-last)**2-(1-age)**2)
  const steps=max(1,Math.ceil(amount/.102)),heading=p.angle
  for(let i=0;i<steps;i++)walk(dx*amount/steps,dz*amount/steps,dt/steps)
  p.angle=heading;p.pace=0
  const pin=response.pin
  if(pin&&!pin.released){
    const x=p.x-pin.x,z=p.z-pin.z,along=x*dx+z*dz
    pin.progress=pin.travel>0?min(1,max(0,along/pin.travel)):1
    // Never pull an actor through a car, railing, pedestrian or map edge,
    // or hang a distant fallback pose without an active articulated rig.
    if(abs(x*dz-z*dx)>.22||push*(1-(1-age)**2)-along>.24||
       p.t>.11&&!p.ragdoll?.pin)pin.released=true
    else if(age>=1){pin.progress=1;p.staysDown=true}
  }
  if(age>=1){
    p.playImpact=null
    if(!fall){p.action='';p.t=0}
    return false
  }
  return !fall&&sin(PI*age*beats)**2
}

export function recoil(p,k){
  p.trunk.rotation.x-=.33*k
  p.trunk.rotation.z+=.14*k*(p.stance<0?-1:1)
  for(const limb of p.limbs){
    limb.arm.rotation.z+=limb.s*k*.57
    limb.arm.rotation.x-=.39*k
    limb.elbow.rotation.x-=.54*k
    limb.knee.rotation.x+=k*.36
  }
}

// Test actual visible body triangles on press only. The ground shadow and
// the rest of the screen stay available for moving, aiming and direct taps.
const avatarRay=new Raycaster(),point=new Vector2(),hits=[]
export function onAvatar(actor,camera,x,y,w,h,foreground=null){
  if(!actor.g.visible||!actor.body||w<=0||h<=0)return false
  actor.g.updateWorldMatrix(true,true)
  avatarRay.setFromCamera(point.set(2*x/w-1,1-2*y/h),camera)
  let distance=Infinity
  function nearest(root){
    root.traverseVisible(o=>{
      if(!o.isMesh||o.isInstancedMesh||o.name==='Focus contour'||o.material?.opacity===0)return
      hits.length=0
      o.raycast(avatarRay,hits)
      for(const hit of hits)distance=min(distance,hit.distance)
    })
    return distance
  }
  const actorDepth=nearest(actor.body)
  return Number.isFinite(actorDepth)&&(!foreground?.traverseVisible||nearest(foreground)>=actorDepth)
}

// A grappling course supplies a validated ground anchor. Ordinary roof
// grapples instead supply a checked landing from the existing climb probe.
export function launchPath(start,target,clear){
  const {x,z,level=0}=target
  if(!inReach(start,target)||target.valid?.()===false)return null
  const dx=x-start.x,dz=z-start.z,dy=level-(start.level||0)
  const length=hypot(dx,dz)
  const up=target.up,down=target.down
  if(!up&&!down&&(length<1.5||length>17.15||Math.abs(dy)>.81))return null
  if(!up&&!down){
    const steps=Math.ceil(length/.32)
    for(let i=1;i<=steps;i++){
      const t=i/steps,u=start.x+dx*t,v=start.z+dz*t
      if(!clear(u,v,start.level+dy*t,start.x+dx*(i-1)/steps,start.z+dz*(i-1)/steps))return null
    }
  }
  if(target.via?.length){
    // Leave the first opening, clear the façade and cross the final
    // sill. Smooth in time but never round a bend through solid glass.
    const legs=[]
    let d=0,a=start
    for(const b of [...target.via,target]){
      const len=hypot(b.x-a.x,b.z-a.z,b.level-a.level)
      if(!Number.isFinite(len))return null
      if(len>.00001)legs.push({a,b,base:d,len})
      d+=len
      a=b
    }
    if(!legs.length)return null
    const seconds=min(3.2,.73+.078*d)
    return {start,target,seconds,anchor:target.anchor,at(time,p){
      const t=max(0,min(time/seconds,1)),v=t*t*(3-2*t)*d
      const {a,b,base,len}=legs.find(l=>v<l.base+l.len)||legs.at(-1)
      const u=min(1,max(0,(v-base)/len))
      p.x=a.x+(b.x-a.x)*u
      p.z=a.z+(b.z-a.z)*u
      p.level=a.level+(b.level-a.level)*u
      return t>=1
    }}
  }
  const seconds=target.lip?min(4.65,.78+abs(dy)*.063):min(1.38,.54+hypot(dx,dy,dz)*.039)
  const anchor=target.anchor||{x,z,y:max(level,start.level)+(up||down?.49:3.45)}
  function at(time,point){
    const t=max(0,min(time/seconds,1)),a=t*t*(3-2*t)
    const horizontal=up?max(0,(a-.68)/.32):down?min(a/.32,1):a
    const vertical=up?min(1,a/.68):down?max(0,(a-.32)/.68):a
    if(target.lip){
      const f=up?min(1,a/.68):min(1,a/.32)
      const g=up?max(0,(a-.68)/.32):max(0,(a-.32)/.68)
      point.x=start.x+(target.lip.x-start.x)*f+(x-target.lip.x)*g
      point.z=start.z+(target.lip.z-start.z)*f+(z-target.lip.z)*g
    }else{
      point.x=start.x+dx*horizontal;point.z=start.z+dz*horizontal
    }
    point.level=start.level+dy*vertical+(up||down?.42:min(2.02,length*.19))*sin(PI*t)
    return t>=1
  }
  return {at,seconds,anchor,target,start}
}
