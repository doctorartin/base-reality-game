import {launchRoadster,flyRoadster} from './tesla-stunt.js'
import {vehicleMargin} from './playable.js'
import {roadY} from './stockholm/streets.js'
import {S} from './stockholm/places.js'
import {traffic} from './traffic.js'
import {sound} from './soundscape.js'
import {doorwayRig,boardingPose} from './boarding.js'
import {damagedControl,rollWheels} from './tyres.js'
import { busController, parkBus, busDoor } from './transit.js'
import { kick,land,bank,transfer,bikeFlight } from './vehicle-air.js'
import { glassPool, paneState, collapse, foldStop } from './glass.js'
import { intersects } from './layout.js'
import { startMotion,clamp } from './chassis.js'
import {cast,bumpPath} from './contacts.js'
import { channel } from './canal.js'
import { integrate } from './backend.js'
import { tracks, damage, tilt, rearLights } from './drive-effects.js'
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
export function ride(outside, player, notify, crash=()=>false, camera){
  const {fleet,people,boxes,scene}=outside
  const marks=tracks(scene)
  const stats={impacts:0,slides:0,marks:0,peak:0,signs:0,bumps:0,rails:0,scrapes:0,trees:0,bikes:0,wheels:0}
  const glass=glassPool(scene)
  const falling=[],bumped=[]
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
    !outside.malmo||outside.malmo.nav.safe(p.x,p.z,0,1.59,probeOnly?null:districtImpact(m,!forecast)))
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
    return (m!==v||mode==='diving')&&(m.vx||m.vz||m.airTime||m.yawRate)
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
      if(outside.malmo?.nav.car(m,end.x,end.z,cos(m.angle),sin(m.angle))||!supported(end.x,end.z)||personAt(end.x,end.z,1.2)||intersects(end,stairs))return false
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
    if(other===v||other.flight||m.bus&&other.bus)return 0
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
    transfer(m,other,nx,nz,p.x,p.z)
    if(!m.bike&&closing>1.6)other.damage?.(other,p.x,p.z)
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
    if(m.bike||!outside.malmo?.items)return null
    if(!active)return outside.malmo.items.light
    return p=>{
      if(!outside.malmo.items.scatter(p,m.vx,m.vz))return false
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
  function clearBike(m,other){
    if(!other?.bike||m.bike||other.rider||other.retired||abs(m.speed)<.001)return false
    if(other.flight||other.flat)return true
    const a=m.angle,d=Math.sign(m.speed),force=max(3.1,abs(m.speed))
    const side=Math.sign((other.x-m.x)*sin(a)+(other.z-m.z)*cos(a))||1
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
    if(clearProp(m,b)||clearBike(m,b.vehicle))return true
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
    if(p.action||bumped.length>=12)return false
    const side=Math.sign((p.x-m.x)*sin(m.angle)+(p.z-m.z)*cos(m.angle))||1
    displace(m,p,side)
    stats.bumps++
    return true
  }
  function displace(m,p,side){
    bumpPath(p,m,side,(x,z)=>supported(x,z)&&(m.stock?outside.stockholm.street(x-S,z-S,.39):outside.malmo?.nav.safe(x,z,0,.39)!==false)&&!boxes.some(b=>b.vehicle!==m&&!b.broken&&intersects({x,z,w:.68,d:.68},b)))
    bumped.push(p)
  }
  function enterCanal(){
    mode='water';elapsed=0;marks.stop();v.slide=false
    v.alt=v.airTime=v.spin=v.nose=v.rollSpeed=0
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
      m.width=2.68;m.length=17.56
      return
    }
    m.width=m.bike?.51:1.93
    m.length=m.bike?1.79:4.5
    if(!m.bike){m.damage=damage(m.mesh);m.lights=rearLights(m.mesh)}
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
      m.hitTime=0;m.docked=m.bike
      m.wall.vehicle=m
      // Thin slices avoid blocking the boarding side of a diagonal car
      // with the vacant corners of its axis-aligned bounding rectangle.
      if(m.bus){for(const b of m.spans)b.vehicle=m}
      else m.sections=Array.from({length:5},()=>({vehicle:m,h:m.wall.h}))
      place(m)
      barriers.push(...(m.bus?m.spans:m.sections))
      fleet.push(m)
    }
  }
  function place(m){
    rollWheels(m)
    if(m.bus)return parkBus(m)
    const k=bank(m)
    const rotation=m.airTime*m.rollSpeed
    // Models pivot at ground level. Raise the roof while inverted to
    // rotate about the cabin, without translating the collision footprint.
    const floor=m.stock?roadY(m.x-S,m.z-S):0
    let incline=0
    if(floor>0){
      const x=m.x-S,z=m.z-S,c=cos(m.angle),s=sin(m.angle)
      incline=(roadY(x+c,z-s)-roadY(x-c,z+s))*.5
    }
    m.mesh.position.set(m.x,floor+m.lift+m.alt+.75*(1-cos(rotation)),m.z)
    m.mesh.rotation.set(m.docked?m.home.lean:m.roll+rotation+m.spin*k+(m===v&&m.bike?-fallSide*support*.095:0),m.angle,incline+m.pitch+m.nose*k,'YXZ')
    if(m.lights){
      m.lights.visible=m===v&&mode==='driving'||!!(m.pilot&&m.braking)
      m.lights.material.color.setHex(m.braking?0xff3830:0xc91712)
      m.lights.scale.y=m.braking?1.32:1
      m.lights.position.y=m.braking?-.205:0
    }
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
  const roadUsers=traffic(outside,player,place,camera)
  roadUsers.add(attachFleet,boxes)
  let doorway,boarding
  function shut(){
    doorway?.close()
    doorway=boarding=null
  }
  let deflect=null,sideBias=0,accumulator=0
  function reset(){
    shut();roadUsers.reset()
    outside.malmo?.items?.recall?.()
    outside.malmo?.items?.reset()
    deflect=null;accumulator=0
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
      m.runaway=false;Object.assign(m,m.home)
      if(m.tesla){m.locked=true;m.stunt=null;m.lockout=m.landings=0}
      startMotion(m)
      m.hitTime=0;m.flight=null;m.flat=false;m.noLanding=0;m.docked=m.bike;m.sync=false;m.slide=false
      if(m.dent)m.dent.visible=false
      place(m)
    }
    for(const b of boxes)if((b.parts||b.impacted)&&b.broken){
      if(!b.members||b.impacted)tilt(b,0)
      b.broken=b.impacted=false;refreshShadow()
    }
    bikesHit.length=0
    for(const p of bumped)p.bump=0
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
    return supported(x,z)&&(m.place?m.place.clear(x,z):m.stock?outside.stockholm.street(x-S,z-S):outside.malmo?.nav.safe(x,z,0,.39)!==false)&&!personAt(x,z,.66)&&
      !candidates.some(b=>b!==m.wall&&b.vehicle!==m&&!b.broken&&intersects(probe,b))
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
    if(m.wrecked||m.hitTime>0||loose(m)||m.airTime)return false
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
    if(m.pilot){
      const side=Math.sign(dx*s+dz*c)||1
      const x=m.x+2.24*side*s-1.38*c,z=m.z+2.24*side*c+1.38*s
      if(!clearAt(m,x,z))return false
    }
    return abs(dx*c-dz*s)<m.length*.48 && abs(dx*s+dz*c)<m.width*.5+1.55 &&
      route(m,m.x,m.z)
  }
  function choose(allowed,bikeOffset,precise=false){
    let best=null,distance=Infinity
    if(mode==='foot'&&allowed)for(const m of fleet){
      const d=hypot(player.x-m.x,player.z-m.z)
      if(m.bus){
        if(d<11&&canBoard(m)){
          const q=busDoor(m,player,clearAt,route).portal
          const score=hypot(player.x-q.x,player.z-q.z)
          if(score<distance){best=m;distance=score}
        }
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
  function enter(bikeOffset){
    if(mode!=='foot'||!selected||!canBoard(selected)||
       (selected.bike&&bikeOffset&&bikeOffset(selected)===null))return false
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
        if(close.some(o=>intersects(next,o))||outside.malmo.nav.car(bike,x,z,cos(angle),sin(angle))||personAt(x,z,.94))continue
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
    target={x:player.x,z:player.z,angle:player.angle}
    const dock=v.docked?(v.dock||stationDock):null
    arrival={x:v.x+(dock?.x||0),z:v.z+(dock?.z||0),angle:dock?.angle??v.angle}
    mode='entering';elapsed=0;look=pitch=hold=0
    arrival.lean=v.bike&&!v.docked?v.roll:0
    if(v.tesla&&(v.locked||hypot(player.x-v.x,player.z-v.z)>2.49)){
      mode='approach'
      arrival=demoDoor(v)
      arrival.duration=max(.16,hypot(arrival.x-player.x,arrival.z-player.z)/3.45)
    }else if(!v.bike)doorway=doorwayRig(v,target,portal)
    if(v.lane)v.lane.velocity=0
    startMotion(v);v.sync=false
    return true
  }
  function exit(){
    if(mode!=='driving'||v.airTime||v.stunt)return false
    if(v.bus){
      const door=busDoor(v,player,clearAt,route,true)
      if(!door){notify('All exits blocked · Move the bus');return false}
      portal=door.portal
      target={...door.landing,angle:Math.atan2(door.landing.x-portal.x,door.landing.z-portal.z)}
      mode='exiting';elapsed=0;startMotion(v);place(v);doorway=doorwayRig(v,target,portal)
      return true
    }
    function dismount(){
      if(v.bike||abs(v.speed)<3)return false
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
      if(!v.bike)doorway=doorwayRig(v,target,null)
      return true
    }
    // The walking proxy is axis aligned. Also offer an end of the car when
    // a diagonally parked door has no collision-safe standing room.
    for(const [x,z] of [[v.x,v.z-v.wall.d/2-.57],[v.x,v.z+v.wall.d/2+.57],
      [v.x-v.wall.w/2-.57,v.z],[v.x+v.wall.w/2+.57,v.z]]){
      if(!clearAt(v,x,z)||!route(v,x,z))continue
      target={x,z,angle:Math.atan2(x-v.x,z-v.z)}
      if(dismount())return true
      mode='exiting';elapsed=0;startMotion(v);place(v);if(!v.bike)doorway=doorwayRig(v,target,portal);marks.stop()
      return true
    }
    notify('Exit blocked · Move a little farther')
    return false
  }
  function collision(m,x,z,a,active,forecast=false){
    const c=cos(a),s=sin(a)
    bounds(m,x,z,a,next)
    if(m.place)return vehicleMargin(m,x,z,c,s)<.02||m.place.carBlocked(x,z,c,s)
    if((m.stock||outside.malmo)&&vehicleMargin(m,x,z,c,s)<.02)return true
    if(m.stock?outside.stockholm.blockedCar(m,x,z,c,s):outside.malmo?.nav.car(m,x,z,c,s,(active&&abs(m.speed)>.001||forecast)?districtImpact(m,active):null))return true
    if(overlaps(m,next,stairs,c,s))return stairs
    if(!active&&inWater(x,z))return true
    for(const b of boxes){
      if(b.vehicle?.flight||b===channel||b.channel||b===m.wall||b.vehicle===m||b.broken||!overlaps(m,next,b,c,s))continue
      if(active&&!m.bike&&b.pane&&breakPane(b,m))continue
      if(forecast&&(light(b)||b.vehicle?.bike))continue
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
  function sweep(m,x,z,a,old,preview=false){
    if(m.bike||abs(m.speed)<.02)return
    let t=2,best
    // At most one release per substep. The remaining props still block.
    m.angle=old
    for(const b of boxes){
      if(!b.parts||light(b)||b.rack||b.rail||b.broken||b.taken||abs(b.x-x)>4+b.w/2||abs(b.z-z)>4+b.d/2)continue
      if(cast(m,x,z,a,b,hitInfo)&&hitInfo.t<t){
        best=b;t=hitInfo.t
        if(!preview){b.fx=hitInfo.fx;b.fz=hitInfo.fz;b.offset=hitInfo.offset}
      }
    }
    m.angle=a
    if(preview||!best)return best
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
  // Keep the rest of the fleet on the original contact and crash paths.
  function landingClear(x,z){
    return supported(x,z)&&!collision(v,x,z,v.angle,false)
  }
  function headroom(x,z){
    const c=cos(v.angle),s=sin(v.angle)
    if(!v.stock)return !outside.malmo||[0,2,-2].every(d=>!outside.malmo.nav.solid(x+d*c,z-d*s,6.6,1.6,1.06))
    const base=roadY(x-S,z-S)
    for(const d of [-1.6,0,1.6]){
      if(outside.stockholm.nav.solid(x-S+d*c,z-S-d*s,base+6.6,base+1.6,1.06))return false
    }
    return true
  }
  function step(h,steer,throttle){
    if(v.tesla){
      if(v.stunt){
        flyRoadster(v,h,landingClear)
        place(v);player.x=v.x;player.z=v.z;player.angle=v.angle+PI/2
        return
      }
      v.lockout=max(0,v.lockout-h)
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
    const road=v.place||v.stock||asphalt(v,v.x,v.z)
    ;[steer,throttle]=damagedControl(v,steer,throttle)
    integrate(v,steer,throttle,h,road?1:.68)
    const x=v.x+v.vx*h,z=v.z+v.vz*h
    // A geographic cutoff is never a stunt ramp, fatal crash, or broken
    // object. Brake here before running any destructive contact test.
    if((v.place||v.stock||outside.malmo)&&vehicleMargin(v,x,z)<.02||v.place?.carBlocked(x,z,cos(v.angle),sin(v.angle))){
      v.angle=old;startMotion(v);v.braking=true;marks.stop()
      return
    }
    const armed=v.tesla&&abs(v.speed)>=3.15&&!(v.lockout>0)
    if(armed){
      // Predict solids without calling the destructive sweep. People retain
      // the normal game rules. A wall, curb barrier or traffic body can launch.
      const solid=sweep(v,x,z,v.angle,old,true)||collision(v,x,z,v.angle,false,true)
      if(solid&&!people.includes(solid)){
        const heading=v.angle
        v.angle=old
        if(launchRoadster(v,landingClear,headroom,steer||1)){
          if(v.stunt){stats.airborne++;stats.rolls++}
          v.sync=false;marks.stop();place(v)
          return
        }
        v.angle=heading
      }
    }
    const hit=(!armed&&sweep(v,x,z,v.angle,old))||collision(v,x,z,v.angle,true)
    if(!hit||hit!==deflect)deflect=null
    if(hit){
      const speed=abs(v.speed)
      v.angle=old;v.sync=false
      const other=hit.vehicle
      if(!v.tesla&&!v.bike&&!v.bus&&speed>15.9&&!light(hit)&&!hit.parts&&!hit.pane&&!hit.rail&&!other?.bike&&
         hypot(v.vx-(other?.vx||0),v.vz-(other?.vz||0))>15.9&&crash(v,true)){
        startMotion(v);marks.stop();mode='foot';blend=0;v=null;return
      }
      let closing=0
      if(other){
        const dx=hit.x-x,dz=hit.z-z
        const across=(next.w+hit.w)*.5-abs(dx)<(next.d+hit.d)*.5-abs(dz)
        const normal=Math.sign(across?dx:dz)||1
        closing=push(v,other,across,normal,next)
        if(!v.bike&&!other.bike)toss(v,closing,Math.sign(dx*sin(old)+dz*cos(old))||1)
      }
      if(v.bike){
        const direction=Math.sign(v.speed)
        // A safe landing must exist independently of the bicycle. If a
        // narrow gap is blocked, use a balance step and retain control.
        if(speed>=4.35&&exit()){
          support=0;mode='tumble';stats.tumbles++
          fallSide=Math.sign((target.x-v.x)*sin(old)+(target.z-v.z)*cos(old))||1
          v.vx=-cos(old)*direction*1.38
          v.vz=sin(old)*direction*1.38
          notify('Tumble · Getting up',1100)
          return
        }
        if(speed>.1){
          foot=.56;braced=direction;stats.steadies++
          fallSide=steer>0?1:-1
          startMotion(v)
          notify('Foot down · Steer away or reverse',720)
          return
        }
      }
      if(hit.rail&&!v.bike&&speed>.05){
        v.damage(v,v.x,hit.z)
        if(feedback<=0){stats.scrapes++;notify('Scrape · Bridge railing',700);feedback=.7}
      }
      if(speed>.1&&speed<=1.6){
        if(feedback<=0)v.spring=max(v.spring,.13)
        if(feedback<=0){notify(hit.tree?'Tree':hit.rack?'Bike rack':other?'Contact':'Obstacle · Steer around',650);feedback=.65}
      }
      if(speed>1.6){
        if(feedback<=0||hit.rail&&stats.scrapes>stats.impacts)stats.impacts++
        if(other&&!other.bus&&!other.bike&&!v.bike){
          v.damage(v,other.x,other.z)
        }
        // Excite the suspension once. Holding contact must not pump the body upward.
        if(feedback<=0)v.spring=min(.6,speed*.09)
        if(feedback<=0){notify('Bump · Steer away or reverse',750);feedback=.75}
      }
      if(speed>1.6&&!v.bike&&!hit.rail&&hit.w)v.damage(v,
        max(hit.x-hit.w/2,min(hit.x+hit.w/2,v.x)),max(hit.z-hit.d/2,min(hit.z+hit.d/2,v.z)))
      const trunk=hit.tree
      const small=trunk||hit.parts&&!hit.rail||(!hit.pier&&hit.w<.45&&hit.d<.45)
      if(small&&deflect!==hit){
        deflect=hit
        if(trunk)stats.trees++
        sideBias=Math.sign((v.x-hit.x)*sin(old)+(v.z-hit.z)*cos(old))||Math.sign(steer)||1
        v.speed*=trunk?.53:.44
      }
      // Project travel onto the free tangent. Probe the rotated chassis
      // before committing any displacement or heading change.
      const dx=v.vx*h,dz=v.vz*h
      const slide=(u,w,a)=>{
        if(!u&&!w||collision(v,v.x+u,v.z+w,a,false))return false
        v.x+=u;v.z+=w;v.angle=a;return true
      }
      let slid=false
      if(small){
        const d=sideBias*max(.045,min(.18,speed*h))
        slid=slide(sin(old)*d,cos(old)*d,old)
      }
      if(!slid)slid=slide(dx,0,old)||slide(0,dz,old)
      if(closing){
        v.speed=v.vx*cos(old)-v.vz*sin(old)
      }else if(slid){
        if(!small)v.speed*=hit.rail?.986:.94
      }else{
        v.speed=speed>2?-v.speed*.14:0
        v.turn=0
      }
      v.braking=true;v.brakeTime=.16
      v.vx=cos(old)*v.speed;v.vz=-sin(old)*v.speed
      v.slide=false
    }else{v.x=x;v.z=z}
    if(inWater(v.x,v.z))enterCanal()
    if(v.bike)player.stride+=v.speed*h*1.35
    const height=grade(v,v.x,v.z)
    v.spring+=h*((height-v.lift)*150-16*v.spring)
    v.lift+=v.spring*h
    place(v)
    if(!was&&v.slide)stats.slides++
    marks.add(v,road&&!v.airTime)
    stats.marks=marks.count;stats.wheels=v.wheels||0
    player.x=v.x;player.z=v.z;player.angle=v.angle+PI/2
  }
  function secondary(h){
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
        if(m.runaway&&speed>9&&!hit.parts&&!hit.pane&&!people.includes(hit)&&hit!==true&&crash(m,false)){
          startMotion(m);m.runaway=false;continue
        }
        if(hit===true){m.vx=m.vz=m.yawRate=0;continue}
        const dx=hit.x-x,dz=hit.z-z
        const across=(next.w+(hit.w||.56))*.5-abs(dx)<(next.d+(hit.d||.56))*.5-abs(dz)
        const normal=Math.sign(across?dx:dz)||1
        const approach=(across?m.vx:m.vz)*normal
        if(hit.vehicle&&push(m,hit.vehicle,across,normal,next)){
          if(approach>2)m.damage?.(m,hit.x,hit.z)
        }else if(hit.parts&&!hit.rail&&!hit.taken&&!hit.shelter&&!m.bike&&approach>3.1){
          // Reuse the same bounded breakaway pool for secondary impacts.
          m.speed=speed
          sweep(m,x,z,m.angle,m.angle)
          m.vx*=m.speed/speed;m.vz*=m.speed/speed;m.speed=0
        }else if(people.includes(hit)&&speed>.12&&!m.bike){
          passPerson(m,hit)
          m.vx*=.8;m.vz*=.8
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
    for(let i=falling.length-1;i>=0;i--){
      const b=falling[i];b.time+=h
      const span=b.span||.43
      tilt(b,min(1,b.time/span))
      if(b.time>=span){falling.splice(i,1);refreshShadow()}
    }
    for(let i=bumped.length-1;i>=0;i--){
      const p=bumped[i];p.bump=max(0,p.bump-h)
      const k=1-(p.bump/.62)**3
      p.x=p.bx+(p.tx-p.bx)*k;p.z=p.bz+(p.tz-p.bz)*k
      if(!p.bump)bumped.splice(i,1)
    }
    stats.peak=max(stats.peak,moving+bikesHit.length+falling.length+bumped.length+(mode==='driving'?1:0))
  }
  function update(dt,steer,throttle){
    roadUsers.update(dt,v,selected)
    // Bound a hitch to 80 ms. At most eight 1/90 s sweeps per update,
    // travelling <22 cm each even at the loose-body velocity cap.
    const h=1/90
    accumulator+=min(.08,dt)
    const n=min(8,Math.floor(accumulator/h+1e-8))
    accumulator-=n*h
    feedback-=dt;hold-=dt
    if(hold<=0){look*=Math.exp(-dt*4);pitch*=Math.exp(-dt*4)}
    if(glass.active)glass.update(dt)
    for(const stop of stops)if(stop.down&&stop.time<.47){
      stop.time+=dt
      foldStop(stop,min(1,stop.time/.47))
      if(stop.time>=.47)refreshShadow()
    }
    for(let i=0;i<n;i++){
      if(mode==='driving')step(h,clamp(steer),clamp(throttle))
      secondary(h)
    }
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
          mode='driving';place(v);player.x=v.x;player.z=v.z;player.g.visible=false
        }else{mode='foot';v=null;player.g.visible=true}
      }
      return
    }
    if(tumble){
      const dx=v.vx*dt,dz=v.vz*dt
      if(!collision(v,v.x+dx,v.z+dz,v.angle,false)&&
         !intersects({x:target.x,z:target.z,w:.66,d:.66},next)){v.x+=dx;v.z+=dz}
      v.vx*=Math.exp(-dt*6);v.vz*=Math.exp(-dt*6)
      v.roll=-fallSide*1.13*sin(PI*t)
      v.lift=-.22*sin(PI*t)
      if(t===1)startMotion(v)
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
    player.g.visible=v.bike||blend<(v.bus?.625:.86)
    if(t===1){
      mode=mode==='entering'?'driving':'foot'
      player.pace=0
      if(mode==='foot')v=null
      else place(v)
    }
  }
  return {
    kerb(m){return busDoor(m,player,clearAt,route)?.portal},
    canBorrow(m){return m.bike&&m.docked&&m!==v&&m!==selected&&!m.retired&&!m.hitTime&&!m.rider},
    rollBike(m){m.docked=false;place(m)},
    reset,enter,borrow,exit,update,choose,stats,attachFleet,addTraffic(barriers,route){return roadUsers.add(attachFleet,barriers,!route,route)},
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
    onApron:(x,z)=>!!apron?.(x,z),
    rollPast(p,roll,side){
      // Same traced landing and airborne pose as a car contact. Cancel
      // a pending strike so it cannot resolve from the landing point.
      if(p.angry)Object.assign(p,{action:'run',t:0,hit:false,pace:0})
      if(p.armed)p.armed.spark.visible=false
      displace({x:player.x,z:player.z,vx:roll.x*10,vz:roll.z*10},p,side)
    },
    idle(dt){if(mode!=='foot')return;if(glass.active||bikesHit.length||falling.length||bumped.length||stops.some(s=>s.down&&s.time<.47)||fleet.some(m=>m.airTime||m.rest||m.vx||m.vz||m.yawRate))update(dt,0,0);else roadUsers.update(dt,v,selected)},
    visibility(show){for(const m of fleet)m.mesh.visible=(show||m===v&&mode!=='foot')&&!(m.bike&&m.retired)&&
        (!m.stock||(player.x-m.x)**2+(player.z-m.z)**2<275**2);marks.mesh.visible=show&&marks.count>0},
    get occupied(){return mode==="foot"?null:v},
    get bus(){return !!v?.bus},get foot(){return foot},get planted(){return support},
    get active(){return mode!=='foot'},get driving(){return mode==='driving'},
    get speed(){return v?Math.abs(v.speed):0},get level(){return mode==='water'?v.lift:v?.stunt?v.alt:0},get phase(){return mode},get bike(){return v?.bike},get blend(){return blend},
    get yaw(){
      if(v?.tesla&&v.locked){
        // The longer landscape boom lined the charging post up with Jensen
        // after a failed door pull, so even clicks on his jacket hit the post.
        const clearPost=!v.stock&&arrival.side>0&&camera?.aspect>1
        return v.angle+(arrival.side<0?PI:0)+(v.stock?1.19:clearPost?1.22:1.04)
      }
      return v.angle-PI/2+look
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
