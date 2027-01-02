import * as T from 'three'
import {actor,pose,resetActor} from '../people.js'
import {advance,dist,face,getUpGrace} from '../motion.js'
import {bumpPath} from '../contacts.js'
import {carDistance} from '../traversal.js'
import {sound} from '../soundscape.js'
import {wanted} from './wanted.js'
import {responseVehicle,uniform} from './response-art.js'
import {responseRoad,turn} from './response-road.js'

const {sin,cos,hypot,PI,abs,min,max,atan2,ceil}=Math
const orders=[
  [],['police'],['patrol','police'],['patrol','police','patrol','police'],
  ['patrol','barrier','police','patrol','police','police'],
  ['truck','soldier','tank','soldier','barrier','patrol','soldier']
]
const remove=(list,unit)=>{const index=list.indexOf(unit);if(index>=0)list.splice(index,1)}
const busy=p=>p.bump>0||p.action||p.ragdoll?.driven||p.guided
const gone=u=>u.wrecked||u.p?.staysDown
const foot=kind=>kind==='soldier'||kind==='police'
const military=kind=>kind==='soldier'||kind==='tank'||kind==='truck'

// Dispatch lives outside the persistent population and car ownership lists.
// It shares their collisions, weapon traces, player evasion and map geometry.
export function cityResponse(config){
  const {outside,player,vehicle,barriers,ground,hurt,ready=()=>true}=config
  const scene=outside.scene,road=responseRoad(config),heat=wanted()
  const traffic=outside.responseVehicles=[],units=[],reserves=[],traces=[]
  const boarding=new Map()
  let retry=0,serial=0,grace=0,hitLock=0,prior=0,searchTime=0,quiet=0,clock=0,scan=0
  let image=0,nextSlot=0,recovery=0,meter=0
  const v=new T.Vector3(),axis=new T.Vector3(0,1,0)
  function report(kind,subject){
    if(!ready())return false
    const minor=['punch','theft','damage','collision'].includes(kind)
    const at=subject&&Number.isFinite(subject.x)&&Number.isFinite(subject.z)?subject:player
    const witnessed=minor&&outside.people.some(p=>p!==subject&&!p.hidden&&!p.guided&&!p.ragdoll&&!p.staysDown&&
      p.action!=='fall'&&p.action!=='down'&&!p.bump&&(p.g.visible||p.distant?.visible)&&
      dist(p,at)<20&&dist(p,player)<26&&abs((p.level||0)-(player.level||0))<2.8&&
      road.sees(p,player,1.56,1.29,vehicle?.occupied))
    return heat.report(kind,player,subject,witnessed)
  }
  function trace(a,b,heavy){
    let t=traces.find(t=>t.life<=0)
    if(!t){
      if(traces.length>=7)return
      const mesh=new T.Mesh(new T.CylinderGeometry(.012,.009,1,5),new T.MeshBasicMaterial({
        transparent:true,depthWrite:false,color:0xffdd94}))
      scene.add(mesh);t={mesh};traces.push(t)
    }
    const {mesh}=t
    mesh.visible=true
    mesh.position.lerpVectors(a,b,.5)
    v.subVectors(b,a)
    mesh.scale.set(heavy?3:1,v.length(),heavy?3:1)
    mesh.quaternion.setFromUnitVectors(axis,v.normalize())
    t.life=heavy?.17:.09
  }
  function pool(kind){
    const mark=config.markings?.()||'SE'
    let u=reserves.find(q=>q.kind===kind&&q.mark===mark&&!q.active)
    if(u)return u
    if(foot(kind)){
      const p=actor(scene,kind==='soldier'?8+(serial%2):6+(serial%2),0,0,0)
      p.responseGuard=true;p.g.visible=false
      p.streetFloor=()=>p.level||0
      uniform(p,kind==='soldier',mark)
      u={kind,p,mesh:p.g}
    }else{
      const model=responseVehicle(kind,mark)
      u={...model,kind,response:true,sections:[]}
      if(kind==='patrol')u.spec={mass:1.71}
      u.mesh.visible=false
      scene.add(u.mesh)
      const n=ceil(max(u.length,u.width)/min(u.length,u.width))
      for(let i=0;i<n;i++)u.sections.push({kind:'response',responseUnit:u,h:u.height})
      u.wall=u.sections[0]
      u.take=(id)=>{
        if(u.wrecked||!u.active)return
        const loss=id==='puff'?1:id==='vista'?.32:id==='shotgun'?.22:id==='collision'?.43:.1
        u.damage=min(1,u.damage+loss*(kind==='tank'?.36:kind==='truck'?.85:1))
        if(id!=='collision'&&id!=='puff')report('officer',u)
        if(u.damage>=.999){
          u.wrecked=true;u.speed=u.vx=u.vz=0
          sound.play('crash',u,.78,.8)
          report('wreck',u)
        }
      }
      u.impact=closing=>{
        if(closing>5&&u.stun<=0){
          u.stun=min(1,closing/24)
          if(closing>10)u.take('collision')
          if(kind!=='patrol')u.speed*=.23
        }
      }
    }
    u.mark=mark
    reserves.push(u)
    return u
  }
  function place(u){
    u.level=ground(u.x,u.z)||0
    u.mesh.position.set(u.x,u.level,u.z);u.mesh.rotation.y=u.angle
    const n=u.sections.length,s=sin(u.angle),c=cos(u.angle),barrier=u.kind==='barrier'
    const l=u.length/(barrier?1:n),w=u.width/(barrier?n:1)
    for(let i=0;i<n;i++){
      const b=u.sections[i],t=i-(n-1)*.5
      b.x=u.x+(barrier?s*w:c*l)*t;b.z=u.z+(barrier?c*w:-s*l)*t
      b.w=abs(c)*l+abs(s)*w;b.d=abs(c)*w+abs(s)*l
      b.h=u.height+u.level;b.floor=u.level
    }
  }
  function prepare(u,start,slot=u.kind){
    Object.assign(u,{x:start.x,z:start.z,angle:start.angle,slot,
      active:true,wrecked:false,damage:0,age:0,stun:0,flash:0,wait:2.33,volley:0,
      speed:0,vx:0,vz:0,yawRate:0,recoilTime:0,followSpeed:0,reverse:0,yieldTime:0,yieldCar:null,lastCar:null,
      side:++serial%2?1:-1,path:null,pathTime:0,stuck:0,detour:0,
      sight:false,retire:false,goneFor:0,bearing:0,pitch:0,lost:0,pause:0})
    if(u.p){
      const p=u.p
      p.home=[u.x,u.z,PI/2+u.angle]
      resetActor(p)
      p.level=u.level=ground(u.x,u.z)||0
      p.armed.gun.visible=p.armed.spark.visible=false
      p.additional=false
      if(p.distant)p.distant.visible=false
      p.bump=0;p.guided=false;p.ragdoll=null
      if(p.head)p.head.visible=true
      for(const l of p.limbs)l.arm.visible=l.hip.visible=true
      pose(p)
    }
  }
  function deploy(kind){
    const u=pool(kind),driver=vehicle?.occupied
    const angle=driver&&vehicle.speed>2?driver.angle:player.angle-PI/2
    const start=road.entry(kind,u.p?null:u,heat.last,angle)
    if(!start)return false
    prepare(u,start)
    u.mesh.visible=true
    if(u.p){
      outside.people.push(u.p)
    }else{
      u.step(0,0,0,0);u.aim(0,0);place(u)
      for(const list of barriers)list.push(...u.sections)
      traffic.push(u)
    }
    units.push(u)
    return true
  }
  function leaveTraffic(u){
    u.lastCar=u.yieldCar=null
    for(const list of barriers)for(const b of u.sections)remove(list,b)
    remove(traffic,u)
  }
  // The car changes owners in place. Its mesh, wear and deformed shell
  // now belong to the fleet. Only the driver remains part of dispatch.
  outside.takePatrol=u=>{
    if(u?.kind!=='patrol'||!u.active||u.wrecked||u.recoilTime>0||abs(u.speed)>3||
       dist(u,player)>=3.4||abs((player.level||0)-u.level)>.69||!traffic.includes(u))return null
    const officer=pool('police'),pilot=officer.p
    prepare(officer,u,'patrol')
    pilot.g.visible=false
    boarding.set(officer,u)
    remove(units,u);remove(reserves,u);leaveTraffic(u)
    u.active=false
    return {pilot,barriers,ejected(){
      // The boarding animation owns the pose until traffic.eject adds
      // the driver to people. A late callback cannot reclaim a pooled actor.
      if(boarding.get(officer)!==u)return false
      boarding.delete(officer)
      officer.x=pilot.x;officer.z=pilot.z;officer.level=pilot.level
      pilot.additional=false
      if(!outside.people.includes(pilot))outside.people.push(pilot)
      units.unshift(officer)
      return true
    }}
  }
  function retire(u){
    remove(units,u);u.active=u.mesh.visible=false
    if(u.p){
      const p=u.p
      p.armed.gun.visible=false
      if(p.distant)p.distant.visible=false
      remove(outside.people,p)
    }else{
      if(u.kind==='patrol')vehicle?.resetPatrol?.(u)
      leaveTraffic(u)
    }
  }
  function releaseDrivers(all=false){
    // A city change can remove the adopted fleet car mid-animation
    // before dispatch receives its own reset.
    for(const [officer,car] of boarding)if(all||!car.mesh.parent){
      boarding.delete(officer)
      if(car.pilot===officer.p)car.pilot=null
      retire(officer)
    }
  }
  function reset(){
    if(player.action==='knockdown'){
      player.action='';player.bump=0;player.ragdoll=player.vehicleHit=null
    }
    recovery=0
    releaseDrivers(true)
    for(const u of [...units])retire(u)
    for(const t of traces){t.life=0;t.mesh.visible=false}
    retry=grace=hitLock=prior=searchTime=quiet=scan=nextSlot=0
    heat.reset()
    display()
  }
  function display(){
    const el=config.hud
    if(!el)return
    // Announce only a change of state. Update the bar at roughly one
    // pixel per step, on the same paused game clock that removes stars.
    const remaining=ceil(heat.cooldown*160),code=heat.stars+(remaining?10:0)
    if(code!==image){
      image=code
      el.hidden=!heat.stars
      el.textContent='★'.repeat(heat.stars)+(remaining?'  Escaping':'')
      el.dataset.search=remaining?'yes':'no'
      el.setAttribute('aria-label',heat.stars?'Wanted level '+heat.stars+' of 5'+(remaining?', out of sight, cooling down':''):'Clear')
    }
    if(remaining!==meter){
      meter=remaining
      el.style.setProperty('--cooldown',String(remaining/160))
    }
  }
  function assign(){
    const need=orders[heat.stars].slice()
    for(const officer of boarding.keys())remove(need,officer.slot)
    for(const u of units){
      const i=need.indexOf(u.slot)
      u.retire=i<0||gone(u)
      if(!u.retire)need.splice(i,1)
    }
    return need
  }
  function observe(u){
    if(gone(u)||u.kind==='barrier'||u.retire||u.p&&busy(u.p))return false
    // Use the officer's facing, the patrol's nose or the turret's actual
    // bearing. Looking past a pursuer's back is different from being seen.
    const distance=dist(u,player)
    if(distance>=(u.p?39:65))return false
    const heading=u.p?u.p.angle:PI/2+u.angle+(u.muzzle?u.bearing:0)
    const ahead=(player.x-u.x)*sin(heading)+(player.z-u.z)*cos(heading)
    if(ahead<distance*.2)return false
    const from=u.kind==='truck'?3.19:u.kind==='tank'?2.04:1.47
    return road.sees(u,player,from,1.14,vehicle?.occupied)
  }
  function soldier(u,goal,dt,visible){
    const p=u.p,arm=p.armed
    u.x=p.x;u.z=p.z;u.level=p.level
    if(busy(p)||gone(u)){arm.gun.visible=false;return}
    const distance=dist(u,goal),threat=visible&&heat.stars>=3
    const hold=threat?(arm.military?12:7):visible?1.26:1.4
    p.t+=dt
    u.pathTime-=dt
    if(u.pathTime<=0||u.path&&dist(p,u.path)<.35)u.path=null
    if(u.stuck>.22&&u.pathTime<=0){
      u.path=road.detour(u,goal,true)
      u.pathTime=.86
    }
    const a=face(p,u.path||goal)
    const speed=(distance>hold?min(1.0,distance-hold):0)*(u.retire?1.8:arm.military?5.45:heat.stars>=2?4.7:3.85)
    const x=p.x,z=p.z
    advance(p,dt*speed*sin(a),dt*speed*cos(a),null,dt,(x,z)=>{
      if(!road.space(u,x,z,.32,1.78)||hypot(player.x-x,player.z-z)<.86)return false
      for(const q of units)if(q!==u&&q.p&&hypot(q.x-x,q.z-z)<.8)return false
      return true
    })
    u.stuck=speed>1&&hypot(p.x-x,p.z-z)<speed*dt*.32?u.stuck+dt:0
    if(!speed||threat)p.angle+=turn(face(p,goal)-p.angle)*min(1,dt*10)
    p.level=u.level=ground(p.x,p.z)||0
    u.x=p.x;u.z=p.z
    p.g.visible=true
    if(p.distant)p.distant.visible=false
    arm.gun.visible=threat
    arm.spark.visible=u.flash>0
    pose(p,dt)
    if(threat)arm.aim(atan2((player.level||0)-p.level-.35,max(1,distance)))
    if(u.retire||!visible||u.age<1.42||grace>0||hitLock>0||u.wait>0)return
    if(heat.stars===1&&distance<1.86&&!vehicle?.active){
      // A low-level stop ends in a warning if the player stands still.
      if(player.pace<.1)u.pause=(u.pause||0)+dt
      else u.pause=0
      if(u.pause>1.5){
        heat.reset()
        config.notify?.('Warning issued · You’re free to go',1500)
      }
    }else if(heat.stars===2&&distance<1.63&&!vehicle?.active&&abs(p.level-player.level)<.8){
      u.wait=1.65;hitLock=1.28
      hurt(p,false)
    }else if(threat&&distance<27&&abs(turn(face(p,player)-p.angle))<.2)fire(u,arm.muzzle)
  }
  const muzzle=new T.Vector3(),target=new T.Vector3()
  function fire(u,tip){
    const heavy=u.kind==='tank',auto=u.kind==='truck'
    const from=u.p||u
    if(!road.sees(from,player,heavy?1.93:auto?3.23:1.35,1.08,vehicle?.occupied))return
    const n=u.volley++
    u.flash=heavy?.13:.074
    u.wait=heavy?4.3:auto&&n%3!==2?.126:military(u.kind)?2.14:2.55
    tip.getWorldPosition(muzzle)
    // All the units share one damage clock. There are several visible
    // tracers per burst, and only the opening round can spend that clock.
    const threat=hitLock<=0&&(!auto||n%3===0)
    if(threat)hitLock=1.18
    const impact=threat&&hurt(from,true)!==null
    target.set(player.x,(player.level||0)+(impact?1.03:1.64),player.z)
    if(!impact){
      const angle=face(from,player),side=(n%2?1:-1)*.86
      target.x+=cos(angle)*side;target.z-=sin(angle)*side
    }
    trace(muzzle,target,heavy)
    if(!auto||n%3===0)sound.play(heavy?'explosion':auto?'burst':'pop',from,heavy?.68:.5,heavy?.74:.93)
  }
  function contact(u){
    const along=(player.x-u.x)*cos(u.angle)-(player.z-u.z)*sin(u.angle)
    // Capture the incoming velocity before braking. The pedestrian's
    // articulated solver owns the flight, ground contacts and get-up.
    if(u.kind==='patrol'&&abs(u.speed)>=3&&along*u.speed>=0&&!recovery&&
       !player.ragdoll&&!player.action&&config.knockdown?.(u,10)){
      const side=Math.sign((player.x-u.x)*sin(u.angle)+(player.z-u.z)*cos(u.angle))||u.side
      bumpPath(player,u,side,(x,z)=>road.space(u,x,z,.32,1.77))
      player.vehicleHit.onDeck=(x,z,r)=>config.clear(x,z,r,1.77)
      player.action='knockdown';player.pace=player.crouch=player.t=0
      recovery=getUpGrace;grace=max(grace,recovery)
      sound.play('crash',u,.62,.86)
    }
    // Make space even on a slow nudge or a second car arriving during
    // recovery. A reversing car has to pull forwards to clear the player.
    u.yieldTime=Math.sign(along||u.speed||1)*max(.64,(u.length*.5+.6-abs(along))/2.15)
    u.yieldCar=null
    u.stun=abs(u.yieldTime)+.81;u.speed=u.vx=u.vz=u.reverse=u.stuck=0;u.path=null
  }
  function motor(u,goal,dt,visible,onFoot){
    const tank=u.kind==='tank',armed=!!u.muzzle
    if(u.recoilTime>0){
      road.recoil(u,dt,onFoot)
      place(u)
    }else if(u.yieldTime&&!u.wrecked){
      const from=u.yieldCar||player
      const t=Math.sign(u.yieldTime)*min(dt,abs(u.yieldTime))
      const x=u.x-cos(u.angle)*t*2.15,z=u.z+sin(u.angle)*t*2.15
      if(road.fits(u,x,z,u.angle)&&hypot(x-from.x,z-from.z)>dist(u,from)&&
         (!u.yieldCar||!onFoot||carDistance(u,player.x,player.z,x,z)>=.34)){
        u.yieldTime-=t;u.vx=(x-u.x)/dt;u.vz=(z-u.z)/dt
        u.x=x;u.z=z;place(u)
      }else u.yieldTime=u.vx=u.vz=0
      if(!u.yieldTime)u.yieldCar=null
    }else if(u.kind!=='barrier'&&!u.wrecked&&u.stun<=0){
      const d=dist(u,goal),hold=visible?(tank?16:armed?11:vehicle?.active?5.5:6.4):3.45
      const speed=(tank?14.1:armed?22.5:27)*(u.retire?.51:heat.stars<3?.69:1)
      if(road.drive(u,goal,dt,speed,hold,onFoot))contact(u)
      place(u)
      if(armed){
        const angle=atan2(u.z-goal.z,goal.x-u.x)
        const pitch=atan2((goal.level||0)-u.level-(tank?.86:2.16),max(1,d-(tank?2:0)))
        u.bearing+=T.MathUtils.clamp(turn(angle-u.angle-u.bearing),-dt*(tank?1.2:3),dt*(tank?1.2:3))
        u.pitch+=T.MathUtils.clamp(pitch-u.pitch,-dt,dt)
        u.aim(u.bearing,u.pitch)
        if(visible&&d>(tank?8:4)&&d<54&&u.age>2.7&&grace<=0&&u.wait<=0&&
          abs(turn(angle-u.angle-u.bearing))<.075&&abs(pitch-u.pitch)<.08)fire(u,u.muzzle)
      }
    }else u.vx=u.vz=0
    u.step(dt,u.yieldTime?-Math.sign(u.yieldTime)*hypot(u.vx,u.vz):u.speed,u.flash,u.damage)
  }
  function update(dt,{alive=true,hidden=false,paused=false}={}){
    if(!alive){if(units.length||boarding.size||heat.stars||image)reset();return}
    if(boarding.size)releaseDrivers()
    if(paused||dt<=0)return
    if(recovery&&player.action!=='knockdown')recovery=max(0,recovery-dt)
    clock+=dt
    for(const t of traces)if(t.life>0){
      t.life-=dt;t.mesh.visible=t.life>0&&!hidden;t.mesh.material.opacity=max(0,min(.92,t.life*14))
    }
    if(!heat.stars&&!units.length&&!prior){display();return}
    road.refresh(dt)
    grace=max(grace-dt,recovery);hitLock-=dt;retry-=dt;scan-=dt
    if(heat.stars!==prior){
      if(!prior)grace=max(grace,3.8)
      if(heat.stars===5)grace=max(grace,3)
      retry=nextSlot=0;prior=heat.stars;scan=0
      assign()
    }
    const checking=scan<=0||hidden
    if(checking){
      scan=.172
      for(const u of units)u.sight=!hidden&&observe(u)
    }
    // The driver witnesses the takeover directly until handed to foot AI.
    const seen=!hidden&&(boarding.size>0||units.some(u=>u.sight&&!u.retire&&!gone(u)&&(!u.p||!busy(u.p))))
    // Sight is sampled, not recomputed on every render frame. Retain the
    // confirmed state until the next scan, including the last known point.
    heat.update(dt,seen?(checking?player:heat.last):null)
    if(prior&&!heat.stars)config.notify?.('Escaped',1300)
    if(!heat.stars)quiet+=dt
    else quiet=0
    searchTime=heat.searching?searchTime+dt:0
    if(retry<=0&&heat.stars&&!hidden&&(!heat.searching||searchTime<2.8)&&units.length+boarding.size<9){
      const need=assign()
      const kind=need.length?need[nextSlot%need.length]:null
      if(kind&&deploy(kind)){retry=.49;nextSlot=0}
      else{retry=kind?.36:.86;nextSlot++}
    }
    for(let i=units.length-1;i>=0;i--){
      const u=units[i]
      u.age+=dt;u.flash-=dt;u.stun-=dt;u.wait-=dt
      if(!heat.stars||gone(u))u.retire=true
      const visible=!u.retire&&u.sight&&!hidden
      if(!visible)u.lost+=dt
      else u.lost=0
      if(gone(u))u.goneFor+=dt
      if((!u.p||!u.p.guided)&&
         ((u.retire&&(!gone(u)||u.goneFor>5)||dist(u,player)>125||u.lost>9&&dist(u,player)>57)&&
         (hidden||!road.visible(u))||quiet>16&&dist(u,player)>80)){
        retire(u);continue
      }
      const goal=heat.last
      let destination=goal
      if(u.retire||heat.searching&&dist(u,goal)<7){
        const a=u.retire?atan2(u.z-player.z,u.x-player.x):searchTime*.41+u.side*1.6
        const reach=u.retire?24:8
        destination={x:u.x+reach*cos(a),z:u.z+reach*sin(a)}
      }else if(visible&&!u.p&&!u.muzzle&&vehicle?.speed>6){
        const m=vehicle.occupied,lead=u.side>0?.47:.17
        destination={x:player.x+m.vx*lead,z:player.z+m.vz*lead}
      }
      if(u.p)soldier(u,destination,dt,visible)
      else motor(u,destination,dt,visible,!hidden&&!vehicle?.active)
    }
    display()
  }
  function paint(ctx,k){
    if(!heat.stars)return
    for(const u of units){
      if(u.retire||gone(u))continue
      const x=(u.x-player.x)*k,z=(u.z-player.z)*k
      if(x*x+z*z>116*116)continue
      const force=military(u.kind)
      ctx.fillStyle=force?'#e98434':heat.searching?'#afcfec':Math.sin(clock*10)>0?'#2569e9':'#e64755'
      ctx.strokeStyle='#132838';ctx.lineWidth=2;ctx.beginPath()
      if(!u.p){ctx.moveTo(x,z-7);ctx.lineTo(x+7,z);ctx.lineTo(x,z+7);ctx.lineTo(x-7,z);ctx.closePath()}
      else ctx.arc(x,z,4.7,0,PI*2)
      ctx.fill();ctx.stroke()
    }
  }
  return {report,update,paint,reset,heat,units,get recovering(){return recovery>0},
    stage(stars){reset();heat.stage(stars,player);grace=7;display()}}
}
