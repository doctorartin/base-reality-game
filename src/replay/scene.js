// Build one self-contained scene only when the opt-in recorder asks for it.
// Read the already posed display objects. Do not raycast, traverse geometry,
// advance an actor, read pixels, or access any storage or network here.
import {actionName} from '../play-events.js'
import {outfitProfile} from '../human/identity.js'
import {actions,car,controls,flags,maxCuts,models,person,sceneSize,validScene} from './scene-wire.js'

const {round,min,max,abs,PI}=Math
const cm=n=>round(n*100)
const turn=n=>round(10000*(n-2*PI*round(n/(2*PI))))
const byte=n=>round(n*128/PI)&255
const rotation=r=>byte(r.x)|(byte(r.y)<<8)|(byte(r.z)<<16)
// Centimetres close to the joint origin, coarser for large displacements
// during a fall. This is a local translation, not the actor's world pose.
function positionByte(n){
  const a=abs(n)
  return (Math.sign(n)*min(127,round(a<=1?a*100:100+7*Math.log2(a))))&255
}
const offset=v=>positionByte(v.x)|(positionByte(v.y)<<8)|(positionByte(v.z)<<16)
const stride=l=>byte(l.hip.rotation.x)|(byte(l.knee.rotation.x)<<8)|(byte(l.arm.rotation.x)<<16)
function fullPose(a,i,p,look){
  a[i++]=offset(p.body.position)
  a[i++]=rotation(p.body.rotation)
  a[i++]=offset(p.trunk.position)
  a[i++]=rotation(p.trunk.rotation)
  a[i++]=rotation(look||p.head.rotation)
  for(const side of p.limbs){
    a[i++]=rotation(side.hip.rotation)
    a[i++]=rotation(side.knee.rotation)
    a[i++]=rotation(side.foot.rotation)
    a[i++]=rotation(side.arm.rotation)
    a[i++]=rotation(side.elbow.rotation)
  }
}
function compactPose(a,i,p){
  a[i]=offset(p.body.position)
  a[i+1]=rotation(p.trunk.rotation)
  a[i+2]=stride(p.limbs[0])
  a[i+3]=stride(p.limbs[1])
}
function xyz(a,i,v){
  a[i]=cm(v.x);a[i+1]=cm(v.y);a[i+2]=cm(v.z)
}
const variantFor=new WeakMap()
function variant(p){
  const q=p.identity
  if(!q?.dye)return 0
  // Match only the predefined combinations of native clothes/meshes.
  if(!variantFor.has(q)){
    let model=0
    for(let i=0;i<28;i++){
      const preset=outfitProfile(p.outfit,null,i)
      if(preset.face===q.face&&preset.height===q.height&&preset.style===q.style){model=i+1;break}
    }
    variantFor.set(q,model)
  }
  return variantFor.get(q)
}

