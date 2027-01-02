import {marina} from './play/marina.js'
import {streetMarks} from './play/markings.js'
import {plates,fleetDetail} from './play/garage.js'
import {cargoLift,restoreVehicle,steerBoat,driftBoat} from './play/handling.js'
import {movingFixtures,resetStruck} from './creator/displacement.js'
import {instantiate,packageBlocked,riderPose,vehicleFits} from './play/mobility.js'
import {launchRoadster,flyRoadster,seriousImpact} from './tesla-stunt.js'
import {vehicleMargin} from './playable.js'
import {es} from './malmo/places.js'
import {touches} from './creator/contract.js'
import {roadY,inside,along} from './stockholm/streets.js'
import {S} from './stockholm/places.js'
import {traffic,streetAt} from './traffic.js'
import {sound} from './soundscape.js'
import {doorwayRig,boardingPose} from './boarding.js'
import {damagedControl,rollWheels} from './tyres.js'
import { busController, parkBus, busDoor } from './transit.js'
import { kick,land,bank,transfer,bikeFlight } from './vehicle-air.js'
import { glassPool, paneState, collapse, foldStop } from './glass.js'
import { intersects } from './layout.js'
import { startMotion,clamp,pedal,startSpinout,spinoutStep } from './chassis.js'
import {cast,bumpPath} from './contacts.js'
import { channel } from './canal.js'
import { integrate } from './backend.js'
import {bodywork} from './bodywork.js'
import {boxContact,contact,approach,trafficVelocity,resolveImpact,wallImpact,wallGlide,wallReach,alignWall,destabilise,settle,openFrame,shock} from './impact.js'
import { tracks, tilt, rearLights, tailSignal } from './drive-effects.js'
const {abs,sin,cos,hypot,PI,min,max}=Math
const duration=.74
// Only the rendered, recessed channel is water. The schematic blue map is
// not bathymetry. The real bridge, parapets, doors and banks retain solids.
export const inWater=(x,z)=>x>71.5&&x<98.5&&z>-43&&z<59&&(z<12||z>32)
const stairs={x:0,z:3.17,w:8.9,d:4.36,h:.93}
export function supported(x,z){
  return !inWater(x,z)&&!(abs(x)<4.45&&z>=1&&z<5.35)
}
function asphalt(m,x,z){return x>=-53.5&&x<102&&z>m.road.edge(x,-1)&&z<m.road.edge(x,1)}
function grade(m,x,z){
  if(x< -53.5||x>102)return 0
  if(x>=-14.7&&x<=21.6&&abs(z-m.road.axis(x))<1.14 ||
     x>=-24&&x<=-19.3&&abs(z-m.road.axis(x))<.8)return .105
  const dist=min(abs(z-m.road.edge(x,-1)),abs(z-m.road.edge(x,1)))
  return dist<.19 ? .085*(1-dist/.19) : asphalt(m,x,z)?.012:0
}
function bounds(v,x,z,angle,out){
  const a=abs(cos(angle)),b=abs(sin(angle))
  out.x=x;out.z=z
  out.w=a*v.length+b*v.width
  out.d=b*v.length+a*v.width
  return out
}
function overlaps(v,box,b,c,s){
  if(!intersects(box,b))return false
  const x=box.x-b.x,z=box.z-b.z
  return 2*abs(x*c-z*s)<v.length+b.w*abs(c)+b.d*abs(s) &&
    2*abs(x*s+z*c)<v.width+b.w*abs(s)+b.d*abs(c)
}
export function ride(outside, player, notify, crash=()=>false, camera, observeContact){
  const {fleet,people,boxes,scene}=outside
  const port=marina(outside,player,notify)
  const ground=(m,x,z)=>m.stock?roadY(x-S,z-S):0
  const roadLevel=(m,x,z)=>ground(m,x,z)+(m.stock||m.place ? .018:grade(m,x,z))
  const marks=tracks(scene,roadLevel)
  const stats={impacts:0,slides:0,marks:0,peak:0,signs:0,bumps:0,rails:0,scrapes:0,trees:0,bikes:0,wheels:0}
  Object.assign(stats,{totaled:0,roofs:0,dents:0,parts:0,kicks:0,shattered:0,smoke:0,sparks:0})
  const glass=glassPool(scene)
  const shell=bodywork(scene,boxes,stats,glass,ground,(b,x,z)=>{
    const m=b.from
    if(inWater(x,z)||m.place&&!m.place.clear(x,z))return false
    if(m.stock?!outside.stockholm.street(x-S,z-S,.23):!m.place&&outside.malmo?.nav.safe(x,z,0,.25)===false)return false
    for(const o of boxes){
      if(o.broken||o.vehicle||o.fragment||o.channel||o.h<b.y)continue
      if(abs(x-o.x)<o.w*.5+.17&&abs(z-o.z)<o.d*.5+.17)return false
    }
    return true
  })
  let loadContact
  const cargo=cargoLift(outside,notify,(m,obj,x,z)=>{
    const r=hypot(obj.w,obj.d)*.5
    if(inWater(x,z)||personAt(x,z,r+.33))return false
    if(m.place){
      if(!m.place.roomClear(x,z,null,r)||m.place.clearance(x,z)<r)return false
    }else if(m.stock?!outside.stockholm.street(x-S,z-S,r):outside.malmo?.nav.safe(x,z,0,r,null,true)===false)return false
    loadContact=boxes.find(b=>!b.broken&&b!==obj&&b!==obj.wall&&b.vehicle!==m&&
      abs(b.x-x)<(b.w+obj.w)*.5&&abs(b.z-z)<(b.d+obj.d)*.5)
    if(loadContact)loadContact={obstacle:loadContact,x,z}
    return !loadContact
  })
  let impactView=0,offenceTime=0,rubTime=0,rubSound=0
  function reportCollision(m,hit){
    if(offenceTime||m!==v||mode!=='driving')return
    offenceTime=.85
    outside.onTrafficOffence?.('collision',m,hit)
  }
  const falling=[],bumped=[],debris=movingFixtures()
  Object.assign(stats,{panes:0,rolls:0,airborne:0,shelters:0,steadies:0,tumbles:0})
  function breakPane(b,m){
    if(!glass.hit(b,m))return false
    stats.panes++
    refreshShadow()
    notify('Glass broke',750)
    return true
  }
  const stops=[...new Set(boxes.map(b=>b.shelter).filter(Boolean))]
  const rollBus=busController(boxes,people,stairs,breakPane,busContact,passPerson,(m,p,forecast,probeOnly)=>
    m.place?m.place.clearance(p.x,p.z)>1.59&&(m.place.citySolid?!m.place.citySolid(p.x,p.z,1.59,probeOnly?null:districtImpact(m,!forecast)):m.place.roomClear(p.x,p.z,null,1.59)):
    m.stock?outside.stockholm.street(p.x-S,p.z-S,1.59):
    !outside.malmo||outside.malmo.nav.safe(p.x,p.z,0,1.59,probeOnly?null:districtImpact(m,!forecast),true),busStrike)
  let support=0
  function toss(m,force,side,lever=0){
    if(kick(m,force,side,lever)){
      stats.airborne++
      if(m.rollSpeed)stats.rolls++
    }
  }
  // At most four independently moving proxies, including two bicycles.
  // Leave the next contact solid if the active budget is full.
  function loose(m){
    return (m!==v||mode==='diving')&&(m.vx||m.vz||m.airTime||m.yawRate||m.tumble)
  }
  // Check a few metres around the contact only. Tall fixed obstacles
  // block the entire arc. Low racks can clear underneath it, never at
  // touchdown. Reserve the other moving bicycle's landing as well.
  function releaseBike(m,nx,nz,side,speed,source){
    if(m.docked&&m.dock){
      const a=m.dock.angle
      nx=-cos(a);nz=sin(a)
    }
    const nearby=boxes.filter(b=>!b.broken&&b.vehicle!==m&&
      abs(b.x-m.x)<7+b.w/2&&abs(b.z-m.z)<7+b.d/2)
    const end={w:m.wall.w,d:m.wall.d}
    const lateralX=sin(source.angle),lateralZ=cos(source.angle)
    const sourceWidth=source.bus?source.width:abs(lateralX)*source.wall.w+abs(lateralZ)*source.wall.d
    const clearance=(sourceWidth+abs(lateralX)*end.w+abs(lateralZ)*end.d)*.5+.09
    return bikeFlight(m,nx,nz,side,speed,(dx,dz)=>{
      end.x=m.x+dx;end.z=m.z+dz
      const c=cos(m.angle),s=sin(m.angle)
      if((m.place||m.stock||outside.malmo)&&vehicleMargin(m,end.x,end.z,c,s)<.02)return false
      if(m.place?packageBlocked(m,end.x,end.z,c,s):m.stock?outside.stockholm.blockedCar(m,end.x,end.z,c,s):
        outside.malmo?.nav.car(m,end.x,end.z,c,s,null,true))return false
      if(!supported(end.x,end.z)||personAt(end.x,end.z,1.2)||intersects(end,stairs))return false
      // Keep the landing out of the moving vehicle's path even when an
      // oblique front corner made first contact.
      if(abs((end.x-source.x)*lateralX+(end.z-source.z)*lateralZ)<clearance)return false
      for(const b of nearby){
        if(intersects(end,b))return false
        if(b.vehicle===source||b.vehicle?.bike||b.h<=1.1&&!b.vehicle)continue
        // Segment vs the support expanded by the bicycle's half extents.
        const x=b.x-m.x,z=b.z-m.z,w=(b.w+end.w)*.5,d=(b.d+end.d)*.5
        const u=(x-w)/(dx||1e-8),v=(x+w)/(dx||1e-8),a=(z-d)/(dz||1e-8),c=(z+d)/(dz||1e-8)
        if(max(0,min(u,v),min(a,c))<min(1,max(u,v),max(a,c)))return false
      }
      return !bikesHit.some(b=>b.flight&&abs(b.flight.x+b.flight.dx-end.x)<(b.flight.w+end.w)*.5&&
        abs(b.flight.z+b.flight.dz-end.z)<(b.flight.d+end.d)*.5)
    })
  }
  function push(m,other,across,normal,p){
    if(other===v||other.flight)return 0
    const nx=across?normal:0,nz=across?0:normal
    const closing=(m.vx-other.vx)*nx+(m.vz-other.vz)*nz
    if(closing<=.002)return 0
    if(!loose(other)){
      let awake=0
      for(const body of fleet)if(loose(body)&&++awake>=4)return 0
    }
    const side=Math.sign((p.x-other.x)*sin(other.angle)+(p.z-other.z)*cos(other.angle))||1
    if(other.bike){
      if(!other.hitTime&&bikesHit.length>=2)return 0
      tip(other,closing>3?1:.28,side)
      if(closing<1.15||other.docked&&closing<3)return 0
      if(!m.bike&&closing>=3){
        if(other.rest||other.airTime||other.noLanding>0)return 0
        const flight=releaseBike(other,nx,nz,side,closing,m)
        if(!flight){other.noLanding=.22;return 0}
        other.flight=flight
      }
      other.docked=false
    }
    const arm=abs((p.x-other.x)*nz-(p.z-other.z)*nx)
    const lever=m.bus?min(1,arm*.65+abs(nx*sin(other.angle)+nz*cos(other.angle))*.8):0
    const before=m.vx*nx+m.vz*nz
    transfer(m,other,nx,nz,p.x,p.z)
    if(m.bus){
      // The contacting span supplies the lever, not the hinge. Retain
      // the original heavy push and its checked landing trajectory.
      const loss=before-m.vx*nx-m.vz*nz
      const q={x:p.x+nx*p.w*.5,z:p.z+nz*p.d*.5,nx,nz}
      const arm=(q.z-m.z)*nx-(q.x-m.x)*nz
      const lateral=nx*sin(m.angle)+nz*cos(m.angle)
      react({m,loss,torque:-arm*loss*.021,lateral:-lateral,dir:-1},q,false,closing)
      const transferred=min(19,loss*m.spec.mass/other.spec.mass)
      if(openFrame(other))react({m:other,loss:transferred,torque:other.yawRate,
        lateral:nx*sin(other.angle)+nz*cos(other.angle),dir:1},{...q,nx:-nx,nz:-nz},false,closing)
      else if(!other.contactTime&&transferred>=2.1){
        const damage=shell.mark(other,{...q,nx:-nx,nz:-nz},transferred)
        if(damage&&before>=3.2&&transferred>=3.2)reportCollision(m,{vehicle:other})
        other.contactTime=.52;other.fixed=0
      }
    }else if(!m.bike&&closing>1.6)other.damage?.(other,p.x,p.z)
    if(!other.wrecked&&(!m.bike||other.bike))toss(other,closing,side,lever)
    if(other.flight){
      const f=other.flight
      other.up=f.up
      other.vx=f.dx/f.span;other.vz=f.dz/f.span
      other.yawRate=other.roll=0
    }
    return closing
  }
  // Only an actual, moving vehicle may change the street. Forecasts
  // ignore the same yielding objects but never move them or the player.
  function districtImpact(m,active){
    if(m.bike)return null
    const items=outside.malmo?.items
    if(!active)return p=>p.a?.debris===p||!!items?.light(p)
    return p=>{
      const loose=p.a?.debris===p
      if(!(loose?debris.strike(p,m.vx,m.vz):items?.scatter(p,m.vx,m.vz)))return false
      if(p.kind==='tree')stats.trees++
      else if(p.kind==='bicycle_parking')stats.bikes++
      else stats.signs++
      refreshShadow()
      return true
    }
  }
  function light(b){
    return !b.shelter&&!b.rail&&!b.pier&&!b.taken&&
      (b.parts||b.kind==='bin'&&b.model)
  }
  function clearProp(m,b){
    if(b.debris&&!m.bike&&abs(m.speed)>.001)return districtImpact(m,true)(b.debris)
    if(b.cargo){
      if(m.bike&&b.id!=='cart'||m.forklift&&b.liftable||abs(m.speed)<.001||!b.push)return false
      if(!m.bike&&b.strikeCar){
        if(!b.strikeCar(m.vx,m.vz))return false
      }else if(!b.push(m.vx*.86,m.vz*.86))return false
      if(b.id==='cart'){
        const k=m.spec.mass/(m.spec.mass+.046)
        m.speed*=k;m.vx*=k;m.vz*=k
        m.hitYaw+=clamp((b.x-m.x)*sin(m.angle)+(b.z-m.z)*cos(m.angle))*(1-k)*1.3
      }
      return true
    }
    if(!light(b)||m.bike||abs(m.speed)<.001)return false
    const a=m.angle,c=cos(a),s=sin(a)
    const side=Math.sign((b.x-m.x)*s+(b.z-m.z)*c)||1
    if(falling.length>=12)tilt(falling.shift(),1)
    for(const o of b.members||[b])o.broken=true
    b.impacted=true;b.time=0
    const span=(b.tree?3.9:2.08)+max(b.w,b.d)*.5
    b.dx=s*side*span+m.vx*.12;b.dz=c*side*span+m.vz*.12
    b.pushX=c*Math.sign(m.speed)*.18;b.pushZ=-s*Math.sign(m.speed)*.18
    b.fx=s*side;b.fz=c*side
    releaseProp(b,abs(m.speed))
    if(b.tree)stats.trees++
    else stats.signs++
    m.spring=.19
    return true
  }
  function clearBike(m,other,span=m){
    if(!other?.bike||m.bike||other===v||other.rider||other.retired||abs(m.speed)<.001)return false
    if(other.flight||other.flat)return true
    const a=m.angle,d=Math.sign(m.speed),force=abs(m.speed)
    const side=Math.sign((other.x-m.x)*sin(a)+(other.z-m.z)*cos(a))||1
    if(force<3){tip(other,.28,side);return false}
    if(!other.hitTime&&bikesHit.length>=2)return false
    // Keep the bicycle's safe flight, but apply the reciprocal impulse
    // and both frames' wear before assigning a checked landing.
    const nx=d*cos(a),nz=-d*sin(a)
    const q=contact(m,nx,nz,other.x-span.x,other.z-span.z,other.width*.5)
    if(!exchange(m,other,q,false))return false
    const flight=releaseBike(other,cos(a)*d,-sin(a)*d,side,force,m)
    if(!bikesHit.includes(other))bikesHit.push(other)
    other.hitTime=.58;other.fall=side;other.docked=false
    stats.bikes++
    if(!other.airTime&&!other.rest&&flight){
      other.flight=flight
      toss(other,force,side)
      other.up=flight.up
      other.vx=flight.dx/flight.span;other.vz=flight.dz/flight.span
      other.roll=other.yawRate=0
    }else{
      // No safe flight between buildings. Lay the bike on its side at
      // contact. It can still be picked up and ridden after the car passes.
      other.flat=true;other.roll=side*1.45
      other.vx=other.vz=other.speed=other.yawRate=0
      place(other)
    }
    return true
  }
  function busContact(m,b,p){
    if(b.fragment){shell.kick(b,m);return true}
    if(clearProp(m,b)||clearBike(m,b.vehicle,p))return true
    // Resolve from the touching articulated span rather than the pivot.
    const dx=b.x-p.x,dz=b.z-p.z
    const across=(p.w+b.w)*.5-abs(dx)<(p.d+b.d)*.5-abs(dz)
    const force=across?m.vx*Math.sign(dx):m.vz*Math.sign(dz)
    const side=Math.sign(dx*sin(m.angle)+dz*cos(m.angle))||1
    // A long body can sweep over a slim post with its flank during a
    // tight turn. Account for some tangential travel on light posts only.
    const scrape=force>0&&(b.kind==='sign'||b.kind==='lamp')?.26*abs(m.speed):0
    if(b.shelter&&force>=5.5){
      const stop=b.shelter
      for(const member of stop.members){
        const i=falling.indexOf(member)
        if(i!==-1)falling.splice(i,1)
      }
      collapse(stop,m,glass)
      stats.shelters++
      toss(m,force,side)
      m.speed*=.76
      m.pitchRate=-.46*Math.sign(m.speed)
      m.rollRate=side*.53
      notify('Shelter folded',900)
      refreshShadow()
      return true
    }
    if(b.vehicle){
      const other=b.vehicle
      // The hinge tests three fallback poses. Resolve relative closing
      // velocity once, never add energy to a separating pair.
      const closing=push(m,other,across,Math.sign(across?dx:dz)||1,p)
      if(closing){
        m.speed=m.vx*cos(m.angle)-m.vz*sin(m.angle)
        if(!other.bike)toss(m,closing,side)
      }
    }else if(b.parts&&!b.rack&&!b.taken&&!b.shelter&&force+scrape>(b.rail?7:b.tree?6:3.1)){
      if(falling.length>=2)tilt(falling.shift(),1)
      b.time=0;b.broken=true;b.fx=Math.sign(m.vx||1)*abs(cos(m.angle));b.fz=Math.sign(m.vz||1)*abs(sin(m.angle))
      // Clear the body before settling. Keep the same bounded two-prop
      // pool and static buffers as a car impact, including on Reset.
      const outward=side*(b.tree?4.7:2.55)
      b.dx=sin(m.angle)*outward+m.vx*.18;b.dz=cos(m.angle)*outward+m.vz*.18
      b.pushX=b.fx*.22;b.pushZ=b.fz*.22
      if(b.rail)stats.rails++
      else if(b.tree)stats.trees++
      else stats.signs++
      releaseProp(b,force+scrape)
      m.spring=.42
      m.speed*=b.rail?.78:.94
      return true
    }
    return false
  }
  function releaseProp(b,speed){
    // Each released batch carries its own clock and vertical velocity.
    // Rail segments already have a separate fall into the water.
    b.up=b.rail?0:min(b.tree?2.45:3.85,1.45+speed*.16)
    b.span=max(.43,2*b.up/13)
    tilt(b,.001)
    falling.push(b)
  }
  function passPerson(m,p){
    if(p.action||bumped.length>=12||p.ragdoll?.driven)return false
    const side=Math.sign((p.x-m.x)*sin(m.angle)+(p.z-m.z)*cos(m.angle))||1
    displace(m,p,side)
    stats.bumps++
    if(m===v&&mode==='driving'&&!p.gentle)outside.onTrafficOffence?.('person',m,p)
    return true
  }
  function displace(m,p,side){
    const onDeck=(x,z,r=.39)=>supported(x,z)&&(m.stock?outside.stockholm.street(x-S,z-S,r):outside.malmo?.nav.safe(x,z,0,r,null,true)!==false)
    bumpPath(p,m,side,(x,z)=>onDeck(x,z)&&!boxes.some(b=>b.vehicle!==m&&!b.broken&&intersects({x,z,w:.68,d:.68},b)))
    if(p.vehicleHit)p.vehicleHit.onDeck=onDeck
    bumped.push(p)
  }
  function enterCanal(){
    mode='water';elapsed=0;marks.stop();v.slide=false
    v.alt=v.airTime=v.spin=v.nose=v.rollSpeed=0;v.spinout=null
    notify('In the canal · Reset to return to the station',3200)
  }
  let foot=0,braced=0,fallSide=1,portal
  const refreshShadow=()=>{const sun=scene.children.find(o=>o.isDirectionalLight);if(sun)sun.shadow.needsUpdate=true}
  const bikesHit=[]
  function tip(bike,strength,direction){
    if(bikesHit.length>=2||bike.hitTime>0)return
    bikesHit.push(bike)
    bike.hitTime=.58;bike.fall=direction*strength;stats.bikes++
  }
  const next={},probe={w:.68,d:.68}
  let mode,selected,v,elapsed,target,blend,look,pitch,hold,feedback,arrival
  function prepare(m){
    m.home={x:m.x,z:m.z,angle:m.angle,lean:m.mesh.rotation.x}
    if(m.bus){
      m.home.bend=0
      m.width=2.68;m.length=17.56;m.lights=rearLights(m.tail,true)
      return
    }
    m.width??=m.bike?.51:1.93
    m.length??=m.bike?1.79:4.5
    if(!m.bike&&!m.boat){
      m.damage=markProp;m.lights=rearLights(m.mesh,false,m.kind)
      if(m.kind)m.lights.position.x=2.2-m.length*.5+(m.forklift||m.kind==='truck'||m.kind==='van'?.015:.039)
      if(m.forklift)m.lights.scale.z=.82
      if(m.mesh.userData.driveModel&&!m.kind&&!m.tesla)m.plates=plates(m.mesh,Math.abs(fleet.indexOf(m))%7,2.21,-2.208,.55,streetMarks(m.place?.site))
    }
    m.mesh.rotation.order='YXZ'
  }
  for(const m of fleet)prepare(m)
  let apron
  function attachFleet(local,barriers){
    if(local.onApron)apron=local.onApron
    for(const m of local.vehicles){
      m.road=fleet.find(car=>car.road)?.road
      if(m.lane?.route?.stock)m.stock=true
      prepare(m)
      startMotion(m)
      m.hitTime=0;m.docked=m.bike&&!m.kind
      m.wall.vehicle=m
      // Thin slices avoid blocking the boarding side of a diagonal car
      // with the vacant corners of its axis-aligned bounding rectangle.
      if(m.boat){port.add(m);place(m);fleet.push(m);continue}
      if(m.bus){for(const b of m.spans)b.vehicle=m}
      else m.sections=Array.from({length:5},()=>({vehicle:m,h:m.wall.h}))
      place(m)
      barriers.push(...(m.bus?m.spans:m.sections))
      fleet.push(m)
    }
  }
  function place(m,resetting=false,dt=0){
    if(m.boat){
      m.mesh.position.set(m.x,m.basin.y+m.lift,m.z)
      m.mesh.rotation.set(m.roll,m.angle,m.pitch,'YXZ')
      bounds(m,m.x,m.z,m.angle,m.wall)
      return
    }
    if(!resetting&&!m.takenPatrol)rollWheels(m,dt)
    tailSignal(m,m===v&&mode==='driving')
    if(m.bus)return parkBus(m)
    const k=bank(m)
    const rotation=m.tumble?.angle??(m.inverted?PI:m.airTime*m.rollSpeed)
    // Models pivot at ground level. Raise the roof while inverted to
    // rotate about the cabin, without translating the collision footprint.
    const floor=m.stock?roadY(m.x-S,m.z-S):0
    let incline=0
    if(floor>0){
      const x=m.x-S,z=m.z-S,c=cos(m.angle),s=sin(m.angle)
      incline=(roadY(x+c,z-s)-roadY(x-c,z+s))*.5
    }
    const stand=m.bike?min(.2,m.width*.29)*abs(sin(m.roll)):0
    m.mesh.position.set(m.x,floor+m.lift+m.alt+stand+(m.totaled?.63:.75)*(1-cos(rotation)),m.z)
    m.mesh.rotation.set(m.docked?m.home.lean:m.roll+rotation+m.spin*k+(m===v&&m.bike?-fallSide*support*.095:0),m.angle,incline+m.pitch+m.nose*k,'YXZ')
    bounds(m,m.x,m.z,m.angle,m.wall)
    if(m.sections){
      const c=cos(m.angle),s=sin(m.angle),len=m.length/m.sections.length
      for(let i=0;i<m.sections.length;i++){
        const d=(i+.5)*len-m.length/2,part=m.sections[i]
        part.x=m.x+c*d;part.z=m.z-s*d
        if(m.stock)part.floor=floor
        part.w=abs(c)*len+abs(s)*m.width
        part.d=abs(s)*len+abs(c)*m.width
      }
    }
  }
  const roadUsers=traffic(outside,player,place,camera,trafficHit)
  roadUsers.add(attachFleet,boxes)
  const patrolCars=new Set()
  let patrolID=0
  let doorway,boarding
  function shut(){
    doorway?.close()
    doorway=boarding=null
  }
  let accumulator=0,groundSpeed=0
  function reset(){
    shut();roadUsers.reset();port.reset()
    for(const m of patrolCars)remove(m)
    outside.malmo?.items?.recall?.()
    outside.malmo?.items?.reset()
    shell.reset();accumulator=groundSpeed=impactView=offenceTime=rubTime=rubSound=0
    foot=braced=support=0;portal=null
    glass.reset()
    for(const stop of stops)if(stop.down){
      foldStop(stop,0);stop.down=false
      for(const b of stop.members){if(b.pane)paneState(b,false);b.broken=false}
      refreshShadow()
    }
    for(const b of boxes)if(b.pane&&b.broken){paneState(b,false);refreshShadow()}
    mode='foot';v=selected=null
    elapsed=blend=look=pitch=hold=feedback=0
    player.g.visible=true
    for(const m of fleet){
      cargo.release(m)
      m.runaway=false;m.fixed=m.time=0;Object.assign(m,m.home)
      if(m.tesla){m.locked=true;m.stunt=null;m.landings=0}
      startMotion(m)
      m.hitTime=0;m.flight=null;m.flat=false;m.noLanding=0;m.docked=m.bike&&!m.kind;m.sync=false;m.slide=false
      m.tumble=null;m.inverted=false
      place(m,true)
    }
    for(const b of boxes)if((b.parts||b.impacted)&&b.broken){
      if(!b.members||b.impacted)tilt(b,0)
      b.broken=b.impacted=false;refreshShadow()
    }
    bikesHit.length=0
    for(const p of bumped){p.bump=0;p.vehicleHit=null}
    debris.reset()
    if(outside.stockholm){
      resetStruck(outside.stockholm.nav.fixtures||[])
      resetStruck(outside.stockholm.objects||[])
    }
    falling.length=bumped.length=0
    for(const k in stats)stats[k]=0
    marks.reset()
  }
  reset()
  function personAt(x,z,r){
    return people.some(p=>hypot(p.x-x,p.z-z)<r)
  }
  function clearAt(m,x,z,candidates=boxes){
    probe.x=x;probe.z=z
    return supported(x,z)&&(m.place?m.place.clear(x,z):m.stock?outside.stockholm.street(x-S,z-S):outside.malmo?.nav.safe(x,z,0,.39,null,true)!==false)&&!personAt(x,z,.66)&&
      !candidates.some(b=>b!==m.wall&&b.vehicle!==m&&b.responseUnit!==m&&!b.broken&&intersects(probe,b))
  }
  function route(m,x,z,from=player,candidates=boxes){
    const length=hypot(x-from.x,z-from.z)
    for(let i=.16;i<length;i+=.16){
      if(!clearAt(m,from.x+(x-from.x)*i/length,from.z+(z-from.z)*i/length,candidates))return false
    }
    return true
  }
  const stationDock={x:0,z:1.99,angle:-PI/2}
  function demoDoor(m){
    const c=cos(m.angle),s=sin(m.angle)
    const side=Math.sign((player.x-m.x)*s+(player.z-m.z)*c)||1
    // Bound the door candidates and every sample between them and
    // the player. Filter once per query. No cached moving obstacles and
    // no repeated city-wide scan at each 16 cm step. 2.06 m encloses the
    // farthest door at hypot(1.89, .78), independent of heading or side.
    const loX=min(player.x,m.x-2.06),hiX=max(player.x,m.x+2.06)
    const loZ=min(player.z,m.z-2.06),hiZ=max(player.z,m.z+2.06)
    const area={x:(loX+hiX)*.5,z:(loZ+hiZ)*.5,w:hiX-loX+probe.w+.01,d:hiZ-loZ+probe.d+.01}
    const local=boxes.filter(b=>intersects(area,b))
    // A companion can move into one half of the doorway during pursuit.
    // Test the identical cleared line for hover, entry and the actual walk.
    // The second line passes between the Malmö post and a fallen
    // guest. Keep the same clearance checks for people and scenery.
    for(const delta of [-.07,-.18,.42,-.49,.78,-.76]){
      const reach=m.locked?(m.stock?1.63:1.51):1.89
      const x=m.x+reach*side*s+delta*c,z=m.z+reach*side*c-delta*s
      if(clearAt(m,x,z,local)&&route(m,x,z,player,local))return {x,z,side,delta}
    }
    return null
  }
  function canBoard(m){
    const patrol=m.kind==='patrol'
    if(m.wrecked||m.inverted||m.tumble||m.hitTime>0||m.airTime)return false
    if(patrol){
      if(!outside.takePatrol||!m.active||m.recoilTime>0||abs(m.speed)>3||
         abs((player.level||0)-m.level)>.69||hypot(m.x-player.x,m.z-player.z)>=3.4)return false
    }else if(loose(m))return false
    if(m.boat)return port.canBoard(m)
    if(player.swimming)return false
    if(m.bus)return !!busDoor(m,player,clearAt,route)
    if(!m.bike&&boxes.some(b=>b.parts&&!b.broken&&overlaps(m,m.wall,b,cos(m.angle),sin(m.angle))))return false
    if(m.docked){
      const {x:dx,z:dz,angle}=m.dock||stationDock
      const x=m.x+dx,z=m.z+dz
      const u=player.x-m.x,w=player.z-m.z
      const along=u*cos(angle)-w*sin(angle),cross=u*sin(angle)+w*cos(angle)
      // Accept a player stopped against the tyre, or beside an end hoop.
      // Keep the street-side path and the entire pull-out footprint clear.
      if(along<.83||along>3.12||abs(cross)>1.04)return false
      bounds(m,x,z,angle,next)
      return clearAt(m,x,z)&&route(m,x,z)&&
        !boxes.some(b=>b.vehicle!==m&&b!==m.wall&&!b.broken&&intersects(next,b))&&
        !personAt(x,z,.99)
    }
    const dx=player.x-m.x,dz=player.z-m.z
    const c=cos(m.angle),s=sin(m.angle)
    if(m.tesla&&(m.locked||hypot(dx,dz)>2.49))return !!demoDoor(m)
    if(m.pilot||patrol){
      const side=Math.sign(dx*s+dz*c)||1
      const x=m.x+2.24*side*s-1.38*c,z=m.z+2.24*side*c+1.38*s
      if(!clearAt(m,x,z))return false
    }
    return abs(dx*c-dz*s)<m.length*.48 && abs(dx*s+dz*c)<m.width*.5+1.55 &&
      route(m,m.x,m.z)
  }
  function choose(allowed,bikeOffset,precise=false){
    let best=null,distance=Infinity
    const response=outside.responseVehicles
    const count=fleet.length+(response?.length||0)
    if(mode==='foot'&&allowed)for(let i=0;i<count;i++){
      const m=i<fleet.length?fleet[i]:response[i-fleet.length]
      if(i>=fleet.length&&m.kind!=='patrol')continue
      const d=hypot(player.x-m.x,player.z-m.z)
      if(m.bus){
        if(d<11&&canBoard(m)){
          const q=busDoor(m,player,clearAt,route).portal
          const score=hypot(player.x-q.x,player.z-q.z)
          if(score<distance){best=m;distance=score}
        }
        continue
      }
      if(m.boat){
        if(d<5&&d<distance&&canBoard(m)){best=m;distance=d}
        continue
      }
      if(d>=(m.tesla?5.85:3.4)||m.rider||m.stock&&abs(player.level-roadY(m.x-S,m.z-S))>.69)continue
      let score=d
      if((m.bike||precise)&&bikeOffset){
        const offset=bikeOffset(m)
        if(offset===null)continue
        // Resolve close frames by angle, even when the current selection
        // happens to be a few centimetres nearer. Keep a tiny tie band.
        score=offset+d*.006-(m===selected ? .005 : 0)
      }
      if(score<distance&&canBoard(m)){best=m;distance=score}
    }
    if(best!==selected){selected=best}
    return best
  }
  function enter(bikeOffset,city){
    if(mode!=='foot'||!selected||!canBoard(selected)||
       (selected.bike&&bikeOffset&&bikeOffset(selected)===null))return false
    if(selected.kind==='patrol'){
      const m=selected,transfer=outside.takePatrol(m)
      if(!transfer)return false
      // Keep the pursuit model, paint, glass and accumulated dents. Only
      // the controller and its collision slices change hands.
      const {pilot,barriers,ejected}=transfer
      Object.assign(m,{kind:'police',id:'taken-patrol-'+(++patrolID),response:false,
        patrolDamage:m.damage,takenPatrol:true,pilot,ejected,spec:null,time:0,seat:.91,
        stock:!!city?.stock,place:city?.place||null,wall:{x:m.x,z:m.z,h:m.height}})
      m.mesh.userData.vehicle={bike:false,proxy:m.wall}
      const parts=[]
      attachFleet({vehicles:[m]},parts)
      m.partLists=new Set([boxes,...barriers])
      for(const list of m.partLists)list.push(...parts)
      patrolCars.add(m)
    }
    return board()
  }
  // Choose a clear path on the player's own side. A rack cannot pull
  // a player through a wall or an adjacent parked car.
  function borrow(bike,rack,yaw,barriers){
    if(mode!=='foot'||hypot(player.x-rack.x,player.z-rack.z)>3.6)return false
    const a=Math.atan2(rack.z-player.z,player.x-rack.x)
    const close=boxes.filter(o=>!o.broken&&abs(o.x-player.x)<o.w/2+6&&abs(o.z-player.z)<o.d/2+6)
    bike.width=.51;bike.length=1.79
    for(const f of [0,.38,-.38,.8,-.8])for(const d of [1.95,2.4,1.58,2.8]){
      const x=rack.x+d*cos(a+f),z=rack.z-d*sin(a+f)
      if(!clearAt(bike,x,z,close)||!route(bike,x,z,player,close))continue
      for(const angle of [a,a+PI/2,a-PI/2]){
        bounds(bike,x,z,angle,next)
        if(close.some(o=>intersects(next,o))||outside.malmo.nav.car(bike,x,z,cos(angle),sin(angle),null,true)||personAt(x,z,.94))continue
        bike.x=rack.x;bike.z=rack.z;bike.angle=yaw
        bike.dock={x:x-rack.x,z:z-rack.z,angle}
        attachFleet({vehicles:[bike]},barriers)
        selected=bike
        return board()
      }
    }
    notify('Try the open side of the rack',1200)
    return false
  }
  function board(){
    v=selected;selected=null;v.runaway=v.flat=false
    foot=braced=support=0;fallSide=1
    portal=v.bus?busDoor(v,player,clearAt,route).portal:null
    target={x:player.x,z:player.z,angle:player.angle,level:player.level||0}
    if(v.boat){player.swimming=false;player.dive=0}
    const dock=v.docked?(v.dock||stationDock):null
    arrival={x:v.x+(dock?.x||0),z:v.z+(dock?.z||0),angle:dock?.angle??v.angle}
    mode='entering';elapsed=0;look=pitch=hold=0
    arrival.lean=v.bike&&!v.docked?v.roll:0
    if(v.tesla&&(v.locked||hypot(player.x-v.x,player.z-v.z)>2.49)){
      mode='approach'
      arrival=demoDoor(v)
      arrival.duration=max(.16,hypot(arrival.x-player.x,arrival.z-player.z)/3.45)
    }else if(!v.bike&&!v.boat&&!v.forklift)doorway=doorwayRig(v,target,portal)
    if(v.lane)v.lane.velocity=0
    startMotion(v);v.sync=false
    return true
  }
  function exit(){
    if(mode!=='driving'||v.airTime||v.stunt||v.tumble||v.spinout)return false
    if(v.boat){
      target=port.egress(v)
      if(!target)return false
      mode='exiting';elapsed=0;startMotion(v);place(v)
      return true
    }
    if(v.loadItem){
      if(!cargo.allowed(v,v.x,v.z,v.angle)){notify('Move to clear ground before lowering',1200);return false}
      cargo.release(v)
    }
    if(v.inverted||v.totaled){
      if(hypot(v.vx,v.vz)>.16||v.rest>0)return false
      // Try both sides, then the end windows. Test the complete route and
      // the final standing proxy against other vehicles and mapped walls.
      const c=cos(v.angle),s=sin(v.angle)
      for(const radius of [1.73,2.14,2.75,3.28,3.86])for(let i=0;i<24;i++){
        const a=PI*.5+PI*(i%2)+Math.floor(i/2)*PI/12
        const u=radius*cos(a),w=radius*sin(a)
        const x=v.x+c*u+s*w,z=v.z-s*u+c*w
        if(!clearAt(v,x,z)||(v.sections||[v.wall]).some(b=>intersects(probe,b))||!route(v,x,z))continue
        target={x,z,angle:Math.atan2(x-v.x,z-v.z)}
        mode='exiting';elapsed=0;marks.stop()
        startMotion(v);place(v)
        return true
      }
      return false
    }
    if(v.bus){
      const door=busDoor(v,player,clearAt,route,true)
      if(!door){notify('All exits blocked · Move the bus');return false}
      portal=door.portal
      target={...door.landing,angle:Math.atan2(door.landing.x-portal.x,door.landing.z-portal.z)}
      mode='exiting';elapsed=0;startMotion(v);place(v);doorway=doorwayRig(v,target,portal)
      return true
    }
    function dismount(){
      if(v.bike||v.forklift||abs(v.speed)<3)return false
      arrival={x:v.x,z:v.z}
      v.runaway=true;v.yawRate=v.turn*.2;mode='diving';elapsed=0
      marks.stop();player.g.visible=true
      return true
    }
    const c=cos(v.angle),s=sin(v.angle)
    for(const side of [-1,1])for(const shift of [0,-.48,.48]){
      const r=v.width*.5+.72
      const x=v.x+side*s*r+shift*c,z=v.z+side*c*r-shift*s
      if(!route(v,x,z)||!clearAt(v,x,z)||(v.sections?v.sections.some(b=>intersects(probe,b)):intersects(probe,v.wall)))continue
      target={x,z,angle:Math.atan2(x-v.x,z-v.z)}
      if(dismount())return true
      mode='exiting';elapsed=0
      startMotion(v);place(v);marks.stop()
      if(!v.bike&&!v.forklift)doorway=doorwayRig(v,target,null)
      return true
    }
    // The walking proxy is axis aligned. Also offer an end of the car when
    // a diagonally parked door has no collision-safe standing room.
    for(const [x,z] of [[v.x,v.z-v.wall.d/2-.57],[v.x,v.z+v.wall.d/2+.57],
      [v.x-v.wall.w/2-.57,v.z],[v.x+v.wall.w/2+.57,v.z]]){
      if(!clearAt(v,x,z)||!route(v,x,z))continue
      target={x,z,angle:Math.atan2(x-v.x,z-v.z)}
      if(dismount())return true
      mode='exiting';elapsed=0;startMotion(v);place(v);if(!v.bike&&!v.forklift)doorway=doorwayRig(v,target,portal);marks.stop()
      return true
    }
    notify('Exit blocked · Move a little farther')
    return false
  }
  function collision(m,x,z,a,active,ignoreFragments=false){
    const c=cos(a),s=sin(a)
    bounds(m,x,z,a,next)
    if(m.loadItem){
      loadContact=null
      if(!cargo.allowed(m,x,z,a))return loadContact?.obstacle||true
    }
    if((m.place||m.stock||outside.malmo)&&vehicleMargin(m,x,z,c,s)<.02)return true
    const impact=active&&abs(m.speed)>.001?districtImpact(m,true):null
    if(m.place){
      if(packageBlocked(m,x,z,c,s,impact))return true
    }else if(m.stock?outside.stockholm.blockedCar(m,x,z,c,s,impact):outside.malmo?.nav.car(m,x,z,c,s,impact,true))return true
    if(overlaps(m,next,stairs,c,s))return stairs
    if(!active&&inWater(x,z))return true
    for(const b of boxes){
      if(b.vehicle?.flight||b.vehicle?.stunt&&b.vehicle.alt>2.6||b===channel||b.channel||b===m.wall||b.vehicle===m||b.broken||!overlaps(m,next,b,c,s))continue
      if(b.fragment){
        if(active&&!m.bike)shell.kick(b,m)
        if(active||ignoreFragments)continue
      }
      if((b.vehicle&&!b.vehicle.bus||b.responseUnit)&&!boxContact(m,x,z,a,b))continue
      if(active&&!m.bike&&b.pane&&breakPane(b,m))continue
      if(active&&(clearProp(m,b)||clearBike(m,b.vehicle)))continue
      if(active&&b.rail&&b.parts&&!m.bike){
        const force=b.rail?m.vz*b.rail:abs(m.speed)
        // A hard normal hit between piers can take out this span only.
        if(b.rail?force>8&&abs(x-b.x)+next.w/2<3.29:force>1.2){
          if(falling.length===2)tilt(falling.shift(),1)
          b.broken=true;b.fx=b.rail?0:c*Math.sign(m.speed)
          b.fz=b.rail||-s*Math.sign(m.speed);b.time=0
          falling.push(b)
          if(b.rail){stats.rails++;m.damage(m,x,b.z);m.speed*=.74}
          else{stats.signs++;m.speed*=.88}
          continue
        }
      }
      return b
    }
    for(const p of people){
      if(m.stock&&abs(p.level-roadY(x-S,z-S))>.68||p.bump>0||abs(p.x-x)>next.w/2+.28||abs(p.z-z)>next.d/2+.28)continue
      if(!active||m.bike)return p
      if(abs(m.speed)>=.05&&passPerson(m,p))m.speed*=p.gentle?.985:.965
    }
    return false
  }
  const hitInfo={}
  function sweep(m,x,z,a,old){
    if(m.bike||abs(m.speed)<.02)return
    let t=2,best
    // At most one release per substep. The remaining props still block.
    m.angle=old
    for(const b of boxes){
      if(!b.parts||light(b)||b.rack||b.rail||b.broken||b.taken||abs(b.x-x)>4+b.w/2||abs(b.z-z)>4+b.d/2)continue
      if(cast(m,x,z,a,b,hitInfo)&&hitInfo.t<t){
        best=b;t=hitInfo.t
        b.fx=hitInfo.fx;b.fz=hitInfo.fz;b.offset=hitInfo.offset
      }
    }
    m.angle=a
    if(!best)return
    const b=best
    const force=m.vx*b.fx+m.vz*b.fz
    const threshold=b.tree?8:b.kind==='lamp'?6:b.kind==='bench'?5:b.kind==='sign'?2.4:3.8
    if(force<threshold)return b
    if(falling.length===2)tilt(falling.shift(),1)
    b.broken=true;b.time=0
    const side=Math.sign(b.offset)||1
    const span=(b.tree?4.35:2.03)+Math.max(b.w,b.d)*.55
    b.dx=sin(a)*side*span+m.vx*.185
    b.dz=cos(a)*side*span+m.vz*.185
    b.pushX=b.fx*.22;b.pushZ=b.fz*.22
    b.fx=sin(a)*side;b.fz=cos(a)*side
    releaseProp(b,force)
    if(b.tree)stats.trees++
    else stats.signs++
    m.damage(m,b.x,b.z)
    m.speed*=b.tree?.59:.86
    m.spring=.42
    if(feedback<=0){notify('Impact · '+(b.kind||'post'),620);feedback=.65}
  }
  // A positive geometry test and a region/grade guard are different.
  // Estimate the normal of a mapped wall with a compact fan only at contact.
  // Account for bridges and street level before treating a hit as damaging.
  function mappedContact(m,x,z,a){
    const c=cos(a),s=sin(a)
    const solid=(u,w,r)=>{
      if(m.place)return m.bus?!m.place.roomClear(u,w,null,r):packageBlocked(m,u,w,c,s)
      const floor=ground(m,u,w)
      return m.stock?outside.stockholm.nav.solid(u-S,w-S,floor+1.79,floor+.12,r):
        outside.malmo?.nav.solid(u,w,floor+1.76,floor+.12,r)
    }
    const r=m.bus?1.59:m.kind?max(.31,m.width*.5):m.bike?(m.stock?.31:.34):(m.stock?1:.91)
    for(const i of [2,-2,1,-1,0]){
      const d=m.place||m.bus?0:(m.length/2-r)*i*.5,u=x+c*d,w=z-s*d
      if(!solid(u,w,r))continue
      // Refine both ends of a continuous solid arc. A fixed direction
      // grid makes a long slanted wall feel like a row of little steps.
      let reach=.39
      const sample=f=>solid(u+reach*cos(f),w+reach*sin(f),r)
      const sector=PI/4
      let nx,nz,first,last,enter,leave,changes
      // In an alley the far wall can enter the fan too. Two separate
      // arcs can cancel or point along the street. Resolve the nearer
      // face with a smaller probe only when the first fan is ambiguous.
      for(let pass=0;pass<2;pass++){
        nx=nz=changes=0
        for(let j=0;j<=8;j++){
          const f=j*sector,inside=j===8?first:sample(f)
          if(!j)first=inside
          else if(inside!==last){
            changes++
            if(inside)enter=f-sector
            else leave=f-sector
          }
          if(inside&&j<8){nx+=cos(f);nz+=sin(f)}
          last=inside
        }
        if(changes===2)break
        reach=.09
      }
      if(changes===2){
        const edge=(start,state)=>{
          let span=sector
          for(let j=0;j<5;j++){
            span*=.5
            if(sample(start+span)===state)start+=span
          }
          return start+span*.5
        }
        const axis=(edge(enter,false)+edge(leave,true))/2+(enter>leave?PI:0)
        nx=cos(axis);nz=sin(axis)
      }
      const len=hypot(nx,nz)
      if(len>.1){
        const q=contact(m,nx/len,nz/len)
        // Keep the 6B response point on the car. A mapped façade meets
        // the rounded collision probe, often short of the body corner.
        if(!m.place){q.probeX=u;q.probeZ=w;q.radius=r}
        return q
      }
    }
    return null
  }
  function facadePoint(m,hit,q){
    const {nx:dx,nz:dz}=q,asset=m.place
    let {x,z}=q
    if(hit!==true){
      // Older streets use untagged building boxes and narrow wall rows.
      if(hit.kind||hit.parts||hit.pane||hit.shelter||hit.rail||hit.pier||hit.rack||hit.post||hit.tree||
         !(hit.h>=2.4&&max(hit.w,hit.d)>=1.2))return
      x=max(hit.x-hit.w/2,min(hit.x+hit.w/2,x))
      z=max(hit.z-hit.d/2,min(hit.z+hit.d/2,z))
    }else if(asset){
      // carBlocked also returns true for local props and outline limits.
      const [u,w]=asset.here(x,z)
      if(!asset.blocks.some(b=>b.houseIndex!=null&&touches(b,u,w,.45)))return
    }else{
      const {probeX:u,probeZ:w,radius:r}=q
      x=u+dx*r;z=w+dz*r
      if(m.stock){
        // Stockholm's grid returns a boolean. Require a solid upper
        // span as well, excluding kerbs, water, shelters and thin poles.
        const y=ground(m,u,w)+2.9
        const tall=d=>outside.stockholm.nav.solid(x-S+dz*d,z-S-dx*d,y+.1,y,.16)
        if(!tall(0)||!tall(.64)&&!tall(-.64))return
      }else{
        const b=outside.malmo.nav.test(...es(u,w),1.76,.12,r)
        if(!b?.house&&!b?.entryHouse&&b?.type!=='station')return
      }
    }
    return {x,z}
  }
  // Only the occupied car's confirmed hard contacts reach the scene.
  function buildingImpact(m,hit,q,closing,tangent){
    if(!outside.buildingImpact||m!==v||mode!=='driving'||m.totaled||m.inverted)return
    const point=facadePoint(m,hit,q)
    if(!point)return
    const {x,z}=point,{nx:dx,nz:dz}=q,asset=m.place
    // Both components come from the pre-response velocity relative to
    // the wall. A successful Roadster escape resets the whole chassis.
    const event={x,y:ground(m,x,z)+1.15,z,dx,dz,speed:hypot(closing,tangent),closing,car:m,asset}
    if(outside.buildingImpact(event))reportCollision(m,event)
  }
  function markProp(m,x,z){
    const d=hypot(x-m.x,z-m.z)||1
    shell.mark(m,{x,z,nx:(x-m.x)/d,nz:(z-m.z)/d},min(6,abs(m.speed)*.26))
  }
  // The heavier car loses less speed but its panel still takes the hit.
  // Use that lower bound only for sheet metal, never for occupant HP.
  const panelLoss=(loss,closing)=>closing>=3.2?max(loss,min(6,closing*.66)):loss
  function react(part,q,total,closing,wallKind,peer=null){
    const {m,loss,torque}=part
    const controlled=m===v&&mode==='driving'
    const fresh=!m.tumble&&!m.totaled&&(!m.contactTime||total||loss>m.lastLoss*1.6||peer&&peer!==m.lastPeer)
    m.speed=m.vx*cos(m.angle)-m.vz*sin(m.angle)
    if(!wallKind&&loss>.18){
      m.skate=.19;m.braking=true;m.brakeTime=.16
      if(controlled&&!m.tumble)m.hitYaw=clamp((m.hitYaw+torque)/2.32)*2.32
      else m.yawRate=clamp((m.yawRate+torque)/4.3)*4.3
    }
    const dent=peer?panelLoss(loss,closing):loss
    if(!fresh||dent<1.6)return
    m.fixed=0;m.lastLoss=loss;m.contactTime=.52;m.lastPeer=peer
    if(m.loadItem&&loss>2.7&&cargo.allowed(m,m.x,m.z,m.angle))cargo.release(m)
    if(openFrame(m))shock(m,part,controlled)
    m.spring=min(.72,loss*.084)
    if(controlled){
      observeContact?.(total?'total':peer?'vehicle':q.corner?'corner':wallKind?'wall':'object',closing)
      crash(m,loss,total)
      if(loss>6)impactView=max(impactView,min(wallKind==='angled'?.32:1,loss/23))
    }
    const damage=wallKind==='angled'?shell.corner(m,q,loss):shell.mark(m,q,dent,total,!!peer)
    if(!wallKind&&destabilise(m,part,total,closing)){
      stats.airborne++
      if(abs(m.tumble.omega)*2*m.up/13>PI)stats.rolls++
    }
    return damage
  }
  function scrape(m,q,tangent){
    if(m!==v||mode!=='driving'||m.tumble||m.wrecked||openFrame(m)||abs(tangent)<1.3)return
    if(!rubTime){
      stats.scrapes++
      observeContact?.('slide',tangent)
      shell.scuff(m,q,abs(tangent))
    }
    rubTime=.16
    if(!rubSound){
      const energy=min(1,abs(tangent)/22)
      sound.play('scrape',q,.39+.47*energy,.83+.27*energy)
      rubSound=.26
    }
    marks.scrape(m,q,tangent)
  }
  // A moving patrol can be the first body to reach contact. Always
  // solve in the normal car's frame so both arrival orders share damage,
  // the Roadster escape check and the same two-body impulse.
  function patrolHit(unit,car,q){
    if(car.stunt||car.alt>1.8)return false
    const reverse={...q,nx:-q.nx,nz:-q.nz}
    if(approach(unit,car,q).closing<=.002)return false
    trafficVelocity(car)
    return !!exchange(car,null,reverse,true,unit.wall)
  }
  function trafficHit(m,hit,q){
    trafficVelocity(m)
    exchange(m,hit.vehicle||null,q,true,hit)
  }
  function recoilPatrol(unit,part,q,closing,hard){
    const first=!unit.recoilTime||closing>unit.lastClosing*1.6
    if(first&&hard){
      shell.mark(unit,q,panelLoss(part.loss,closing),false,true)
      unit.lastClosing=closing
      unit.impact(closing)
    }
    unit.speed=unit.vx*cos(unit.angle)-unit.vz*sin(unit.angle)
    unit.yawRate=part.torque
    unit.recoilTime=min(.85,.26+part.loss*.037)
  }
  function exchange(m,other,q,rigid,hit=null){
    const unit=hit?.responseUnit
    const patrol=unit?.kind==='patrol'&&unit.spec?.mass&&!openFrame(m)&&!unit.wrecked?unit:null
    const peer=other||patrol
    const pair=peer&&!openFrame(m)&&!openFrame(peer)
    const motion=approach(m,other||unit,q)
    const {closing,tangent}=motion
    const controlled=m===v&&mode==='driving'
    const wall=controlled&&(m.tune||m.tesla)&&rigid&&hit&&!other&&!unit&&!openFrame(m)&&!m.tumble&&!m.inverted&&!m.wrecked
    const roadster=v?.tesla&&mode==='driving'&&(controlled||other===v)
    if(roadster&&v.stunt)return
    const fresh=(!m.contactTime||pair&&m.lastPeer!==peer)&&!m.tumble
    const square=!wallGlide(motion)
    // Let the wall take the strike even if the car can immediately
    // escape. A serious bumper hit within ~15° can break a local bay.
    // Keep the tighter square-stop angle for a rocket recovery.
    const bumper=roadster&&seriousImpact(motion)&&abs(cos(v.angle)*q.nx-sin(v.angle)*q.nz)>.8
    // A prior car contact can still be cooling down when the bumper
    // strikes a different surface. Keep the shared offence cooldown.
    const newSurface=fresh||wall&&bumper&&m.lastPeer
    if(newSurface&&!other&&hit&&!m.bike&&!unit&&
       (m.tesla?bumper&&abs(tangent)<=closing*.28:square&&closing>=4.5))
      buildingImpact(m,hit,q,closing,tangent)
    if(bumper&&rigid&&!m.bike&&!other?.bike&&(wall?square:abs(tangent)<=closing)&&boost(v.steering||1,closing))
      return {boosted:true}
    const into=m.vx*q.nx+m.vz*q.nz
    const force=wall?wallImpact(m,q,motion):resolveImpact(m,peer,q,rigid,motion)
    if(!force)return
    const {total,first,second,kind}=force
    if(other?.spinout)other.spinout=null
    // A hit from another vehicle takes control away from a wall pivot.
    if(m.wallDrive){m.wallDrive=null;m.wheelSlip=0}
    if(other?.wallDrive){other.wallDrive=null;other.wheelSlip=0}
    if(other)other.jTurn=null
    m.jTurn=null
    if(pair&&m.spinout)m.spinout=null
    const back=second&&{...q,nx:-q.nx,nz:-q.nz}
    if(patrol)recoilPatrol(patrol,second,back,closing,closing>=3.2)
    if(kind==='brush'||kind==='scrape'){
      if(abs(tangent)<1.3){
        if(controlled&&closing>.72&&!rubSound){
          sound.play('metal',q,.21,1.15)
          rubSound=.26
        }
      }else if(controlled)scrape(m,q,tangent)
      else if(other&&other===v)scrape(other,{...q,nx:-q.nx,nz:-q.nz},tangent)
      return force
    }
    const hard=total||closing>=3.2
    if(fresh&&hard&&controlled&&unit&&!patrol)unit.impact?.(closing)
    if(fresh&&closing>.72){
      if(hard)stats.impacts++
      sound.play(hard?'crash':'metal',m,min(1,.17+closing*.037),max(.71,1.19-closing*.014))
      if(closing>7)sound.play('metal',m,min(.67,closing*.026),.82,.044)
    }
    react(first,q,total,closing,wall&&kind,pair?peer:null)
    if(wall&&kind==='angled')scrape(m,q,tangent)
    if(second&&other){
      if(other.bike&&second.loss>1.3&&(m.bike||rigid))other.docked=false
      const damage=react(second,back,total&&!other.bus,closing,false,pair?m:null)
      if(damage&&fresh&&hard&&!other.bike&&into>=max(2.4,.33*closing)&&second.loss>=3.2)
        reportCollision(m,hit||{vehicle:other})
    }
    return force
  }
  function boatStrike(m,x,z,a){
    const hit=port.strike(m,x,z,a)
    return hit&&exchange(m,hit.other,hit.q,true)
  }
  function busStrike(m,b,p,nx,nz){
    const q=b?{x:p.x+nx*p.w*.5,z:p.z+nz*p.d*.5,nx,nz}:mappedContact(m,p.x,p.z,m.angle)
    if(!q||m.contactTime)return
    return exchange(m,null,q,false,b)
  }
  // Measure the façade alone. Traffic behind the bumper and people on
  // the pavement constrain the escape, but cannot turn a corner into a wall.
  function cornerProfile(m,hit,q,c,s,side,passing){
    const rings=q.radius&&!m.stock&&outside.malmo.nav.test(...es(q.probeX,q.probeZ),1.76,.12,q.radius)?.poly
    const intersects=(ahead,away,measure=true)=>{
      const x=m.x+c*ahead-s*side*away,z=m.z-s*ahead-c*side*away
      if(hit!==true)return !!boxContact(m,x,z,m.angle,hit)
      if(m.place)return packageBlocked(m,x,z,c,s)
      const r=q.radius,d=m.length*.5-r,u=x+c*d,w=z-s*d,y=ground(m,u,w)
      // Use the struck polygon for the tangent, including the endpoints
      // of long edges. The actual escape still tests the live street.
      if(measure&&rings){
        const [e,t]=es(u,w)
        let filled=false
        for(const ring of rings){
          if(inside(ring,e,t))filled=!filled
          for(let i=0,j=ring.length-1;i<ring.length;j=i++)
            if(along(e,t,ring[i],ring[j])<r*r)return true
        }
        return filled
      }
      return m.stock?outside.stockholm.nav.solid(u-S,w-S,y+1.79,y+.12,r):
        outside.malmo.nav.solid(u,w,y+1.76,y+.12,r)
    }
    // Extrapolate the new face back to the impact. A continuous wall
    // closes in proportion to travel, even on a diagonal approach. A
    // projecting corner has a positive step in addition to that slope.
    // Keep tracking the final centimetres of a confirmed lip. A new
    // contact still needs a distinct step to rule out continuous walls.
    const minStep=passing?0:.065
    const near=intersects(1,minStep)?1:.42
    if(near<1&&!intersects(near,minStep))return null
    function overlap(along,limit){
      if(intersects(along,limit))return Infinity
      let lo=0
      for(let i=0;i<8;i++){
        const mid=(lo+limit)*.5
        if(intersects(along,mid))lo=mid
        else limit=mid
      }
      return limit
    }
    const a=overlap(near,2.1)
    if(!Number.isFinite(a))return null
    // Measure the tangent beyond the rounded corner of the leading disc.
    const mid=overlap(2,3.2)
    if(!Number.isFinite(mid))return null
    const slope=max(0,overlap(3,4)-mid)
    const lip=max(a-near*slope,mid-2*slope)
    // At speed the last clear pose can be a fraction of a metre short.
    // A front-facing contact followed by a shallow side face identifies
    // the return even then. A continuous face has the same normal at both.
    const depth=lip>-.18&&slope>.12&&q.nx*c-q.nz*s>.84?max(.08,lip):lip
    if(depth<(passing?-.04:.056)||depth>m.width*.78||slope>.76)return null
    const bend=slope<.025?0:side*Math.atan(slope)
    return {side,depth:max(0,depth),bend,intersects}
  }
  function clippedCorner(m,hit,q,h){
    if(m!==v||mode!=='driving'||!m.tune||m.tesla||openFrame(m)||m.wrecked||m.tumble||
       m.inverted||m.spinout||m.speed<=.001||hit.vehicle||hit.responseUnit)return false
    const c=cos(m.angle),s=sin(m.angle),dx=q.x-m.x,dz=q.z-m.z
    const flank=dx*s+dz*c
    // At a step, the mapped normal can still point squarely sideways.
    // Use the actual leading disc to distinguish it from a door scrape.
    const front=q.radius?(q.probeX-m.x)*c-(q.probeZ-m.z)*s+q.radius:dx*c-dz*s
    if(front<m.length*.39||!facadePoint(m,hit,q))return false
    // A lip correction keeps grip (unlike a wall skid). Don't trigger
    // another impact if the driver accelerates while still rounding it.
    const passing=m.wallSlide>0&&!m.skate
    // A flat front contact may be centred even when only one corner is
    // caught. Check the other side before accepting a square stop.
    const first=Math.sign(flank)||1
    const profile=cornerProfile(m,hit,q,c,s,first,passing)||
      (q.nx*c-q.nz*s>.5&&cornerProfile(m,hit,q,c,s,-first,passing))
    if(!profile)return false
    const {side,depth,bend}=profile,speed=m.speed
    const u=cos(m.angle+bend),w=sin(m.angle+bend)
    // Slide across the bumper first, so a car close behind needn't back
    // up. If the rounded nose still catches, test a slightly wider recoil.
    function room(kickAngle){
      const rx=sin(kickAngle)*side,rz=cos(kickAngle)*side
      // Check the nose between the two clearance samples as well. A
      // narrow return can occupy just part of the first metre of travel.
      const ca=cos(kickAngle-m.angle),sa=-side*sin(kickAngle-m.angle)
      for(let d=.025;d<depth+.35;d+=d<.25?.025:.05)if(profile.intersects(sa*d,ca*d,false))return false
      const blocked=(along,out,turn=0)=>collision(m,m.x+u*along-rx*out,
        m.z-w*along-rz*out,m.angle-side*turn,false)
      for(const d of [.25,.8,1.35,1.9])if(blocked(0,d))return false
      if(blocked(1.2,3.3,1.2)||blocked(4,4.2,2))return false
      profile.kickAngle=kickAngle
      return true
    }
    // At road speed recoil a little as well as sliding sideways. When
    // boxed in from behind keep the straight sideways escape available.
    const kmh=speed*3.6+1e-8 // Roundoff at an exact pedal setpoint.
    const rebound=side*max(min(.17,speed*.006),depth<.2?abs(bend):0)
    if(!passing&&kmh>=50&&(room(m.angle+rebound)||room(m.angle)||room(m.angle+side*max(.26,abs(bend)+.025)))){
      profile.turns=kmh>=125?3:kmh>=85?2:1
      startSpinout(m,side,streetAt(outside,m.x,m.z),profile)
      const loss=min(13,speed*.45)
      stats.impacts++
      sound.play('crash',m,min(1,.38+loss*.042),.94)
      const offset=side*m.width*.5
      const corner={x:m.x+c*m.length*.5+s*offset,z:m.z-s*m.length*.5+c*offset,corner:true}
      react({m,loss,torque:0},corner,false,loss,'angled')
    }else{
      // Move only far enough to clear the lip. Try to make forward
      // progress on every step, even with a light touch on the pedal.
      const step=h*min(9,1.8+depth*2.7+speed*.45)
      const out=side*(depth<step+.02?depth+.012:step)
      const yaw=side*min(abs(bend),h*2.7)
      function slip(run,turn,rx=w,rz=u){
        const x=m.x+u*run-rx*out,z=m.z-w*run-rz*out
        if(collision(m,x,z,m.angle+turn,false))return false
        m.x=x;m.z=z;m.angle+=turn
        m.hitYaw=(bend-turn)*4.3
        return true
      }
      // Tight rear clearance may allow only a half step. A projecting
      // edge across the nose can instead require a few cm of recoil.
      if(!slip(speed*h,yaw)&&!slip(0,yaw)&&!slip(0,0,s,c)&&
         !slip(0,0,s*.5,c*.5)&&!slip(-abs(out)*.35,0))return false
      // A single small speed loss, then grip along the outgoing face.
      // Carrying lateral velocity here would push the car across the lane.
      if(!passing)m.speed*=.97
      m.vx=cos(m.angle)*m.speed;m.vz=-sin(m.angle)*m.speed
      // At walking pace the rounded nose can briefly lose contact.
      m.wallSlide=max(.18,min(1.5,.45/speed))
      m.skate=m.wallEase=m.skid=m.turn=m.slip=m.brakeSlide=0
      m.slide=false
    }
    scrape(m,q,-side*speed)
    return true
  }
  function smash(m,hit,x,z,a,h){
    const other=hit.vehicle||null
    const c=cos(m.angle),s=sin(m.angle)
    // The projected load can meet a solid before the forklift chassis.
    const cargoHit=m.loadItem&&loadContact?.obstacle===hit?loadContact:null
    const q=hit===true?mappedContact(m,x,z,a):boxContact(m,x,z,a,hit)||
      (cargoHit?contact(m,c,-s,cargoHit.x-x,cargoHit.z-z,.45):null)||
      (hit.parts&&hit.fx!=null&&hit.fz!=null?contact(m,hit.fx,hit.fz,hit.x-x,hit.z-z,max(hit.w,hit.d)*.5):null)
    if(!q){
      // A street-level lip or a region edge is not a crash. A rotating
      // corner can also be the only part in contact. Try straight travel.
      if(a!==m.angle&&!collision(m,x,z,m.angle,false)){m.x=x;m.z=z;return}
      if(hit===true){
        if(!collision(m,x,m.z,m.angle,false)){m.x=x;m.vz=0}
        else if(!collision(m,m.x,z,m.angle,false)){m.z=z;m.vx=0}
        else m.vx=m.vz=0
        m.speed=c*m.vx-s*m.vz;m.turn=m.yawRate=0
      }else{m.vx=m.vz=m.speed=0}
      return
    }
    if(clippedCorner(m,hit,q,h))return
    const small=!other&&!hit.responseUnit&&!hit.rail&&!hit.pier&&hit.w<1.1&&hit.d<1.1
    const force=exchange(m,other,q,!small&&!hit.parts&&!hit.pane,hit)
    if(force?.boosted)return force
    let pivot=0
    if(force){
      const {closing}=force
      if(force.wall){
        if(force.glide){
          const {angle,offset}=alignWall(m,q,a,h)
          // The proposed centre may already be inside the wall. Start
          // from its contact plane and keep a hair of clearance.
          pivot=offset+(q.depth==null?0:h*closing-q.depth-.0001)
          a=angle
        }else a=m.angle
      }else if(!other&&force.kind==='scrape'&&m===v&&!openFrame(m)&&!m.tumble){
        // Ease the flank parallel to the contacted face. Otherwise grip
        // would drive the nose back into it on every tick, draining speed.
        const nose=c*q.nx-s*q.nz,side=s*q.nx+c*q.nz
        if(abs(nose)<.56){
          const correction=Math.asin(nose)*Math.sign(side)
          a=m.angle+correction*(1-Math.exp(-h*12))
          m.turn*=Math.exp(-h*22)
          m.slip=m.brakeSlide=0
        }
      }
      if(small&&m===v&&!m.tumble){
        // Slide around the near edge of a solid pole instead of sticking
        // on its centreline. A head-on hit still dissipates normal speed.
        const side=Math.sign((m.x-hit.x)*s+(m.z-hit.z)*c)||Math.sign(m.steering)||1
        const nudge=side*min(3,closing*.26)
        m.vx+=s*nudge;m.vz+=c*nudge
      }
    }
    // Preserve the free tangent even when the swept rotation itself is the
    // blocked degree of freedom. Never commit an untested pose.
    const u=m.x+m.vx*h,w=m.z+m.vz*h
    if(pivot&&!collision(m,u+pivot*q.nx,w+pivot*q.nz,a,false)){
      m.x=u+pivot*q.nx;m.z=w+pivot*q.nz;m.angle=a
    }else if(!collision(m,u,w,a,false)){m.x=u;m.z=w;m.angle=a}
    else if(!collision(m,u,w,m.angle,false)){m.x=u;m.z=w}
    else{
      // The leading corner may just graze a side plane while the
      // velocity is parallel to it. Resolve only that shallow overlap.
      const k=(q.depth||.025)+.004,rx=u-k*q.nx,rz=w-k*q.nz
      if(k<.16&&!collision(m,rx,rz,a,false)){
        m.x=rx;m.z=rz;m.angle=a
      }else{
        if(a!==m.angle&&!collision(m,m.x,m.z,a,false))m.angle=a
        else m.yawRate*=-.2
        // A kinematic responder advances in its own update. If this
        // tick's move is blocked, retain our solved speed relative to it.
        if(!hit.responseUnit&&!force?.second&&(!force||q.nx*m.vx+q.nz*m.vz>-.5))m.vx=m.vz=0
      }
    }
    m.speed=m.vx*cos(m.angle)-m.vz*sin(m.angle)
    m.skid=0;m.slide=false
    // A frontal crash still happens once. Only a driveable car pressing
    // its nose against a confirmed building can power out of the stop.
    if(force?.wall&&!force.glide&&!m.totaled&&!m.wrecked&&
       c*q.nx-s*q.nz>.94&&facadePoint(m,hit,q)){
      m.wallDrive={nx:q.nx,nz:q.nz,radius:q.radius,surface:hit,time:0,ready:.14,dir:0,speed:0}
    }
    return force
  }
  // With the wheels off the ground the player can't steer, brake or exit.
  // Simulate the same loose-body contacts while occupied and after a bail.
  function coastCar(m,h){
    const pilot=m===v&&mode==='driving'
    m.contactTime=max(0,m.contactTime-h)
    const x=m.x+m.vx*h,z=m.z+m.vz*h,a=m.angle+h*m.yawRate
    const hit=collision(m,x,z,a,true)
    if(!hit){m.x=x;m.z=z;m.angle=a}
    else smash(m,hit,x,z,a,h)
    const flying=m.tumble&&m.alt>0
    const drag=Math.exp(-h*(flying?.28:m.runaway&&!m.totaled?.52:m.inverted||m.totaled?3.9:2.48))
    m.vx*=drag;m.vz*=drag;m.yawRate*=drag
    if(hypot(m.vx,m.vz)<.14&&abs(m.yawRate)<.15&&!flying){
      m.vx=m.vz=m.yawRate=0;m.runaway=false
    }
    m.speed=cos(m.angle)*m.vx-sin(m.angle)*m.vz
    m.spring+=h*(-156*m.lift-18*m.spring);m.lift+=m.spring*h
    if(settle(m,h)){
      m.runaway=false
      if(m.inverted)stats.roofs++
      if(pilot&&!m.inverted&&!m.totaled)m.skate=.22
    }
    place(m)
    if(!pilot)return
    player.x=m.x;player.z=m.z;player.angle=m.angle+PI/2
    if(m.totaled&&!m.tumble&&!m.vx&&!m.vz&&!m.yawRate&&!m.rest&&feedback<=0){
      feedback=.25;exit()
    }
  }
  // A stunt must have a clear swept path and headroom.
  function landingClear(x,z){
    return supported(x,z)&&!collision(v,x,z,v.angle,false)
  }
  // Keep the expensive city checks local to a real collision. The five
  // probes follow the chassis heading and use each city's elevation datum.
  let flightBoxes=[]
  function airClear(x,z,low,high){
    const c=cos(v.angle),s=sin(v.angle),floor=ground(v,x,z)
    if(!supported(x,z)||vehicleMargin(v,x,z,c,s)<.02)return false
    const radius=v.stock?1:.91
    for(let i=-2;i<=2;i++){
      const d=(v.length*.5-radius)*i*.5,u=x+d*c,w=z-d*s
      if(!supported(u,w))return false
      if(v.stock?outside.stockholm.nav.solid(u-S,w-S,floor+high,floor+low,radius):
        outside.malmo?.nav.solid(u,w,high,low,radius))return false
    }
    bounds(v,x,z,v.angle,next)
    for(const b of flightBoxes){
      if(b.broken||b.taken||b.vehicle?.flight||!overlaps(v,next,b,c,s))continue
      const base=b.floor??floor
      if(base>floor+high||base+(b.h??b.vehicle?.height??Infinity)<floor+low)continue
      if((b.vehicle&&!b.vehicle.bus||b.responseUnit)&&!boxContact(v,x,z,v.angle,b))continue
      return false
    }
    return true
  }
  function boost(side,impact){
    flightBoxes=boxes.filter(b=>!b.broken&&!b.fragment&&b!==channel&&!b.channel&&
      b.vehicle!==v&&b!==v.wall&&abs(b.x-v.x)<19+b.w*.5&&abs(b.z-v.z)<19+b.d*.5)
    if(!launchRoadster(v,landingClear,airClear,side,impact))return false
    stats.airborne++;stats.rolls++
    v.sync=false;marks.stop();place(v)
    return true
  }
  // A stopped car can drive along the face while the tail swings into
  // free space. Retain the usual throttle ramp and actual collision hull.
  function pushWall(m,h,steer,throttle){
    const f=m.wallDrive,{nx,nz}=f
    const probe=(x,z,a)=>collision(m,x,z,a,false,true)
    if(throttle<=.015||!m.tune||m.wrecked||m.spinout||
       probe(m.x+nx*.12,m.z+nz*.12,m.angle)!==f.surface)return false
    const side=sin(m.angle)*nx+cos(m.angle)*nz
    const nose=cos(m.angle)*nx-sin(m.angle)*nz
    const tilt=Math.atan2(side,nose),reach=wallReach(m,f,m.angle)
    const power=Math.sqrt(throttle)*(1-(m.wear?.power||0))
    f.time+=h
    const torque=min(1,f.time*8)*power
    const acceleration=pedal(m,throttle,h)
    m.skid=torque*min(1,max(0,nose*2.7))
    m.wheelSlip=13*m.skid
    m.slide=m.skid>.15
    m.turn=m.steering=m.hitYaw=m.wallEase=m.wallSlide=m.skate=0
    m.rate+=h*((-.018*torque-m.pitch)*65-m.rate*11)
    m.pitch+=h*m.rate
    m.bank+=h*(-m.roll*84-m.bank*12)
    m.roll+=h*m.bank
    // A brief wheelspin leaves time to choose a direction. Prefer a
    // deliberate steer, then the natural approach angle and the clearer side.
    if(f.time<f.ready)return true
    if(!f.dir){
      const preferred=abs(steer)>.1?-Math.sign(steer):abs(side)>.022?Math.sign(side):-1
      function clear(dir){
        for(const t of [.24,.54,.82,1]){
          const a=m.angle+(dir*PI/2-tilt)*t,d=reach-wallReach(m,f,a)-.06
          const travel=dir*t*(3.72-t*1.4)
          if(probe(m.x+nx*d+nz*travel,m.z+nz*d-nx*travel,a))return false
        }
        return true
      }
      if(clear(preferred))f.dir=preferred
      else if(clear(-preferred))f.dir=-preferred
      else{f.ready=f.time+.13;return true}
    }
    const gap=PI/2-f.dir*tilt
    if(gap<.019)return false
    const rate=(1+1.6*power)*min(1,(f.time-f.ready)*5,gap*4)
    const a=m.angle+f.dir*min(gap,h*rate)
    f.speed=min(m.requested,f.speed+h*max(0,acceleration)*(.25+.75*abs(side)))
    const travel=f.dir*h*f.speed
    // Carry only the tangent. Adjust by millimetres as the map normal
    // changes. Never force a pose into another solid.
    let d=reach-wallReach(m,f,a)
    if(!probe(m.x+nx*.026,m.z+nz*.026,m.angle))d+=min(.009,h*.64)
    let x=m.x+nz*travel,z=m.z-nx*travel
    if(probe(x+nx*d,z+nz*d,a)){
      d-=.012
      if(probe(x+nx*d,z+nz*d,a)){
        // A second wall may limit the tail swing. Roll the pivot along
        // the first wall just enough to clear, testing every small step.
        const slide=f.dir*min(5.5*h,abs(a-m.angle)*m.length*.55)
        x+=nz*slide;z-=nx*slide
        if(probe(x+nx*d,z+nz*d,a)){
          m.speed=m.vx=m.vz=f.speed=0
          f.dir=0;f.ready=f.time+.13
          return true
        }
      }
    }
    m.x=x+nx*d;m.z=z+nz*d;m.angle=a
    m.vx=nz*f.speed*f.dir;m.vz=-nx*f.speed*f.dir
    m.speed=m.vx*cos(a)-m.vz*sin(a)
    if(f.speed>1.3)scrape(m,contact(m,nx,nz),-f.dir*f.speed)
    return true
  }
  function step(h,steer,throttle){
    if(v.unsteady>0){
      v.unsteady=max(0,v.unsteady-h)
      const control=1-min(1,v.unsteady*4)
      steer*=control;throttle*=control
    }
    if(v.boat){
      v.contactTime=max(0,v.contactTime-h)
      if(!steerBoat(v,steer,throttle,h,port.clear,boatStrike)&&feedback<=0){
        notify('Shallow edge · Reverse or turn',850);feedback=1.6
      }
      place(v);player.x=v.x;player.z=v.z;player.angle=v.angle+PI/2
      return
    }
    if(v.loadItem){
      if(v.loadItem.dropping||v.loadItem.t<1)throttle=0
      else throttle*=.69
      cargo.move(v,h)
    }
    if(v.tumble||v.inverted||v.totaled){coastCar(v,h);return}
    v.contactTime=max(0,v.contactTime-h)
    if(v.tesla&&v.stunt){
      flyRoadster(v,h,landingClear,airClear)
      place(v);player.x=v.x;player.z=v.z;player.angle=v.angle+PI/2
      return
    }
    if(v.bike){
      // The brief contact recoil and the planted leg are independent.
      // Releasing a brake at rest does not restart the pedal animation.
      support=foot||abs(v.speed)<.16?min(1,support+h*5.5):max(0,support-h*6.5)
    }
    if(v.bus){
      if(!rollBus(v,steer,throttle,h)&&feedback<=0){
        notify('Scrape · Reverse or steer clear',850);feedback=1.2
      }
      if(inWater(v.x,v.z))enterCanal()
      v.spring+=h*(-150*v.lift-16*v.spring)
      v.lift+=h*v.spring
      place(v)
      player.x=v.x;player.z=v.z;player.angle=v.angle+PI/2
      return
    }
    // A held pedal against the same obstruction is one balancing event,
    // not repeated launches. Keep the planted leg until the rider releases,
    // reverses, turns to a clear heading, or the obstruction moves.
    if(v.bike&&braced&&!foot){
      if(throttle*braced<=.03)braced=0
      else{
        const a=v.angle-steer*braced*h*1.52
        if(abs(steer)>.12&&!collision(v,v.x,v.z,a,false)){
          v.angle=a;player.angle=a+PI/2
          place(v)
        }
        // The small recoil covers ~0.49 m. Look past it before pedalling.
        const d=braced*.62
        if(collision(v,v.x+d*cos(v.angle),v.z-d*sin(v.angle),v.angle,false))return
        braced=0
      }
    }
    if(v.bike&&foot>0){
      foot=max(0,foot-h)
      const back=-braced*h*foot*3.2
      const x=v.x+cos(v.angle)*back,z=v.z-sin(v.angle)*back
      if(!collision(v,x,z,v.angle,false)){v.x=player.x=x;v.z=player.z=z}
      v.roll=fallSide*.055*sin(PI*foot/.56)
      place(v)
      return
    }
    const old=v.angle,was=v.slide
    const road=v.place||v.stock||outside.malmo||asphalt(v,v.x,v.z)
    ;[steer,throttle]=damagedControl(v,steer,throttle)
    if(v.wallDrive){
      if(pushWall(v,h,steer,throttle))return finishStep(h,was)
      v.wallDrive=null;v.wheelSlip=0
    }
    const spinning=v.spinout
    if(spinning)spinoutStep(v,h)
    else integrate(v,steer,throttle,h,road?1:.68)
    const x=v.x+v.vx*h,z=v.z+v.vz*h
    // A geographic cutoff is never a stunt ramp, fatal crash, or broken
    // object. Brake here before running any destructive contact test.
    if((v.place||v.stock||outside.malmo)&&vehicleMargin(v,x,z)<.02){
      v.angle=old;startMotion(v);v.braking=true;marks.stop()
      return
    }
    const hit=sweep(v,x,z,v.angle,old)||collision(v,x,z,v.angle,true)
    if(hit){
      const speed=abs(v.speed),direction=Math.sign(v.speed),attempt=v.angle
      v.angle=old;v.sync=false;v.jTurn=null
      const person=v.bike&&!hit.w&&hit!==true
      const force=person?null:smash(v,hit,x,z,attempt,h)
      if(spinning)v.spinout=null
      if(force?.boosted)return
      marks.stop()
      if(v.bike){
        const loss=force?.first.loss??(person?speed:0)
        const yaw=v.hitYaw
        // A safe landing must exist independently of the bicycle. If a
        // narrow gap is blocked, use a balance step and retain control.
        if(loss>=4.35&&exit()){
          if(person&&v.kind==='motorcycle')crash(v,speed,false)
          support=0;mode='tumble';stats.tumbles++
          fallSide=Math.sign((target.x-v.x)*sin(old)+(target.z-v.z)*cos(old))||1
          const rebound=min(5,.9+loss*.21)*direction
          v.vx=-cos(old)*rebound
          v.vz=sin(old)*rebound
          v.yawRate=yaw||-fallSide*min(4.2,loss*.36)
          notify('Tumble · Getting up',1100)
          return
        }
        if(speed>.1&&loss>.6*speed){
          foot=.56;braced=direction;stats.steadies++
          fallSide=steer>0?1:-1
          startMotion(v)
          notify('Foot down · Steer away or reverse',720)
          return
        }
      }
    }else{
      v.x=x;v.z=z
      // A steep scrape can leave a few millimetres of daylight while
      // the nose is still pointing into the wall. Finish the turn under
      // the existing momentum, checking clearance on every physics step.
      if(v.wallEase>0&&v.wallNormal&&abs(steer)<.15&&!spinning){
        const q=v.wallNormal,{angle,offset}=alignWall(v,q,v.angle,h)
        const u=x+q.nx*offset,w=z+q.nz*offset
        if(abs(angle-v.angle)>.0001&&!collision(v,u,w,angle,false)){
          v.angle=angle;v.x=u;v.z=w
          v.speed=v.vx*cos(angle)-v.vz*sin(angle)
          const b=collision(v,u+q.nx*.03,w+q.nz*.03,angle,false)
          if(b&&!b.vehicle&&!b.responseUnit) {
            scrape(v,contact(v,q.nx,q.nz),v.vz*q.nx-v.vx*q.nz)
          }
        }
      }
    }
    finishStep(h,was)
  }
  function finishStep(h,was){
    if(inWater(v.x,v.z))enterCanal()
    if(v.bike)player.stride+=v.speed*h*1.35
    const height=grade(v,v.x,v.z)
    v.spring+=h*((height-v.lift)*150-16*v.spring)
    v.lift+=v.spring*h
    place(v,false,h)
    if(!was&&v.slide){stats.slides++;observeContact?.('drift',v.speed)}
    marks.add(v)
    stats.marks=marks.count;stats.wheels=v.wheels||0
    player.x=v.x;player.z=v.z;player.angle=v.angle+PI/2
  }
  function secondary(h){
    if(shell.count)shell.update(h,player)
    let moving=0
    for(const m of fleet)if((m.airTime||m.rest)&&land(m,h)){
      const f=m.flight
      if(f){
        const t=m.airTime?min(1,m.airTime/f.span):1
        const k=t*t*(3-2*t)
        m.x=f.x+f.dx*k;m.z=f.z+f.dz*k
        m.angle=f.angle+f.side*.75*sin(PI*t)
        // Finish on its side. A subsequent mount lifts the same frame.
        m.roll=f.side*1.29*k
        if(!m.airTime){m.flight=null;m.vx=m.vz=m.yawRate=m.spring=m.hitTime=0}
      }
      place(m)
    }
    for(let i=bikesHit.length-1;i>=0;i--){
      const m=bikesHit[i]
      if(m.flight)continue
      m.noLanding=max(0,(m.noLanding||0)-h)
      m.hitTime=max(0,m.hitTime-h)
      if(!m.hitTime){m.noLanding=0;m.mesh.rotation.x=m.docked?m.home.lean:m.roll;bikesHit.splice(i,1)}
    }
    for(const m of fleet)if(loose(m)){
      if(m.flight)continue // already counted in bikesHit
      moving++
      if(!openFrame(m)||m.forklift){coastCar(m,h);continue}
      m.contactTime=max(0,m.contactTime-h)
      if(m.boat){driftBoat(m,h,port.clear,boatStrike);place(m);continue}
      const speed=hypot(m.vx,m.vz)
      if(speed<.004&&abs(m.yawRate)<.009){
        m.vx=m.vz=m.yawRate=m.spring=0
        continue
      }
      if(m.bus){
        rollBus.coast(m,h,inWater)
        continue
      }
      const x=m.x+m.vx*h,z=m.z+m.vz*h,a=m.angle+h*m.yawRate
      let hit=collision(m,x,z,a,false)
      if(hit&&a!==m.angle&&!collision(m,x,z,m.angle,false)){
        // A rotating corner may touch before the wheels do.
        m.yawRate*=-.23
        hit=false
      }else if(!hit)m.angle=a
      if(!hit){m.x=x;m.z=z}
      else{
        if(hit===true){m.vx=m.vz=m.yawRate=0;continue}
        const dx=hit.x-x,dz=hit.z-z
        const across=(next.w+(hit.w||.56))*.5-abs(dx)<(next.d+(hit.d||.56))*.5-abs(dz)
        const normal=Math.sign(across?dx:dz)||1
        const approach=(across?m.vx:m.vz)*normal
        if(hit.vehicle&&push(m,hit.vehicle,across,normal,next)){
          if(approach>2)m.damage?.(m,hit.x,hit.z)
        }else{
          if(across)m.vx*=-.22
          else m.vz*=-.22
          m.yawRate*=-.32
          if(approach>2)m.damage?.(m,hit.x,hit.z)
        }
      }
      // Airborne vehicles coast. Tyre and ground friction settle each
      // impulse once, with no simulation after all velocities reach zero.
      if(speed<.35)m.runaway=false
      const drag=Math.exp(-h*(m.runaway?.53:m.airTime?.24:m.bike?3.9:m.wrecked?3.65:2.68))
      m.vx*=drag;m.vz*=drag;m.yawRate*=drag
      place(m)
    }
    for(const m of bikesHit)if(!m.flight)m.mesh.rotation.x=(m.docked?m.home.lean:m.roll+m.spin*bank(m))+m.fall*.92*sin(PI*m.hitTime/.58)
    if(debris.count)debris.step(h)
    for(let i=falling.length-1;i>=0;i--){
      const b=falling[i];b.time+=h
      const span=b.span||.43
      tilt(b,min(1,b.time/span))
      if(b.time>=span){falling.splice(i,1);refreshShadow()}
    }
    for(let i=bumped.length-1;i>=0;i--){
      const p=bumped[i];p.bump=max(0,p.bump-h)
      // Never add an eased displacement on top of a solved impact.
      if(!p.ragdoll?.driven){
        const k=1-(p.bump/.62)**3
        p.x=p.bx+(p.tx-p.bx)*k;p.z=p.bz+(p.tz-p.bz)*k
      }
      if(!p.bump){p.vehicleHit=null;bumped.splice(i,1)}
    }
    stats.peak=max(stats.peak,moving+bikesHit.length+falling.length+bumped.length+(mode==='driving'?1:0))
  }
  function update(dt,steer,throttle){
    roadUsers.update(dt,v,selected)
    for(const m of patrolCars)m.step(dt,m.speed,0,m.wrecked?1:m.patrolDamage,m.wheelSlip)
    // The usual 90 Hz clock. Subdivide only fast motion, including the
    // other body when the driver has bailed or either car is in flight.
    const h=1/90
    accumulator+=min(.08,dt)
    const n=min(8,Math.floor(accumulator/h+1e-8))
    accumulator-=n*h
    feedback-=dt;hold-=dt
    offenceTime=max(0,offenceTime-dt)
    rubTime=max(0,rubTime-dt);rubSound=max(0,rubSound-dt)
    impactView=max(0,impactView-dt*.72)
    marks.advance(dt,player)
    stats.smoke=marks.cloud.count;stats.marks=marks.count;stats.sparks=marks.sparks.count
    if(hold<=0){look*=Math.exp(-dt*4);pitch*=Math.exp(-dt*4)}
    if(glass.active)glass.update(dt)
    for(const stop of stops)if(stop.down&&stop.time<.47){
      stop.time+=dt
      foldStop(stop,min(1,stop.time/.47))
      if(stop.time>=.47)refreshShadow()
    }
    // Sample the path after contact resolution, including motion driven
    // by a booster or spin. Use simulated time even on sub-step frames.
    let travelled=0
    for(let i=0;i<n;i++){
      let fastest=0
      for(const m of fleet)if(m.vx||m.vz)fastest=max(fastest,abs(m.vx),abs(m.vz))
      const pieces=min(5,1+Math.floor(fastest/24))
      for(let j=0;j<pieces;j++){
        const car=mode==='driving'?v:null,x=car?.x,z=car?.z
        if(car)step(h/pieces,clamp(steer),clamp(throttle))
        secondary(h/pieces)
        if(car)travelled+=hypot(car.x-x,car.z-z)
      }
    }
    if(mode!=='driving')groundSpeed=0
    else if(n)groundSpeed=travelled/(n*h)
    if(mode==='diving'){
      elapsed+=dt
      const t=min(1,elapsed/.91),k=min(1,t*1.64)
      blend=1-k;player.x=arrival.x+(target.x-arrival.x)*k;player.z=arrival.z+(target.z-arrival.z)*k
      player.angle=target.angle;player.pace=0
      if(t===1){mode='foot';v=null}
      return
    }
    if(mode==='water'){
      elapsed+=dt
      const k=Math.exp(-dt*2.9)
      v.vx*=k;v.vz*=k
      // Carry through the lip, then settle in this reach, clear of the arch.
      v.x=max(71.51,min(98.49,v.x+v.vx*dt))
      v.z=v.z<12?max(-199,min(11.9,v.z+v.vz*dt)):min(199,max(32.1,v.z+v.vz*dt))
      if(v.bus){
        // Guide the long body clear of the lip while settling. Do not
        // draw the rear half submerged in pavement or under the bridge.
        const d=abs(cos(v.angle))*8.8+1.52
        const width=abs(sin(v.angle))*8.8+1.52
        const ease=1-Math.exp(-dt*4)
        v.x+=(max(71.5+d,min(98.5-d,v.x))-v.x)*ease
        v.z+=((v.z<12?min(12-width,v.z):max(32+width,v.z))-v.z)*ease
        v.bend*=k
      }
      v.lift=max(-4.76,-6.2*elapsed*elapsed)
      v.pitch=-.13*Math.sign(v.speed)*min(1,elapsed*3)
      place(v);player.x=v.x;player.z=v.z
      return
    }
    if(mode==='driving'||mode==='foot')return
    if(mode==='approach'){
      const k=min(1,(elapsed+=dt)/arrival.duration)
      const dx=arrival.x-target.x,dz=arrival.z-target.z
      const x=target.x+dx*k,z=target.z+dz*k
      if(!clearAt(v,x,z)||v.wrecked||loose(v)||v.airTime){
        v=null;mode='foot';player.pace=0;return
      }
      player.x=x;player.z=z;player.angle=Math.atan2(dx,dz)
      player.pace=.84;player.stride+=dt*10
      if(k===1){
        target={x,z,angle:player.angle};elapsed=0
        if(v.tesla&&v.locked)mode='trying'
        else{mode='entering';doorway=doorwayRig(v,target,null)}
      }
      return
    }
    // Keep the continuous body intact. Only an unlocked car can ever
    // construct the opening panel, slide the player inside or take throttle.
    if(mode==='trying'){
      const {side,delta}=arrival
      const before=elapsed,t=min(1,(elapsed+=dt)/1.34)
      const reach=min(1,t/.34)*min(1,(1-t)/.26)
      const yaw=v.angle+(side>0?PI:0)+Math.atan2(side*delta,.60)
      player.angle=target.angle+Math.atan2(sin(yaw-target.angle),cos(yaw-target.angle))*min(1,t/.28)
      player.pace=0
      for(const beat of [.48,.84])if(before<beat&&elapsed>=beat)sound.play('click',v,.84,.64)
      const tug=max(0,1-abs(elapsed-.56)/.14,1-abs(elapsed-.92)/.14)
      boarding={sit:0,reach,pull:0,side,locked:v,tug}
      if(t>=1){
        boarding=null;mode='foot';v=null;blend=0
        notify('Tesla locked · Jensen has the keys',2300)
      }
      return
    }
    const tumble=mode==='tumble'
    const span=tumble?1.32:v.bike?duration:v.pilot?2.96:v.bus?1.83:1.55
    // A passing person or moving vehicle can occupy the dock after
    // disembarkation starts. Reverse the same animation without snapping.
    if(mode==='exiting'&&v.boat&&target.dock&&!port.valid(target.dock)){
      mode='entering';elapsed=span-elapsed
      notify('Landing occupied · Try again',1100)
    }
    elapsed=min(span,elapsed+dt)
    const t=elapsed/span,e=t*t*(3-2*t)
    if(doorway){
      const entering=mode==='entering'
      boarding=doorway.animate(player,entering?t:1-t,entering)
      blend=boarding.sit
      player.stride+=dt*9
      if(t===1){
        shut();player.pace=0
        if(entering){
          roadUsers.eject(v)
          if(v.ejected){v.ejected();v.ejected=null}
          mode='driving';place(v);player.x=v.x;player.z=v.z;player.g.visible=false
        }else{mode='foot';v=null;player.g.visible=true}
      }
      return
    }
    if(tumble){
      const dx=v.vx*dt,dz=v.vz*dt
      const a=v.angle+v.yawRate*dt
      if(!collision(v,v.x+dx,v.z+dz,a,false)&&!intersects({x:target.x,z:target.z,w:.66,d:.66},next)){
        v.x+=dx;v.z+=dz;v.angle=a
      }
      v.vx*=Math.exp(-dt*4);v.vz*=Math.exp(-dt*4);v.yawRate*=Math.exp(-dt*3)
      if(t===1){startMotion(v);v.flat=true}
      v.roll=-fallSide*(1.32*min(1,e*3.5)+.07*sin(PI*t*4))
      place(v)
    }
    blend=mode==='entering'?e:1-e
    if(mode==='entering'&&arrival.lean){
      v.roll=arrival.lean*(1-e)
      place(v)
    }
    if(v.docked && mode==='entering'){
      v.x=v.home.x+(arrival.x-v.home.x)*e;v.z=v.home.z+(arrival.z-v.home.z)*e
      const da=arrival.angle-v.home.angle
      v.angle=v.home.angle+Math.atan2(sin(da),cos(da))*max(0,(e-.65)/.35)
      if(t===1)v.docked=false
      place(v)
    }
    const mount=tumble?max(0,1-2.1*e):blend
    player.x=target.x+(v.x-target.x)*mount
    player.z=target.z+(v.z-target.z)*mount
    if(v.bus){
      const k=min(1,blend*1.6),inside=max(0,(blend-.625)/.375)
      player.x=target.x+(portal.x-target.x)*k+(v.x-portal.x)*inside
      player.z=target.z+(portal.z-target.z)*k+(v.z-portal.z)*inside
    }
    if(v.bike&&!tumble)support=blend
    const da=v.angle+PI/2-target.angle
    player.angle=target.angle+Math.atan2(sin(da),cos(da))*blend
    player.stride+=dt*8;player.pace=.75
    player.g.visible=v.bike||v.boat||v.forklift||blend<(v.bus?.625:.86)
    if(t===1){
      mode=mode==='entering'?'driving':'foot'
      player.pace=0
      if(mode==='foot'){
        if(v.boat){
          player.level=target.level;player.dive=0;player.bridgeSide=0
          if(target.swimming)Object.assign(player,{swimming:true,basin:v.basin,entrySpeed:1.3})
        }
        v=null
      }else place(v)
    }
  }
  // The same lifetime for a local suggestion, creator placement or a
  // temporary activity car. The caller owns its clear player landing.
  function install(kind,point,lists=[]){
    const spec=vehicleFits(kind)
    if(!spec||!Number.isFinite(point.x+point.z+point.angle))return null
    if(point.id&&fleet.some(o=>o.id===point.id))return null
    const {x,z,angle,basin}=point
    const candidate={...point,...spec,kind,wall:{}}
    if(spec.boat){
      if(!basin||!point.landing||!port.clear(candidate,x,z,angle))return null
    }else if(collision(candidate,x,z,angle,false))return null
    const m=instantiate(kind,point,spec,fleet)
    if(!m)return null
    const parts=[]
    attachFleet({vehicles:[m]},parts)
    scene.add(m.mesh)
    m.partLists=new Set([boxes,...lists])
    for(const a of m.partLists)a.push(...parts)
    return m
  }
  function remove(m){
    if(!m?.partLists)return false
    if(m===v){
      shut();marks.stop();mode='foot';v=null;player.g.visible=true
      foot=support=braced=elapsed=blend=0
    }
    if(selected===m)selected=null
    if(m.boat)port.remove(m)
    cargo.release(m)
    outside.restoreTyres?.(m)
    shell.restore(m)
    for(const list of [...m.partLists,fleet,bikesHit]){
      for(let i=list.length-1;i>=0;i--)
        if(list[i]===m||list[i].vehicle===m)list.splice(i,1)
    }
    m.partLists=null
    if(m.lights){
      m.lights.geometry.dispose();m.lights.material.dispose();m.lights.dispose()
    }
    for(const rim of m.rims||[])rim.node.geometry.dispose()
    if(patrolCars.delete(m)){
      m.pilot=m.ejected=null
      // Geometry, shade and beacon materials are shared by all patrols.
      m.mesh.getObjectByName('patrol body').material.dispose()
      for(const node of m.mesh.children)if(node.isInstancedMesh&&node!==m.lights)node.dispose()
    }
    m.mesh.removeFromParent()
    return true
  }
  function seat(m){
    if(mode!=='foot'||!m?.partLists||m.rider||m.inverted||m.wrecked||m.boat||m.bike||m.bus||m.forklift)return false
    v=m;selected=null;mode='driving';blend=1
    elapsed=hold=look=pitch=foot=braced=support=0
    startMotion(m);place(m)
    Object.assign(player,{x:m.x,z:m.z,level:ground(m,m.x,m.z),angle:m.angle+PI/2,pace:0,swimming:false})
    player.g.visible=false
    return true
  }
  function position(m,x,z,angle){
    if(!m?.partLists||m===v||m.boat||m.airTime||m.wrecked||m.tumble||m.inverted||loose(m)||
      !Number.isFinite(x+z+angle))return false
    const n=max(1,Math.ceil(hypot(x-m.x,z-m.z)/.33))
    if(n>24)return false
    for(let i=1;i<=n;i++)if(collision(m,m.x+(x-m.x)*i/n,m.z+(z-m.z)*i/n,angle,false))return false
    Object.assign(m,{x,z,angle});place(m)
    return true
  }
  return {
    ...restoreVehicle(outside,shell,place,()=>v),
    cartStrike(b,other,vx,vz){
      if(other.rider||other.retired||other.docked||other.flight||other.boat||other===v)return
      const speed=hypot(vx,vz)
      if(speed<.35)return
      const cart={vx,vz,spec:{mass:.108}}
      transfer(cart,other,vx/speed,vz/speed,b.x,b.z)
    },
    install,remove,seat,position,marina:port,
    get aboard(){return !!v?.boat},
    get surface(){return v?.boat?(target.level||0)*(1-blend)+v.basin.y*blend:0},
    get forkTarget(){return mode==='driving'&&v.forklift&&!v.wrecked&&!v.tumble?
      (v.loadItem?.obj||cargo.candidate(v)):null},
    hoist(){if(mode==='driving'&&v.forklift&&!v.wrecked&&!v.tumble)cargo.toggle(v)},
    kerb(m){return busDoor(m,player,clearAt,route)?.portal},
    canBorrow(m){return m.bike&&m.docked&&m!==v&&m!==selected&&!m.retired&&!m.hitTime&&!m.rider},
    rollBike(m){m.docked=false;place(m)},
    reset,enter,borrow,exit,update,choose,stats,attachFleet,addTraffic(barriers,route){return roadUsers.add(attachFleet,barriers,!route,route)},
    cutVehicle:shell.cut,prepareBody:shell.prepare,
    punchPane(b){
      const vx=Math.sign(b.x-player.x)||1,vz=Math.sign(b.z-player.z)||1
      return breakPane(b,{vx:7*vx,vz:7*vz})
    },
    scatterProp(b,point){
      if(b.broken||b.taken||b.vehicle)return
      const angle=Math.atan2(b.x-point.x,b.z-point.z)
      const fx=sin(angle),fz=cos(angle)
      const impulse={vx:fx*16,vz:fz*16}
      if(b.shelter){
        if(!stops.includes(b.shelter))stops.push(b.shelter)
        collapse(b.shelter,impulse,glass)
      }else if(b.pane){
        if(!glass.hit(b,impulse))paneState(b,true)
      }else if(b.parts?.length){
        Object.assign(b,{broken:true,fx,fz,span:.97,up:b.tree?4:6.1,pushX:0,pushZ:0,dx:fx*3.1,dz:fz*3.1,time:0})
        if(falling.length>=32)tilt(falling.shift(),1)
        falling.push(b)
      }else return
      refreshShadow()
    },
    patrolHit,resetPatrol:unit=>shell.restore(unit),
    onApron:(x,z)=>!!apron?.(x,z),
    rollPast(p,roll,side){
      // Same traced landing and airborne pose as a car contact. Cancel
      // a pending strike so it cannot resolve from the landing point.
      if(p.angry)Object.assign(p,{action:'run',t:0,hit:false,pace:0})
      if(p.armed)p.armed.spark.visible=false
      displace({x:player.x,z:player.z,vx:roll.x*10,vz:roll.z*10},p,side)
    },
    idle(dt){if(mode!=='foot')return;if(shell.count||marks.count||marks.cloud.count||marks.sparks.count||impactView||glass.active||bikesHit.length||debris.count||falling.length||bumped.length||stops.some(s=>s.down&&s.time<.47)||fleet.some(m=>m.tumble||m.airTime||m.rest||m.vx||m.vz||m.yawRate))update(dt,0,0);else roadUsers.update(dt,v,selected)},
    visibility(show,pressure=0,aim=false){
      const range=pressure>=2?39:58
      for(const m of fleet){
        const distance=(player.x-m.x)**2+(player.z-m.z)**2
        m.mesh.visible=(show||m===v&&mode!=='foot')&&!(m.bike&&m.retired)&&(!(m.stock||m.kind)||distance<233**2)
        if(m.mesh.visible&&(m.plates||m.mesh.userData?.fleetKey)){
          const threshold=range+(m.distantBody?.visible?-5:0)
          fleetDetail(m,!aim&&m!==v&&distance>threshold*threshold)
        }
      }
      marks.mesh.visible=show&&marks.count>0;marks.cloud.visible=show&&marks.cloud.count>0
      marks.sparks.visible=show&&marks.sparks.count>0
    },
    get occupied(){return mode==="foot"?null:v},
    get bus(){return !!v?.bus},get foot(){return foot},get planted(){return support},
    get active(){return mode!=='foot'},get driving(){return mode==='driving'},
    get speed(){return v?hypot(v.vx,v.vz):0},
    get groundSpeed(){return groundSpeed},
    get impact(){return impactView},
    get coasting(){return !!(v?.tumble||v?.totaled||v?.inverted||v?.stunt||v?.spinout)},
    get level(){return mode==='water'?v.lift:v?.alt||0},get phase(){return mode},get riderFall(){return mode==='tumble'?elapsed/1.32:null},get bike(){return v?.bike},get blend(){return blend},
    get yaw(){
      if(v?.tesla&&v.locked){
        // The longer landscape boom lined the charging post up with Jensen
        // after a failed door pull, so even clicks on his jacket hit the post.
        const clearPost=!v.stock&&arrival.side>0&&camera?.aspect>1
        return v.angle+(arrival.side<0?PI:0)+(v.stock?1.19:clearPost?1.22:1.04)
      }
      if(v.tumble)return v.tumble.impactYaw-PI/2+look
      if(v.spinout)return v.spinout.angle-PI/2+look
      const lateral=v.vx*sin(v.angle)+v.vz*cos(v.angle)
      const lag=!v.jTurn&&v.speed>3?Math.atan2(lateral,v.speed)*.67:0
      return v.angle-lag-PI/2+look
    },get pitch(){return pitch},
    look(dx,dy){look-=dx*.018;pitch=clamp((pitch-dy*.005)/.34)*.34;hold=1.2},
    pose(){
      if(boarding)return boardingPose(player,boarding)
      if(mode==='diving'){
        const t=elapsed/.91,k=sin(PI*t)
        player.body.rotation.x=2*PI*t
        player.body.position.y+=.61*sin(PI*min(1,t*1.6))+.89*(1-cos(2*PI*t))
        for(const l of player.limbs){l.arm.rotation.x=-2.3*k;l.hip.rotation.x=-1.52*k;l.knee.rotation.x=1.82*k}
        return
      }
      if((v.boat||v.forklift||v.bike&&v.kind&&v.kind!=='bicycle')&&mode!=='tumble')
        return riderPose(player,v,blend)
      if(v.bike){
        player.g.rotation.y=player.angle
        if(mode==='tumble'){
          const t=elapsed/1.32,arc=sin(PI*t)
          player.body.position.y+=.52*sin(PI*min(1,t*1.85))+.13*arc
          player.body.rotation.z=fallSide*1.38*arc
          player.body.rotation.x=-.57*arc
          player.trunk.rotation.x+=.38*arc
          for(const l of player.limbs){
            l.arm.rotation.z+=l.s*1.06*arc
            l.hip.rotation.x-=.78*arc;l.knee.rotation.x+=1.22*arc
          }
          return
        }
        const plant=support*blend
        player.g.position.x-=cos(v.angle)*.146*blend
        player.g.position.z+=sin(v.angle)*.146*blend
        player.body.rotation.z=v.roll*blend-fallSide*plant*.085
        player.body.position.y+=(v.seat-.821+v.lift)*blend
        player.trunk.rotation.x+=(.38-.11*support-player.trunk.rotation.x)*blend
        player.body.position.y-=(v.seat-.789)*plant
        for(const l of player.limbs){
          const phase=l.s*sin(player.stride)
          const weight=l.s===fallSide?plant:0
          l.hip.rotation.z=l.s*weight*.36
          l.hip.rotation.x-=blend*(.79+phase*.32)*(1-weight)
          l.knee.rotation.x+=blend*(1.13+phase*.54)*(1-weight)
          // Match the two grip centres at the authored 1.05 m handle height.
          const side=fallSide*l.s
          l.arm.rotation.x+=(-.35+(.03+.01*side)*support-l.arm.rotation.x)*blend
          l.elbow.rotation.x+=(-1.24-.36*support+.02*side-l.elbow.rotation.x)*blend
          l.arm.rotation.z+=(l.s*(.16+(.06+.05*side)*support)-l.arm.rotation.z)*blend
        }
      }else{
        player.body.position.y-=.39*blend
        player.trunk.rotation.x+=.8*blend
        for(const l of player.limbs){
          l.hip.rotation.x-=.91*blend;l.knee.rotation.x+=1.53*blend
          l.arm.rotation.x-=sin(blend*PI)*.83
        }
      }
    }
  }
}
