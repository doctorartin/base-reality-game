// Normal points from the approaching body into the obstacle. Solve in the
// ground plane, then use the lost normal velocity to excite suspension/roll.
const {abs,min,max,cos,sin,sign,PI,exp,hypot}=Math
// Speed into the surface, in m/s. Lower-speed contacts can still
// dent the bodywork without opening a wall or launching a recovery.
export const hardImpactSpeed=9
const clip=(x,l)=>max(-l,min(l,x))
const projection=(c,s,h,d,x,z)=>abs(c*x-s*z)*h+abs(s*x+c*z)*d
// A bus, open frame or hull can lose control and bend without spawning
// car doors, windshield debris or a sedan's roof-over-wheels tumble.
export const openFrame=m=>!!(m.bike||m.bus||m.boat||m.forklift)
export function shock(m,part,controlled){
  const {loss,torque,lateral,dir}=part
  const severity=clip((loss-.85)/max(3,min(14,m.spec.top*.7)),1)
  if(severity<=0)return
  const limit=m.bus?.64:m.boat?2.45:m.forklift?2.1:4.2
  const side=sign(torque||lateral||-m.steering||dir)
  const yaw=side*limit*severity*min(1,.32+abs(lateral)+abs(torque)/limit)
  m.unsteady=max(m.unsteady,severity*(m.bus?.51:.68))
  if(controlled)m.hitYaw=clip(torque+yaw,limit)
  else m.yawRate=clip(torque+yaw,limit)
  if(m.boat){
    m.pitch-=.088*severity*sign(m.speed||1)
    m.roll=clip(m.roll+side*severity*.28,.42)
  }else if(!m.bus){
    m.rate=-1.42*severity
    m.bank=side*severity*(m.bike?3.3:1.55)
  }
}
// Contact at the nearest edge of the overlap, including rotated doors. The
// standing player's axis-aligned slices are only a broad phase for cars.
export function boxContact(m,x,z,a,hit){
  // Rows of broad-phase slices must share one continuous side plane.
  const b=hit.vehicle&&!hit.vehicle.bus?hit.vehicle:hit.responseUnit
  const ca=cos(a),sa=sin(a),cb=b?cos(b.angle):1,sb=b?sin(b.angle):0
  const dx=(b||hit).x-x,dz=(b||hit).z-z
  const h=m.length*.5,w=m.width*.5,l=(b?b.length:hit.w)*.5,d=(b?b.width:hit.d)*.5
  let best=Infinity,nx,nz
  function axis(u,v){
    const t=dx*u+dz*v
    const penetration=projection(ca,sa,h,w,u,v)+projection(cb,sb,l,d,u,v)-abs(t)
    if(penetration<=0)return false
    if(penetration<best){best=penetration;nx=u*(sign(t)||1);nz=v*(sign(t)||1)}
    return true
  }
  if(!axis(cb,-sb)||!axis(sb,cb)||!axis(ca,-sa)||!axis(sa,ca))return null
  const q=contact(m,nx,nz,dx,dz,projection(cb,sb,l,d,-nz,nx))
  if(b&&!openFrame(m)&&!openFrame(b)){
    // Flat bumpers share the centre of their overlap. A centre-line
    // impulse on an offset rear hit used to leave the striking car straight.
    const tangent=dz*nx-dx*nz
    const parallel=abs(sin(a-b.angle))<.08
    if(parallel){
      const ra=projection(ca,sa,h,w,-nz,nx),rb=projection(cb,sb,l,d,-nz,nx)
      const mid=(max(-ra,tangent-rb)+min(ra,tangent+rb))*.5
      const shift=mid-((q.z-m.z)*nx-(q.x-m.x)*nz)
      q.x-=nz*shift;q.z+=nx*shift
    }
  }
  q.depth=best
  return q
}
export function contact(m,nx,nz,dx=0,dz=0,radius=50){
  const c=cos(m.angle),s=sin(m.angle)
  const reach=projection(c,s,m.length/2,m.width/2,nx,nz)
  const half=projection(c,s,m.length/2,m.width/2,-nz,nx)
  const centre=dz*nx-dx*nz
  // Use the exposed corner for an oblique contact, and the centre of
  // pressure where two flat faces meet.
  const forward=c*nx-s*nz,side=s*nx+c*nz
  const corner=abs(side*forward)<.09?0:
    -sign(forward)*side*m.length*.5+sign(side)*forward*m.width*.5
  const arm=clip(centre+clip(corner-centre,radius),half)
  return {nx,nz,x:m.x+nx*reach-nz*arm,z:m.z+nz*reach+nx*arm}
}
export function trafficVelocity(m){
  if(m.pilot&&m.lane&&!m.lane.parked){
    m.vx=cos(m.angle)*m.lane.velocity
    m.vz=-sin(m.angle)*m.lane.velocity
    m.lane.parked=true;m.lane.velocity=0
  }
}
// Classify in the surface frame before moving a traffic pilot, changing
// the chassis, cutting a wall or committing to a Roadster flight.
export function approach(a,b,{nx,nz}){
  const lane=b?.pilot&&b.lane&&!b.lane.parked?b.lane:null
  const vx=a.vx-(lane?cos(b.angle)*lane.velocity:b?.vx||0)
  const vz=a.vz-(lane?-sin(b.angle)*lane.velocity:b?.vz||0)
  const closing=vx*nx+vz*nz,tangent=vz*nx-vx*nz,along=abs(tangent)
  const sliding=along>1.3&&closing<max(2.6,min(16,along*.42))
  const kind=sliding&&along>=3?'scrape':sliding||closing<1.6?'brush':
    along>closing*.65?'angled':'direct'
  return {closing,tangent,kind}
}
// A fixed wall absorbs the normal component. It cannot kick the car back
// or spin it as a moving vehicle can. Use velocity, not steering lock, to
// distinguish a sliding corner from a square stop (within ~7° of normal).
export const wallGlide=({closing,tangent})=>abs(tangent)>max(.02,closing*.125)
export function wallImpact(m,q,motion=approach(m,null,q)){
  const {closing,tangent}=motion
  if(closing<=.002)return null
  const along=abs(tangent),glide=wallGlide(motion)
  // Shallow contact stays a rub even at top speed. A fixed cap on
  // closing speed turned a fast pass into repeated suspension kicks.
  const soft=closing<max(2.6,along*.37)
  const kind=glide?(soft?along>=3?'scrape':'brush':'angled'):closing<1.6?'brush':'direct'
  const total=kind==='direct'&&closing>=27
  // Redirect some of the speed lost to compression along the wall.
  // Fade this out for a gentle rub and just before a square stop.
  const blend=min(1,max(0,along/max(.01,closing)-.125)*13)
  const redirect=soft||closing<6?0:(hypot(closing,tangent)-along)*.56*blend
  const carry=glide?sign(tangent)*(along-min(.045*along,closing*(soft?.10:.035))+redirect):0
  m.vx=-q.nz*carry;m.vz=q.nx*carry
  m.turn=m.hitYaw=m.yawRate=m.slip=m.brakeSlide=m.skid=0
  m.slide=false
  // Give the tyres a moment to follow the rotating body. The normal
  // chassis side-slip cap would discard tangent speed at large angles.
  if(kind==='angled'){
    if(!m.wallEase){
      m.wallEase=.48
      m.wallNormal=closing>along*1.6?{nx:q.nx,nz:q.nz,radius:q.radius}:null
    }
  }
  if(!glide)m.wallEase=0
  m.wallSlide=m.skate=glide?(m.wallEase?m.wallNormal?m.wallEase:.20:.12):0
  if(!soft){
    m.rate=-(q.nx*cos(m.angle)-q.nz*sin(m.angle))*min(1.38,closing*.066)
    m.bank=(q.nx*sin(m.angle)+q.nz*cos(m.angle))*min(1.2,closing*.065)
  }
  return {wall:true,glide,closing,tangent,kind,total,
    first:{m,loss:closing,torque:0}}
}
// Mapped streets use rounded vehicle ends. Box contacts and creator
// buildings use the support distance of the oriented rectangle.
export function wallReach(m,{nx,nz,radius},a){
  return radius?(m.length*.5-radius)*abs(cos(a)*nx-sin(a)*nz)+radius:
    projection(cos(a),sin(a),m.length*.5,m.width*.5,nx,nz)
}
// Pivot about the outside corner. Move the centre only by the change
// in projected half-width. The caller still checks the resulting pose
// against nearby obstacles, including a second wall in a closed corner.
export function alignWall(m,q,attempt,h){
  const {nx,nz}=q
  const nose=cos(m.angle)*nx-sin(m.angle)*nz,side=sin(m.angle)*nx+cos(m.angle)*nz
  const delta=Math.atan2(nose*sign(side),abs(side))
  // Ease the nose onto the wall without changing collision clearance.
  const rate=m.wallEase?min(4.6,2.4+(.48-m.wallEase)*27):6
  const angle=m.angle+clip(delta*(1-exp(-h*(m.wallEase?12:18))),h*rate)
  return {angle,offset:wallReach(m,q,attempt)-wallReach(m,q,angle)}
}
// Coordinate the kinematic lane pilot only after an actual collision.
// Restitution applies to the relative normal speed, never to the tangent.
export function resolveImpact(a,b,q,rigid=true,motion=approach(a,b,q)){
  const {nx,nz,x,z}=q,{closing,tangent}=motion
  const cars=b&&!openFrame(a)&&!openFrame(b)
  const kind=cars&&closing>=3.2&&motion.kind==='scrape'?'angled':motion.kind
  if(closing<=.002)return null
  if(b)trafficVelocity(b)
  const grazing=kind==='brush'||kind==='scrape'
  const ma=a.spec.mass,mb=b?b.spec.mass:Infinity
  const pair=b&&!b.bus&&!a.bus
  const total=rigid&&!a.bike&&!b?.bike&&!a.boat&&!a.forklift&&!b?.forklift&&(pair?closing>=32:closing>=27)
  // Separate shells at a fraction of their closing speed, retaining
  // shared forward motion. A sideswipe still slides along the other car.
  const restitution=total?.39:grazing?0:cars?min(.55,.28+closing*.024):rigid?.205:.12
  const impulse=(1+restitution)*closing/(1/ma+1/mb)
  const brush=clip(tangent/(1/ma+1/mb),impulse*(total?.24:grazing?.012:.08))
  const jx=nx*impulse-nz*brush,jz=nz*impulse+nx*brush
  function apply(m,dir,mass){
    m.wallSlide=m.wallEase=0
    const loss=impulse/mass
    const arm=(z-m.z)*nx-(x-m.x)*nz
    const lateral=nx*sin(m.angle)+nz*cos(m.angle)
    m.vx+=dir*jx/mass;m.vz+=dir*jz/mass
    // Metal catching the road removes convoy momentum in a total loss.
    // Even a stationary target recoils away from the contact, with the
    // lighter body travelling farther. Keep the sliding component.
    if(pair&&total){
      const recoil=min(13,loss*.39)
      const delta=dir*recoil-(m.vx*nx+m.vz*nz)
      m.vx+=nx*delta;m.vz+=nz*delta
    }
    const torque=grazing?0:clip(dir*arm*loss*(cars?7.4:5.2)/(m.length**2+m.width**2),total?4.6:cars?3.4:2.55)
    return {m,loss,torque,arm,lateral:dir*lateral,dir}
  }
  const first=apply(a,-1,ma),second=b&&apply(b,1,mb)
  return {first,second,closing,tangent,kind,total}
}
// The same HP event goes through the normal 6A counter. Never heal,
// double-charge on a bounce or make a mechanical crash a fatal hit.
export function crashHealth(hp,loss,total){
  if(hp<=0)return hp
  if(total)return min(10,hp)
  return max(1,hp-min(49,Math.round(max(0,loss-7)**1.39*.66)))
}
export function destabilise(m,hit,total,closing){
  if(openFrame(m)||m.tumble||m.inverted||m.stunt||m.wrecked&&!m.totaled)return false
  const {loss,arm,lateral,torque,dir}=hit
  const trip=min(1,abs(lateral)*.69+abs(arm)*.54)
  if(!total&&(loss<12||trip<.29&&loss<22||closing<14))return false
  const up=min(10.3,(total?5.3:1.55)+loss*.115+trip*2.35)
  const side=sign(lateral||torque||dir)
  m.tumble={angle:0,omega:side*min(8.7,(total?3.9:.34)+trip*4.3+loss*.038),
    t:0,direction:sign(m.speed||1),impactYaw:m.angle}
  m.airTime=0;m.up=up;m.alt=0;m.yawRate=clip(torque+side*trip*.84,4.6)
  m.turn=m.steering=m.hitYaw=m.roll=m.pitch=m.skid=m.load=0
  m.slide=m.braking=false
  return true
}
// Integrate gravity and angular momentum. Ground contact dissipates spin,
// and the resting basin depends on the angle actually reached at landing.
// A wider wheel-base basin favours an upright landing without forcing one.
export function settle(m,h){
  const f=m.tumble
  if(!f)return false
  f.t+=h
  if(f.rest===undefined){
    m.alt+=h*(m.up-h*6.5);m.up-=h*13
    f.angle+=h*f.omega;f.omega*=exp(-h*.19)
    m.pitch=f.direction*min(.42,m.alt*.4)*sin(f.t*4.2)
    if(m.alt<=0){
      m.alt=0
      const angle=f.angle+f.omega*.055
      const flat=Math.round(angle/(2*PI))*2*PI
      f.rest=abs(angle-flat)>(m.totaled?1.87:2.90)?flat+sign(angle-flat)*PI:flat
      f.omega*=.22;m.up=0;m.spring=-.6;m.pitch=0
    }
  }else{
    f.omega+=((f.rest-f.angle)*146-19*f.omega)*h
    f.angle+=h*f.omega
    if(abs(f.angle-f.rest)<.012&&abs(f.omega)<.1){
      m.inverted=cos(f.rest)<0;m.tumble=null;m.alt=m.up=0
      m.yawRate=m.pitch=m.roll=m.turn=m.steering=0
      m.rest=.42
      m.speed=m.vx*cos(m.angle)-m.vz*sin(m.angle)
      return true
    }
  }
  return false
}