// Small, fixed-size shortlists, ordered by importance then camera distance.
// Frustum overlap is a sampling heuristic. Only an actual offered game
// action can set the corresponding eligibility flag, never this score.
function score(camera,v,r,h,priority){
  const x=v.x-camera.position.x,y=v.y+h-camera.position.y,z=v.z-camera.position.z
  const d=x*x+y*y+z*z
  if(priority<3&&d>128*128)return Infinity
  const m=camera.matrixWorldInverse.elements,p=camera.projectionMatrix.elements
  const depth=-m[2]*x-m[6]*y-m[10]*z
  const inFrame=depth>-r&&abs(m[0]*x+m[4]*y+m[8]*z)<depth/p[0]+r&&
    abs(m[1]*x+m[5]*y+m[9]*z)<depth/p[5]+r
  return !inFrame&&d>49&&!priority?Infinity:d+(inFrame?0:500)-priority*30000
}
function offer(list,limit,object,id,rank){
  if(!Number.isFinite(rank))return false
  let i=list.length
  const full=i===limit
  if(full&&rank>=list[i-1].rank)return true
  if(full)list.pop()
  i=list.length
  while(i&&rank<list[i-1].rank){list[i]=list[i-1];i--}
  list[i]={object,id,rank}
  return full
}
function people(a,{outside,camera,interaction}){
  const rows=[]
  for(let i=0;i<outside.people.length&&i<1023;i++){
    const p=outside.people[i],root=p.g.visible&&!p.nwCold?p.g:p.distant?.visible?p.distant:null
    if(!root||p.placeActor||p.place||root.parent!==outside.scene||p.outfit<1||p.outfit>15||
      !p.head||!p.limbs?.[1]?.foot)continue
    // Native game population only. Never serialize actors from an installed
    // street/draft, even while its neighbouring built-in block is active.
    if(i>=15&&!p.identity?.dye&&!p.responseGuard&&!p.armed?.police)continue
    const selected=interaction?.target===p,fall=!!(p.ragdoll||p.bump)
    const rank=score(camera,root.position,1.24,.91,selected?3:fall?2:p.angry?1:0)
    if(offer(rows,3,p,i+1,rank))a[3]|=flags.peopleLimit
  }
  for(let j=0;j<rows.length;j++){
    const {object:p,id}=rows[j],i=[37,58,68][j]
    const distant=!p.g.visible||p.nwCold,root=distant?p.distant:p.g
    const fall=!!(p.ragdoll||p.bump),detail=j!==0&&fall&&!distant
    a[i]=(id<<9)|(p.outfit<<5)|variant(p)
    a[i+1]=(interaction?.target===p?person.selected:0)|(fall?person.fall:0)|
      (p.action?person.action:0)|(p.angry?person.angry:0)|(p.guest?person.guest:0)|
      (p.responseGuard?person.officer:0)|(distant?person.distant:0)|(detail?person.detail:0)
    xyz(a,i+2,root.position);a[i+5]=turn(root.rotation.y)
    if(distant)continue
    if(detail||!j)fullPose(a,detail?a.length:i+6,p)
    else compactPose(a,i+6,p)
  }
}
function modelOf(m){
  const kind=m.tesla?'roadster':m.bus?'bus':m.kind==='bicycle'?'bike':
    m.response&&m.kind==='truck'?'responseTruck':m.kind||(m.bike?'bike':'car')
  const index=models.indexOf(kind)
  if(index<0)return -1
  // fleetKey is a native paint preset (0..6). Never send a vehicle ID,
  // plate, name, label, arbitrary material or colour from a package.
  const paint=m.mesh.userData?.fleetKey?.slice(-1)
  return index*8+(paint&&/^[0-6]$/.test(paint)?Number(paint):0)
}
function wear(v){
  return v>0?max(1,min(15,round(v*15))):0
}
function vehicles(a,{outside,camera,vehicle,dispatch,interaction}){
  const rows=[]
  function consider(m,id){
    if(!m.mesh?.visible||m.mesh.parent!==outside.scene||m.place||m.lane?.route?.expansion||
       m.p||m.retired)return
    const occupied=m===vehicle.occupied,selected=m===interaction?.target
    const rank=score(camera,m.mesh.position,m.bus?9:m.bike?1.2:2.6,m.bus?1.6:.8,
      occupied?4:selected?3:m.tumble||m.spinout||m.contactTime>0?2:0)
    if(offer(rows,3,m,id,rank))a[3]|=flags.fleetLimit
  }
  for(let i=0;i<outside.fleet.length&&i<4000;i++)consider(outside.fleet[i],i+1)
  const units=dispatch?.units
  if(units)for(let i=0;i<units.length&&i<95;i++)consider(units[i],4001+i)
  for(let j=0;j<rows.length;j++){
    const {object:m,id}=rows[j],i=78+j*10,model=modelOf(m)
    if(model<0){a[3]|=flags.fleetLimit;continue}
    const r=m.mesh.rotation,w=m.wear?.zones,occupied=m===vehicle.occupied
    a[i]=(id<<8)|model
    a[i+1]=(m===interaction?.target?car.selected:0)|(occupied?car.occupied:0)|
      (m.tumble||m.spinout||m.stunt?car.spin:0)|(m.inverted?car.inverted:0)|(m.airTime?car.air:0)|
      (m.totaled?car.total:0)|(m.lights?.visible?car.lamps:0)|
      (m.lights?.visible&&m.braking?car.brakes:0)|(m.lights?.visible&&m.lights.count===4?car.reverse:0)|
      (m.contactTime>0||occupied&&vehicle.impact?car.impact:0)|(m.wear||m.damage>0?car.damage:0)|
      (m.locked?car.locked:0)|(m.slide?car.slide:0)|(m.wrecked?car.wreck:0)
    xyz(a,i+2,m.mesh.position)
    a[i+5]=turn(r.x);a[i+6]=turn(r.y);a[i+7]=turn(r.z)
    a[i+8]=m.bus?turn(m.tail.rotation.y):0
    a[i+9]=wear(w?.front)|(wear(w?.rear)<<4)|(wear(w?.left)<<8)|(wear(w?.right)<<12)
  }
}
function damage(a,{homes,camera}){
  // The contacts revision covers vehicle, melee and ranged strikes. Use
  // bounded mounted panels only. Never inspect mesh buffers or geometry.
  if(!homes?.hits?.revision)return
  const cuts=[]
  let budget=800
  function add(c,type){
    if(!c||!(c.w>0&&c.h>0&&c.d>0)||c.w>16||c.h>16||c.d>8)return
    if(offer(cuts,maxCuts,c,type,score(camera,c,4,0,0)))a[3]|=flags.damageLimit
  }
  for(const group of [homes.active,homes.hits.pool.shown]){
    for(const {b,panels} of group.values()){
      if(b.asset||!panels)continue
      for(const p of panels.list){
        if(--budget<0)break
        if(!p.exterior||!p.damage)continue
        const type=p.kind==='door'?2:p.kind==='window'?1:0
        if(p.cuts?.length){
          for(const c of p.cuts){
            if(--budget<0)break
            add(c,c.volume?.dent?4:c.volume?.glass?1:type)
          }
        }else if(p.broken)add(p.cut,type)
      }
      for(const c of panels.slabs){
        if(--budget<0)break
        add(c,3)
      }
      if(budget<=0){a[3]|=flags.damageLimit;break}
    }
  }
  for(const {object:c,id} of cuts)a.push(id,cm(c.x),cm(c.y),cm(c.z),turn(c.angle||0),
    max(1,cm(c.w)),max(1,cm(c.h)),max(1,cm(c.d)))
}
function operation(op){
  if(!op)return 0
  if(op.id==='smash'||op.id==='disable')return actions.indexOf('break')
  const name=actionName(op.id)
  if(name==='punch'||name==='slam'||name==='kick')return actions.indexOf('attack')
  return max(1,actions.indexOf(name))
}
function offered(s,first,second){
  const options=[actions[first],actions[second]]
  const ready=s.ready&&!s.pinching&&!s.traversal&&!s.seated
  const mask={move:ready&&!s.vehicle.active,look:ready&&!s.vehicle.active,
    dual:ready&&s.touch,interact:!!first,drive:options.includes('board'),
    aim:s.canAim,shoot:options.includes('shoot'),
    damage:options.includes('break')||s.strike,map:s.map,help:s.help}
  let bits=0
  for(let i=0;i<controls.length;i++)if(mask[controls[i]])bits|=1<<i
  return bits
}

