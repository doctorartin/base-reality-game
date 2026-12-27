import { channel } from './canal.js'
import { bank } from './vehicle-air.js'
import { intersects } from './layout.js'
const {cos,sin,abs,min,max,hypot,PI}=Math
const joint=-1.475
const doors=[7.84,2.81,-3.08,-7.09]
const stop=(v,lo,hi)=>max(lo,min(hi,v))

// Travel uses the same planar heading as the other vehicles. The bus
// model's forward is +Z. Both halves share one world-space pivot.
function point(out,x,z,a,bend,u,side){
  const rear=u<joint, t=rear?a+bend:a
  const s=rear?joint:0
  out.x=x+s*cos(a)+(u-s)*cos(t)-side*sin(t)
  out.z=z-s*sin(a)-(u-s)*sin(t)-side*cos(t)
  return out
}
function spans(parts,x,z,a,bend){
  for(let i=0;i<parts.length;i++){
    const front=i<6, length=front?(8.78-joint)/6:(8.78+joint)/4
    const u=front?8.78-(i+.5)*length:joint-(i-5.5)*length
    const p=point(parts[i],x,z,a,bend,u,0)
    const t=front?a:a+bend,c=abs(cos(t)),s=abs(sin(t))
    p.w=c*length+s*2.68
    p.d=s*length+c*2.68
  }
}
export function parkBus(m){
  m.bend??=0
  spans(m.spans,m.x,m.z,m.angle,m.bend)
  const k=bank(m)
  m.mesh.position.set(m.x,m.lift+.016+(m.alt||0),m.z)
  m.mesh.rotation.set(-m.pitch-m.nose*k,m.angle+PI/2,m.roll+m.spin*k,'YXZ')
  m.tail.rotation.y=m.bend
  m.joint.rotation.y=m.bend*.5
  m.joint.scale.z=1+2.22*abs(sin(m.bend*.5))
}
export function doorPoint(m,u,side){
  return point({},m.x,m.z,m.angle,m.bend,u,side)
}
export function busDoor(m,player,clear,route,leaving=false){
  let nearest=leaving?Infinity:2.05,door=null
  const kerb=m.doorSide??1
  for(const side of leaving?[kerb,-kerb]:[kerb]){
    for(const u of doors){
      const portal=doorPoint(m,u,1.42*side)
      const d=hypot(player.x-portal.x,player.z-portal.z)
      if(d>=nearest)continue
      const landing=leaving?doorPoint(m,u,2.31*side):player
      if(!clear(m,landing.x,landing.z)||!route(m,portal.x,portal.z,landing))continue
      if(leaving&&m.spans.some(b=>intersects(b,{...landing,w:.68,d:.68})))continue
      nearest=d
      door={portal:{...portal,u,side},landing}
    }
    if(door)break
  }
  return door
}

