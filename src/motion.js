import {impactMotion,recoil} from './play/gear-rules.js'
import {attend,putAway,activityPose,pauseAtEnd} from './human/routines.js'
import {neighbours} from './human/notice.js'
import {clearStreetHistory} from './human/identity.js'
import {falls} from './human/falls.js'
import {accepts,remember,observe,react,expressionPose} from './human/state.js'
import {pairedPose,punchPose} from './human/contact.js'
import {fieldPose} from './central/field-motion.js'
import {advanceGait} from './people.js'
import {walkArea} from './central/walk-area.js'
import { sidewalk } from './commuter.js'
import { pose, resetActor } from './people.js'
import { intersects } from './layout.js'
import { MathUtils } from 'three'
const { sin, cos, hypot, atan2, PI, min, max } = Math
const { clamp, smoothstep } = MathUtils
export const dist = (a, b) => hypot(a.x - b.x, a.z - b.z)
export const face = (a, b) => atan2(b.x - a.x, b.z - a.z)
export function advance(p, dx, dz, boxes, dt, localClear=null) {
  const old = { x: p.x, z: p.z }
  const clear = localClear || ((x, z) => !boxes.some((b) => !b.broken && intersects({ x, z, w: 0.6, d: 0.6 }, b)))
  if (clear(p.x + dx, p.z)) p.x += dx
  if (clear(p.x, p.z + dz)) p.z += dz
  const length = dist(p, old)
  if (length > 0.0001 && p.action !== 'fall') {
    const turn = atan2(dx, dz) - p.angle
    p.angle += atan2(sin(turn), cos(turn)) * min(1, dt * 15)
  }
  p.stride += Math.min(length * 3.25,dt*11.3)
  p.pace += (min(1, length / (dt * 3.5 || 1)) - p.pace) * min(1, dt * 16)
}
function act(p, action) {
  p.t = 0
  p.action = action
  p.hit = false
  p.pace = 0
}
export const vistaReach=110
export const reach = 2.32, arcadeReach=17, chaseTime=6
export const getUpGrace=1.65
// Reject a blocked interaction at selection and again at commitment.
export function unobstructed(a,b,boxes,ignoreVehicle,endHeight){
  const dx=b.x-a.x,dz=b.z-a.z
  for(const wall of boxes){
    // At a shared hoop, the two thin open frames have overlapping solid
    // parking boxes. They still block movement, but not each other's view.
    if(ignoreVehicle?.docked&&wall.vehicle?.docked&&Math.abs(wall.z-b.z)<.18)continue
    if(wall.broken||(ignoreVehicle&&(wall.vehicle===ignoreVehicle||wall.responseUnit===ignoreVehicle))||
       (endHeight===undefined&&wall.h<1)||Math.abs(wall.x-a.x)>wall.w/2+Math.abs(dx)||
       Math.abs(wall.z-a.z)>wall.d/2+Math.abs(dz))continue
    const x=(wall.x-a.x)/(dx||1e-8),z=(wall.z-a.z)/(dz||1e-8)
    const w=wall.w/2/(Math.abs(dx)||1e-8),d=wall.d/2/(Math.abs(dz)||1e-8)
    const enter=max(0,x-w,z-d),exit=min(1,x+w,z+d)
    if(enter>=exit)continue
    // For a view ray the eye can see over a low obstruction. For an
    // action retain the separate, conservative player-to-object check.
    if(endHeight!==undefined){
      const low=a.y+(endHeight-a.y)*(endHeight<a.y?exit:enter)
      if(low>(wall.h??Infinity))continue
    }
    return false
  }
  return true
}
export function clearTag(player,p,boxes){
  if(!player.rooftop)return unobstructed(player,p,boxes)
  const eye={x:player.x,y:player.level+1.6,z:player.z}
  return unobstructed(eye,p,boxes.filter(b=>Math.abs(player.x-b.x)>b.w/2||Math.abs(player.z-b.z)>b.d/2),null,(p.level||0)+1.2)
}
const punchDuration = 0.64
export function eligible(p, chasing) {
  // Pursuers can be countered during their windup, too.
  if (!p.g.visible || p.bump>0 || p.ragdoll?.driven) return false
  if(p.responseGuard)return !p.action
  if(p.armsDealer)return !p.action&&p.offerShot
  if (!chasing) return !p.angry && !p.action
  return p.angry && ['run','alert','strike'].includes(p.action)
}
export function social(player, people, obstacles, damage, completed=()=>{},report=()=>{},random=Math.random) {
  // Check a swept disc against already-advanced and waiting walkers. A
  // blocked commuter yields and turns. Pursuers can curve around the queue.
  const localClear=walkArea(obstacles)
  const impacts=falls(obstacles)
  function crowd(p,dx,dz,boxes,dt){
    const area=p.streetClear?(x,z)=>p.streetClear(x,z)&&localClear(x,z):boxes===obstacles?localClear:null
    const clear=(x,z)=>!people.some(o=>{
      if(o===p||!o.g.visible||Math.abs((o.level||0)-(p.level||0))>.68||
         Math.abs(p.x-o.x)>1.4||Math.abs(p.z-o.z)>1.4)return false
      const u=o.x-p.x,v=o.z-p.z,rr=u*u+v*v
      if(rr<.76**2)return x*u+z*v>0
      const k=clamp((x*u+z*v)/(x*x+z*z||1),0,1)
      return (u-k*x)**2+(v-k*z)**2<.76**2
    })
    if(!clear(dx,dz)){
      if(p.angry||p.flee>0){
        for(const a of [1,-1,1.58,-1.58]){
          const x=dx*cos(a)-dz*sin(a),z=dz*cos(a)+dx*sin(a)
          if(clear(x,z))return advance(p,x,z,boxes,dt,area)
        }
      }
      if(p.track)p.dest=1-p.dest
      dx=dz=0
    }
    const x=p.x,z=p.z
    advance(p,dx,dz,boxes,dt,area)
    if(p.streetClear&&p.track&&(dx||dz)&&x===p.x&&z===p.z)p.dest=1-p.dest
  }
  const sees=(p,q)=>unobstructed(p,q,obstacles)
  let refused=false
  function approachClear(p,hug,from=p){
    const len=dist(from,player),amount=len-(hug?.41:.8)
    if(len<.002)return false
    // The last step into a pair may not pass through a third body.
    // Test the swept segment once when the interaction is committed.
    if(amount>.05){
      const vx=(player.x-from.x)*amount/len,vz=(player.z-from.z)*amount/len
      for(const q of people){
        if(q===p||!q.g.visible||q.cycle||Math.abs((q.level||0)-(p.level||0))>.74)continue
        const u=q.x-from.x,v=q.z-from.z
        if(Math.abs(u)>2.6||Math.abs(v)>2.6)continue
        const k=clamp((u*vx+v*vz)/(amount*amount),0,1)
        if(k>0&&(u-k*vx)**2+(v-k*vz)**2<.41**2)return false
      }
    }
    const n=Math.ceil(Math.abs(amount)/.14)
    for(let i=1;i<=n;i++){
      const s=amount*i/(n*len)
      const x=from.x+(player.x-from.x)*s,z=from.z+(player.z-from.z)*s
      if(!localClear(x,z)||p.streetClear&&!p.streetClear(x,z)||
        p.shoeFloor&&Math.abs(p.shoeFloor(x,z,p.level)-p.level)>.26)return false
    }
    return true
  }
  let special=false,asked=false,mercy=false,verdict=0
  let partner, origin, recovery, ranged, remaining=0, respite=0
  let alertDelay=0
  let drill
  function endDrill(){
    if(!drill)return
    drill.active=false
    drill=null
  }
  const local=neighbours(player,people,sees,random,act)
  function provoke(exclude,owner,delay=0){
    alertDelay=delay
    remaining=chaseTime
    local.incident(exclude,owner)
  }
  function plead(p){
    if(!p?.angry||asked||partner||player.action||!remaining||!p.g.visible||
       dist(p,player)>=reach||!unobstructed(player,p,obstacles))return false
    verdict=0
    asked=true
    partner=p
    player.angle=face(player,p)
    act(player,'plead')
    act(p,'pause')
    return true
  }
  function start(p, hug, item) {
    const vista=item==='vista'&&!hug
    const chasing = people.some((other) => other.angry)
    if (!p || player.action || (chasing && hug) || !eligible(p, chasing) ||
        dist(p,player)>=(vista?vistaReach:item==='pop'&&!hug?(p.angry?24:arcadeReach):reach)||!clearTag(player,p,obstacles))
      return false
    const distanceAction = !hug && (item==='pop'||vista)
    const seated=!p.guest&&(p.resting||p.cycle)
    const mark=seated?p.dailyExit?.():p
    if(!distanceAction&&!p.guest&&(!mark||dist(player,mark)>reach||!approachClear(p,hug,mark)))return false
    if(seated)p.leaveDaily?.(mark)
    ranged=distanceAction
    refused=hug&&!accepts(p)
    if(refused){
      player.angle=face(player,p)
      p.angle=player.angle+PI
      partner=p
      act(player,'offer');act(p,'decline')
      react(p,'decline',1.56,player.x,player.z)
      remember(p,'decline')
      return true
    }
    player.pry=!hug&&item==='crowbar'
    player.combo=!hug&&item==='bat'
    special = !hug && (ranged || item==='bat')
    partner = p
    origin = { x: p.x, z: p.z }
    player.angle = face(player, p)
    p.angle = player.angle + PI
    act(player, hug ? 'hug' : 'strike')
    act(p, hug ? 'hug' : 'brace')
    return true
  }
  function update(dt, alive, pressure=0) {
    impacts.begin(pressure)
    respite=max(0,respite-dt)
    if(player.action==='knockdown')respite=max(respite,getUpGrace)
    if(drill&&(drill.step()||!alive))remaining=dt
    if(remaining>0&&!partner&&!drill?.waiting){
      remaining=max(0,remaining-dt)
      if(!remaining){
        endDrill()
        asked=false
        for(const p of people){
          p.pacified=false
          if(p.angry){p.angry=false;act(p,'')}

        }
      }
    }
    if(!alive&&partner){
      if(['hug','brace','pause','decline'].includes(partner.action))act(partner,'')
      partner=null;refused=mercy=player.combo=player.pry=false;verdict=0
    }
    player.t += dt
    const t = player.t
    if(partner&&refused){
      if(t>=.83){
        act(player,'');act(partner,'')
        partner=null;refused=false
      }
    }else if(partner&&player.action==='plead'){
      if(t>=.88&&!verdict)verdict=random()<.5?1:-1
      if(t>=1.72){
        respite=.42
        const p=partner
        if(verdict>0){
          p.pacified=true
          p.angry=false
          p.angle=player.angle+PI
          origin={x:p.x,z:p.z}
          mercy=true;ranged=false
          act(player,'hug');act(p,'hug')
          report('Plea accepted')
        }else{
          act(player,'');act(p,'run');partner=null
          report('Plea refused · Keep moving')
        }
        verdict=0
      }
    }else if (partner) {
      const p = partner,
        hug = player.action === 'hug'
      if (hug || !player.hit) {
        const clock=mercy?t*1.8:t
        if(!ranged&&!p.guest){
          player.angle=face(player,p);p.angle=player.angle+PI
        }
        const len = dist(origin, player),
          end = ranged ? len : hug ? 0.41 : 0.8
        const f =
          smoothstep(clock, 0, hug ? 0.46 : 0.25) *
          (1 - end / (len || 1)) *
          (hug ? 1 - smoothstep(clock, 1.52, 2.08) : 1)
        p.x = origin.x + (player.x - origin.x) * f
        p.z = origin.z + (player.z - origin.z) * f
        if (!hug && t >= (player.combo?.38:.26)) {
          player.hit = true
          p.angry = false
          act(p, 'fall')
          p.staysDown=special
          remember(p,'hurt',player.x,player.z)
          const reaction=completed(false,p,special,origin)
          if(!player.rooftop)provoke(p,null,reaction?.alertDelay)
        }
      }
      if (t > (mercy ? 2.08/1.8 : hug ? 2.08 : player.combo ? 2.95 : punchDuration)) {
        if(hug){
          remember(p,mercy?'forgiven':'hug',player.x,player.z)
          react(p,'pleased',2.45,player.x,player.z)
          react(player,'pleased',1.3,p.x,p.z)
          if(!mercy){completed(true,p);local.notice(p,'hug')}
        }
        mercy=false
        act(player, '')
        act(p, hug ? '' : p.action)
        if (!hug&&!player.combo) p.t = 0.38
        player.pry=player.combo=false
        partner = null
      }
    }
    if (player.action === 'ouch' && t > recovery) act(player, '')
    for (const p of people) {
      if(p.responseGuard&&!p.action&&!p.bump&&!p.ragdoll?.driven)continue
      if(p.armsDealer&&!p.action){
        p.angry=false;p.t+=dt;p.pace=0
        observe(p,player,dist(p,player),dt,sees)
        pose(p)
        continue
      }
      putAway(p)
      if(!p.guest)p.reverse=false
      const scripted=drill&&(p===drill.close||p===drill.far)
      if(scripted&&drill.waiting){
        p.angle=face(p,player)
        pose(p)
        continue
      }
      if(p.armed){p.armed.gun.visible=false;p.armed.wait-=dt}
      if(p.guided||p.action||p.flee>0||p.bump)p.leaveDaily?.()
      if(p.guided){pose(p);continue}
      if (!p.g.visible && !p.angry && !p.ragdoll && p.action !== 'fall') continue
      // Freeze pursuit timers too: a paused strike cannot land during the plea.
      if(p.angry&&(player.action==='plead'||mercy)){
        p.angle=face(p,player)
        p.pace=0
        pose(p)
        const sign=p===partner&&verdict
        const hand=p.limbs[1]
        hand.arm.rotation.set(sign?-1.48:-.28,sign?.45:-.52,sign?.36:.07)
        hand.elbow.rotation.set(sign?-.62:-2.58,0,sign?0:-.22)
        p.trunk.rotation.z=sign?-.08:.09+.03*sin(t*6)
        continue
      }
      p.t += dt
      const d = dist(player, p)
      observe(p,player,d,dt,sees)
      if(p.bump>0&&!p.gentle&&(!p.flightSeen||p.bump>p.flightSeen+.01)){
        remember(p,'hit')
        local.notice(p,'impact')
      }
      p.flightSeen=p.bump||0
      if (p.bump>0) {
        pose(p)
        const arc=sin(PI*p.bump/.62)
        if(p.gentle){
          p.body.rotation.z=p.side*arc*.12
          for(const limb of p.limbs)limb.hip.rotation.x+=limb.s*.32*sin(p.bump*16)
          continue
        }
        if(impacts.apply(p,dt,d))continue
        // Constant gravity, with a shorter flight after a glancing contact.
        const time=.62-p.bump, up=2.1+p.tumble*3.5
        const airborne=Math.max(0,time*(up-14*time))
        const roll=p.tumble*arc
        p.body.position.y+=airborne
        p.body.rotation.x+=p.spin*roll*1.23
        p.body.rotation.z=p.side*arc*(.64+p.tumble*.83)
        for(const limb of p.limbs){
          limb.knee.rotation.x+=roll*1.14
          limb.arm.rotation.z+=limb.s*arc*.86
        }
        continue
      }
      if(p.playImpact){
        const beat=impactMotion(p,dt,(x,z,step)=>crowd(p,x,z,obstacles,step))
        if(p.action==='flinch'){pose(p);recoil(p,beat);continue}
      }
      if (p.action === 'fall') {
        if (!p.playImpact&&p.t < 0.36) {
          crowd(p, -sin(p.angle) * dt * 1.35, -cos(p.angle) * dt * 1.35, obstacles, dt)
          p.pace = 0
        }
        if(p.staysDown)p.t=min(p.t,1.83)
        else if(p.t>=2.6)act(p,'')
      } else if (p.angry && alive) {
        p.angle = face(p, player)
        if (p.action === 'alert' && p.t > 0.48+alertDelay) act(p, 'run')
        if(p.armed&&p.action==='run'&&d<23&&player.level<1.6&&(scripted||unobstructed(p,player,obstacles))){
          p.pace=0
          const a=p.armed
          a.gun.visible=true
          if(a.wait<=0&&!respite&&!partner&&player.action!=='down'){
            if(scripted){
              a.wait=1.58
              const clear=drill.clear(p)
              a.spark.visible=clear
              if(clear){
                respite=.39
                if(damage(p,true,true))act(player,'down')
              }
            }else{
              a.wait=1.03;respite=.39
              const result=damage(p,true)
              if(result!==null){recovery=.43;act(player,result?'down':'ouch')}
            }
          }
          a.spark.visible=scripted?a.spark.visible&&a.wait>1.48:a.wait>.93
        }else if (p.action === 'run') {
          const step = min(4.05 * dt, max(0, d - 0.82))
          crowd(p, sin(p.angle) * step, cos(p.angle) * step, obstacles, dt)
          if (dist(p, player) < 0.95) act(p, 'strike')
        } else if (p.action === 'strike') {
          if (!p.hit && p.t > 0.265) {
            p.hit = true
            if (!player.combo&&!mercy && player.action!=='plead' && !respite && d < 1.17 && player.action !== 'down' && unobstructed(p,player,obstacles)) {
              if(scripted){
                // Damage is independent of locomotion and never resets a roll.
                if(!partner&&drill.clear(p)){
                  respite=.39
                  if(damage(p,false,true))act(player,'down')
                }
              }else{
                // Another pursuer can interrupt the pair. Never replay contact
                // or let pair cleanup override a knockout or shorten recovery.
                const lockout = player.action === 'ouch' ? recovery : partner ? punchDuration : 0
                recovery = max(0.49, lockout - player.t)
                if (partner?.action === 'brace') act(partner, 'run')
                partner = null
                respite=1.35
                const ko = damage()
                act(player, ko ? 'down' : 'ouch')
              }
            }
          }
          if (p.t > 1.45) act(p, 'run')
        }
      } else if (!alive && p.angry) {
        p.angry = false
        act(p, '')
      } else if(p.ragdoll?.kind==='bump'&&!p.action&&!p.angry){
        p.pace=0
      } else if(p.flee>0&&!p.action){
        p.flee=max(0,p.flee-dt)
        const x=p.x,z=p.z,step=dt*3.65
        crowd(p,sin(p.escape)*step,cos(p.escape)*step,obstacles,dt)
        if(hypot(p.x-x,p.z-z)<step*.3)p.escape+=1.3
      } else if(!p.action&&attend(p,player,d,dt,crowd,obstacles)){
        // Give the player some space without pushing anyone through a wall.
      } else if(!p.action&&p.daily?.(dt,player,crowd)){
        // Walking to a seat, mounting a bike, pausing or talking.
      } else if(p.streetClear&&p.wait>0&&!p.action){
        p.wait-=dt;p.pace=0
      } else if(p.track&&!p.action){
        const q=p.track[p.dest],dx=q.x-p.x,dz=q.z-p.z,len=hypot(dx,dz)
        if(len<.1){p.dest=1-p.dest;pauseAtEnd(p,random)}
        const step=min(len,dt*(p.walkSpeed||1))
        const turn=atan2(dx,dz)-p.angle
        const delta=atan2(sin(turn),cos(turn))
        if(d>1.24&&len>.1&&Math.abs(delta)<.6)crowd(p,dx*step/len,dz*step/len,obstacles,dt)
        else{
          p.pace=0
          if(d>1.24&&len>.1)p.angle+=clamp(delta,-3.96*dt,3.96*dt)
        }
      } else if (p.head && p.walker && !p.action) {
        sidewalk(p,player,d,dt,crowd,obstacles)
      } else if (p.walker && !p.action && d > 2.65) {
        const x = p.x
        crowd(p, p.direction * dt * (1.12 + 0.18 * Math.cos(p.home[0])), 0, obstacles, dt)
        if (x === p.x || Math.abs(p.x - p.home[0]) > p.route)
          p.direction = -Math.sign(p.x - p.home[0] || p.direction)
      } else if (!p.action) {
        p.pace = 0
        const look=d<3.6&&(p.guest||p.mind?.noticed)?face(p,player):p.home[2]
        const offset=look-p.angle
        p.angle+=clamp(atan2(sin(offset),cos(offset)),-dt*2,dt*2)
      }
      if(p.nwCold&&!p.ragdoll&&d>10&&p.far&&p.head&&!p.action&&!p.bump&&!p.angry&&!p.guided&&!p.dog&&
        !p.armed?.gun.visible&&!p.chat&&!p.cycle&&!p.resting&&!p.flee&&!p.outing&&p!==partner){
        // Maintain C's analytic gait filter at every tick. Delay only the
        // invisible joint transforms. The current camera makes the final call.
        p.nwDeferred=true
        p.g.position.set(p.x,p.level||0,p.z)
        p.g.rotation.y=p.angle
        advanceGait(p)
        continue
      }
      pose(p)
      if(p.nwField){
        const approaching=p===partner&&(p.action==='hug'||p.action==='brace')&&!ranged
        if(approaching){
          // As the mark approaches then releases, keep heel contacts live.
          const backing=p.reverse
          p.reverse=p.action==='hug'&&(mercy?t*1.8:t)>1.52
          fieldPose(p,dt,true,true)
          p.reverse=backing
        }else{
          // Blend the last part of a rise into this person's normal idle,
          // including their grounded foot placement, before the state ends.
          const rising=p.ragdoll?.kind==='fall'&&!p.staysDown&&p.t>2.36
          const sliding=p.ragdoll?.replant
          fieldPose(p,dt,!sliding&&!p.far&&!p.guided&&!p.cycle&&!p.resting,rising)
        }
      }
      if(!p.action&&!p.angry&&!p.flee)p.dailyPose?.()
      else if(p.flee>0&&!p.action&&!p.nwPose){
        p.trunk.rotation.x+=.22
        for(const l of p.limbs)l.elbow.rotation.x-=.92
      }
      if(p.armed?.gun.visible){
        p.limbs[0].arm.rotation.set(-1.38-(p.armed.spark.visible?.2:0),0,-.1)
        p.limbs[0].elbow.rotation.set(-.23,0,0)
        p.limbs[1].arm.rotation.set(-1.17,.23,.09)
        p.limbs[1].elbow.rotation.set(-.56,-.44,-.15)
      }
      expressionPose(p,dt)
      activityPose(p)
      if(p.ragdoll||p.action==='fall')impacts.apply(p,dt,d)
      if(p===partner&&player.combo&&t>.8){
        const pulse=max(0,cos((t-.86)*PI/.24))**5
        p.body.position.y+=pulse*.085;p.trunk.rotation.z+=pulse*.21
      }
    }
  }
  return {
    impacts,
    pose(dt,bike=null,landing=null){
      if(player.mind){
        const m=player.mind
        if((m.clock+=dt)>=m.until)m.mood='rest'
      }
      expressionPose(player,dt)
      // Reuse the player's reserved solver slot. A patrol hit retains
      // control until the body has settled and the feet are replanted.
      if(player.action==='knockdown'){
        if(!impacts.apply(player,dt)){
          player.bump=0;player.vehicleHit=null
          act(player,'')
        }
        return
      }
      if(player.ragdoll||bike!==null||landing!==null||player.action==='down')impacts.apply(player,dt,0,bike,landing)
      if(partner)pairedPose(player,partner,mercy?player.t*1.8:player.t,refused)
      else for(const p of people){
        if(p.action==='strike'&&p.g.visible&&p.angry&&dist(p,player)<1.17&&!p.armed?.gun.visible)
          punchPose(p,player,p.t)
      }
    },
    rehearse(test){
      drill=test
      remaining=chaseTime
      for(const p of [test.close,test.far]){
        p.angry=true
        p.angle=face(p,player)
        act(p,'alert')
        if(p.armed)p.armed.wait=1.1
      }
    },
    witness(p){if(p)remember(p,'hurt');if(!player.rooftop)provoke(p)},
    start,plead,
    get verdict(){return verdict},
    get asked(){return asked},
    update,
    claim(owner){provoke(null,owner)},
    collide(p){
      p.guided=false;p.angry=false;p.staysDown=false
      act(p,'fall');remember(p,'hurt');completed(false,p,false);provoke(p)
    },
    get remaining(){return remaining},
    reset() {
      endDrill()
      player.bump=0
      player.pry=player.combo=asked=mercy=special=refused=false
      verdict=remaining=respite=alertDelay=0
      partner = null
      clearStreetHistory()
      for (const p of [player, ...people]) resetActor(p)
    },
    get partner() {
      return partner
    },
  }
}
// Pick one view for a paired interaction. The marks belong to the running
// gesture. Camera selection never moves a participant or the prop.
export function interactionView({end,offset,prop},yaw,level,aspect,clear){
  const player={x:end.x+offset.x,z:end.z+offset.z}
  const x=(player.x+end.x+prop.x)/3,z=(player.z+end.z+prop.z)/3
  const marks=[player,end,prop],candidates=[]
  for(const length of [aspect<1?2.34:2.84,1.94]){
    for(let i=-7;i<=7;i++){
      const delta=i*PI/12,dx=sin(yaw+delta),dz=cos(yaw+delta)
      // Project the three subjects onto the horizontal camera plane.
      // Prefer readable silhouettes, then the smallest change of heading.
      const [a,b,c]=marks.map(p=>((p.x-x)*dz-(p.z-z)*dx)*length/
        (length-(p.x-x)*dx-(p.z-z)*dz))
      const gap=min(absGap(a,c),absGap(b,c))
      const score=min(.58,absGap(a,b))+min(.33,gap)+.23*cos(delta)+.1*length
      candidates.push({x:x+dx*length,y:level+1.97,z:z+dz*length,dx,dz,score})
    }
  }
  const from=p=>({x:p.x,y:level+1.37,z:p.z})
  for(const pos of candidates.sort((a,b)=>b.score-a.score)){
    if(!clear(from(player),pos)||!clear(from(end),pos))continue
    // A clear centre ray alone can still leave a wall across the lens.
    if(![-.38,.38].every(d=>clear(from({x,z}),{
      x:pos.x+d*pos.dz,y:pos.y,z:pos.z-d*pos.dx})))continue
    return {pos,x,z}
  }
  return null
}
function absGap(a,b){return Math.abs(a-b)}