export function captureScene(s){
  // Resolve privacy boundaries before touching any camera or actor fields.
  if(s.custom)return [1,2,6]
  const city=+!!s.stock
  if(s.inside)return [1,city,2]
  if(s.train)return [1,city,4]
  if(s.hidden)return [1,city,6]
  const {camera:c,player:p,vehicle:v,interaction:menu}=s
  const a=new Array(sceneSize).fill(0)
  a[0]=1;a[1]=city;a[2]=v.driving?1:v.active?3:p.swimming?5:0
  a[3]=(p.g.visible?flags.avatar:0)|(s.lens?flags.scope:0)|(p.rooftop?flags.roof:0)|
    (p.crouch?flags.crouch:0)|(s.firing?flags.firing:0)|(s.traversal?flags.traversal:0)|
    (s.fall||p.ragdoll?flags.fall:0)|(s.armed?flags.armed:0)|(s.inspect?flags.inspect:0)|
    (s.gesture?flags.gesture:0)
  const first=operation(menu?.primary),second=operation(menu?.alternate)
  a[4]=offered(s,first,second)
  a[5]=round(s.hp);a[6]=s.wanted
  a[7]=min(500,round(v.speed*3.6))*(v.occupied?.speed<0?-1:1)
  xyz(a,8,p.g.position);a[11]=turn(p.g.rotation.y)
  xyz(a,12,c.position)
  a[15]=turn(c.rotation.x);a[16]=turn(c.rotation.y);a[17]=turn(c.rotation.z)
  a[18]=round(c.fov*10);a[19]=round(c.zoom*1000);a[20]=round(c.aspect*1000)
  a[21]=first|(second<<5)
  if(p.g.visible)fullPose(a,22,p,s.gaze.rotation)
  people(a,s)
  vehicles(a,s)
  const drop=s.tour?.keys?.base
  if(drop?.parent?.visible){
    a[3]|=flags.opening
    if(drop.visible){
      a[3]|=flags.keys
      const key=drop.children[0]
      a.push(cm(drop.position.x),cm(key.position.y),cm(drop.position.z),turn(key.rotation.y))
    }
  }
  damage(a,s)
  return validScene(a)?a:[1,city,6]
}