export function busController(boxes,people,stairs,breakPane,contact,bystander,street,strike){
  const probes=Array.from({length:10},()=>({}))
  let across,obstacle,side,span
  function block(b,p){
    const dx=b.x-p.x,dz=b.z-p.z
    across=(p.w+(b.w??.56))*.5-abs(dx)<(p.d+(b.d??.56))*.5-abs(dz)
    obstacle=b;span=p
    side=Math.sign(across?dx:dz)||1
    return false
  }
  function clear(m,x,z,a,bend,forecast=false,probeOnly=false){
    spans(probes,x,z,a,bend)
    if(street)for(const p of probes)if(!street(m,p,forecast,probeOnly)){
      if(!probeOnly){obstacle=null;span=p}
      return false
    }
    for(const b of boxes){
      if(b.vehicle?.flight||b===channel||b.channel||b.broken||b.vehicle===m||abs(x-b.x)>11+b.w/2||abs(z-b.z)>11+b.d/2)continue
      for(const p of probes)if(intersects(p,b)){
        if(probeOnly)return false
        if(forecast&&(b.shelter||b.vehicle||b.parts||b.kind==='bin'))break
        if(!forecast&&contact?.(m,b,p))break
        if(b.pane&&(forecast||breakPane(b,m)))break
        return block(b,p)
      }
    }
    for(const p of probes){
      if(intersects(p,stairs))return block(stairs,p)
      for(const person of people)
        if(!(person.bump>0)&&abs(p.x-person.x)<p.w*.5+.28&&abs(p.z-person.z)<p.d*.5+.28){
          if(probeOnly)return false
          if(forecast||bystander?.(m,person))continue
          return block(person,p)
        }
    }
    return true
  }
  function drive(m,steer,stick,h){
    // A brief, damped body response leaves the planar spans and steering intact.
    m.contactHold=Math.max(0,m.contactHold-h)
    m.recoil=Math.max(0,m.recoil-h)
    m.pitchRate+=(-89*m.pitch-9*m.pitchRate)*h
    m.rollRate+=(-71*m.roll-8*m.rollRate)*h
    m.pitch=stop(m.pitch+m.pitchRate*h,-.055,.055)
    m.roll=stop(m.roll+m.rollRate*h,-.085,.085)
    const spec=m.spec
    let desired=stick*(stick<0?spec.reverse:spec.top)*(1-(m.wear?.power||0))
    // A short preview of the swept turn brakes before a solid contact.
    // Never modify glass or trigger effects during that preview.
    if(abs(m.speed)>1.3&&desired*m.speed>0){
      const d=stop(m.speed*abs(m.speed)/(2*spec.brake)+.42*Math.sign(m.speed),-6,9)
      const a=m.angle-d*m.steering*.101
      const bend=stop(m.bend*Math.exp(-abs(d)/4.4)-(a-m.angle),-.44,.44)
      if(!clear(m,m.x+d*cos((a+m.angle)/2),m.z-d*sin((a+m.angle)/2),a,bend,true))
        // Ease into a solid head-on stop, but don't auto-brake a
        // glancing pass as though it were a head-on impact.
        if(!obstacle||abs(across?cos(a):sin(a))>.58)
          desired=Math.sign(desired)*min(2.65,abs(desired))
    }
    // A held stick must not erase a rebound on the next substep.
    const backing=m.recoil>0 && desired*m.speed<=0
    const braking=abs(desired)<abs(m.speed)||desired*m.speed<0
    const rate=backing?1.8:braking?spec.brake:spec.launch*(1-.65*(m.speed/spec.top)**2)
    m.braking=braking&&abs(m.speed)>.18
    m.load=braking?0:min(1,abs(desired-m.speed)/3)
    m.speed+=stop((backing?0:desired)-m.speed,-rate*h,rate*h)
    m.steering+=(steer-m.steering)*(1-Math.exp(-h*spec.rack))
    m.hitYaw*=Math.exp(-h*3.2)
    if(!m.speed&&abs(m.hitYaw)<.015){m.vx=m.vz=0;return true}
    const ds=m.speed*h
    const maxTurn=h*spec.grip/abs(m.speed)
    const turn=stop(-ds*m.steering*.101,-maxTurn,maxTurn)*(1-(m.wear?.steer||0))+h*m.hitYaw
    // Bound reverse folding. The rear follows the hitch rather than
    // rotating all 17 metres around the vehicle centre.
    for(let attempt=0;attempt<3;attempt++){
      const a=m.angle+(attempt?0:turn)
      const bend=attempt===2?m.bend:stop(m.bend*Math.exp(-abs(ds)/4.4)-(a-m.angle),-.44,.44)
      m.vx=cos(a)*m.speed;m.vz=-sin(a)*m.speed
      const x=m.x+h*m.vx,z=m.z+h*m.vz
      if(!clear(m,x,z,a,bend))continue
      m.x=x;m.z=z;m.angle=a;m.bend=bend
      parkBus(m)
      return true
    }
    if(!obstacle){
      if(!m.contactHold&&abs(m.speed)>1.3&&strike?.(m,null,span)){
        m.recoil=.21;m.contactHold=.86
        return false
      }
      m.vx=m.vz=m.speed=0;return true
    }
    // All three hinge sweeps failed. Use the normal of the final blocked
    // span, then test one tangent-only move without firing contact effects.
    const normal=abs(across?m.vx:m.vz)
    const tangent=across?m.vz:m.vx
    const fresh=m.contactHold===0
    const direction=Math.sign(m.speed)
    if(fresh){
      if(!obstacle.vehicle&&obstacle.w&&normal>1.3)
        strike?.(m,obstacle,span,across?side:0,across?0:side)
      m.pitchRate=-direction*min(.89,.22*normal)
      m.rollRate=side*min(1.1,.19*normal+.06*abs(tangent))
      m.spring=min(1.12,.32*normal)
    }
    m.contactHold=.86
    if(abs(tangent)>.33*abs(m.speed)){
      const keep=fresh?.85:.997
      const vx=across?0:tangent*keep,vz=across?tangent*keep:0
      const x=m.x+h*vx,z=m.z+h*vz
      if(clear(m,x,z,m.angle,m.bend,false,true)){
        m.x=x;m.z=z;m.speed*=keep;m.vx=vx;m.vz=vz
        parkBus(m)
        return false
      }
    }
    const car=obstacle.vehicle
    if(car&&!car.bus){
      // Keep pressure on a movable car between sweeps. Don't zero the
      // bus just because the next substep still touches the bumper.
      // A pinned car loses its velocity in the secondary sweep, so
      // deceleration is bounded even when the path can't clear.
      // The first impulse was applied at contact, only damp sustained pressure.
      if(!fresh)m.speed*=Math.exp(-h*1.25)
    }else{
      m.speed=fresh&&normal>.45?-direction*min(3.1,normal*.73):0
      m.recoil=m.speed?.21:0
    }
    m.vx=cos(m.angle)*m.speed;m.vz=-sin(m.angle)*m.speed
    return false
  }
  // The unoccupied bus has no motor. Carry a heavy impact through
  // all ten collision spans, including the tail, even on a side hit.
  drive.coast=(m,h,inWater)=>{
    const x=m.x+h*m.vx,z=m.z+h*m.vz
    const a=m.angle+h*stop(m.yawRate,-.27,.27)
    const free=(x,z,a)=>!inWater(x,z)&&clear(m,x,z,a,m.bend,false,true)
    if(free(x,z,a)){
      m.x=x;m.z=z;m.angle=a
    }else{
      // A pinned tail can stop yaw while still allowing translation.
      m.yawRate=0
      if(m.vx&&free(x,m.z,m.angle))m.x=x
      else m.vx=0
      if(m.vz&&free(m.x,z,m.angle))m.z=z
      else m.vz=0
    }
    const drag=Math.exp(-h*(m.airTime?1.15:2.55))
    m.vx*=drag;m.vz*=drag;m.yawRate=stop(m.yawRate,-.27,.27)*drag
    parkBus(m)
  }
  return drive
}