// Sweep a padded camera boom. Pivot steeply down instead of crossing a wall.
export function orbit(p, yaw, pitch, inside, boxes, wide, overview, street = false) {
  const boom = inside ? 2.35 : wide ? 4.25 : 3.26
  const lift = inside ? 1.27 : 1.55
  let length = boom
  const dx = sin(yaw),
    dz = cos(yaw)
  // Keep the 7 cm boom samples and the inside wall tests identical.
  // Reject distant cars, kiosks and shell barriers once per frame, rather
  // than rescan the entire city for every single sample along the boom.
  let stop=boom
  if(inside)for(let s=.07;s<=stop;s+=.07){
    if(Math.abs(p.x+s*dx)>3.74||Math.abs(p.z+s*dz)>2.72){
      stop=s
      length=max(.025,s-.09)
      break
    }
  }
  const alongX=Math.abs(dx)*boom,alongZ=Math.abs(dz)*boom
  for(const b of boxes){
    if(b.broken||Math.abs(p.x-b.x)>alongX+b.w*.5+.24||
        Math.abs(p.z-b.z)>alongZ+b.d*.5+.24)continue
    for(let s=.07;s<=stop;s+=.07){
      if((b.h??1.4)>lift-.3+pitch*s&&
         Math.abs(p.x+s*dx-b.x)<b.w*.5+.24&&Math.abs(p.z+s*dz-b.z)<b.d*.5+.24){
        stop=s
        length=max(.025,s-.09)
        break
      }
    }
  }
  // With the full streets in place, backing up against a parked vehicle
  // must not rotate a door view into a vertical shot of the player's head.
  const tight=street&&!inside&&!overview
  const rise=(1-smoothstep(length,.1,boom*.85))*(tight?.136*length:inside?2.38:2.9)
  const y = max(0.57, lift + pitch * length + rise)
  const cam = { x: p.x + dx * length, y: y + (p.level || 0), z: p.z + dz * length }
  const extra = overview * (wide ? 48 : 65)
  cam.y += extra
  if (!inside && overview < 0.026 && Math.abs(cam.x) < 4.98 && cam.z < 5.7 && cam.z > 0)
    cam.y = min(cam.y, 4.1)
  // Centre on the avatar as we rise to the plan view.
  const trail = length * (1 - smoothstep(overview, 0.35, 1))
  cam.x = p.x + dx * trail
  cam.z = p.z + dz * trail
  cam.pitch = -atan2(cam.y - (p.level || 0) - (tight?1.55-.05*smoothstep(length,.38,1.53):inside?1.22:1.5),trail)
  if (!inside && pitch < -0.19)
    cam.pitch += (-pitch - 0.19) * 0.73 * (1 - overview) * smoothstep(length, 0.5, 2)
  return cam
}
