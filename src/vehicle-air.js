// Arcade impulse in the ground plane. Keep the existing driving controller
// authoritative; loose vehicles get the normal impulse and a bounded yaw torque.
const {abs,min,max,sign,hypot,PI}=Math
const mass=m=>m.spec?.mass??(m.bus?14:m.bike?.098:1.75)
export function transfer(a,b,nx,nz,px,pz){
  const closing=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz
  if(closing<=.002)return 0
  // Shared normal speed under sustained pressure. A bus on its brakes
  // has extra rolling resistance to being nudged by a passenger car.
  const effective=b.bus&&!a.bus&&closing<2?mass(b)*3.2:mass(b)
  const impulse=closing*(closing<1.6?1.02:1.26)/(1/mass(a)+1/effective)
  const impulseB=impulse/effective
  const arm=((px-b.x)*nz-(pz-b.z)*nx)
  b.vx+=nx*impulseB
  b.vz+=nz*impulseB
  const k=min(1,(b.bike?12:19)/hypot(b.vx,b.vz))
  b.vx*=k;b.vz*=k
  b.yawRate=max(-2.8,min(2.8,b.yawRate-arm*impulseB*6/(b.length**2+b.width**2)))
  a.vx-=nx*impulse/mass(a)
  a.vz-=nz*impulse/mass(a)
  return closing
}

const gravity=13
// A broadside or off-centre bus impact can carry a loose car through
// one rotation. A centred push stays low. Keep collision probes active
// throughout flight, even when a mesh is inverted.
export function kick(m,force,side=1,leverage=0){
  if(force<(m.bike?3:5.4)||m.airTime>0||m.rest>0)return false
  const excess=force-5.4
  const roll=!m.bike&&!m.bus&&force>7.2&&leverage>.34
  m.up=m.bus?min(4.05,3.05+excess*.25):m.bike?min(4.7,1.3+force*.23):
    roll?min(7.7,4.7+leverage*2.7):min(4.4,3.28+excess*.25)
  m.spin=sign(side||1)*(m.bus?.154:m.bike?.68:.33)
  m.nose=(m.speed<0?-1:1)*(m.bus?.061:m.bike?.36:.155)
  m.rollSpeed=roll?sign(side||1)*PI*gravity/m.up:0
  m.airTime=.00001
  m.alt=0
  return true
}
export function land(m,h){
  m.rest=max(0,m.rest-h)
  if(!m.airTime)return false
  m.airTime+=h
  m.alt+=(m.up-gravity*h*.5)*h
  m.up-=gravity*h
  if(m.alt<=0){
    m.airTime=m.alt=m.up=m.spin=m.nose=m.rollSpeed=0
    m.rest=.5
    m.spring=-.47
  }
  return true
}
export function bank(m){
  return m.alt?min(1,m.alt*2.6):0
}

// A parked frame can already overlap a hoop and the neighbouring bike.
// Choose a clear landing once, instead of reflecting every 1/90s against
// those same proxies. Gravity still runs in land(), independently per bike.
export function bikeFlight(m,nx,nz,side,speed,clear){
  const up=min(6.65,5.25+speed*.11)
  const span=2*up/gravity
  const forward=min(4.4,1.9+speed*.19)
  for(const [along,cross] of [[forward,2.1],[forward,-2.1],[forward,0],
    [0,4.4],[0,-4.4],[-2.65,3.8],[-2.65,-3.8],[-2.4,2.8],[-2.4,-2.8],[-2.4,5.25],[-2.4,-5.25],[-3.4,4.6],[-3.4,-4.6]]){
    const dx=nx*along-nz*side*cross,dz=nz*along+nx*side*cross
    if(!clear(dx,dz))continue
    return {x:m.x,z:m.z,dx,dz,span,up,angle:m.angle,side,w:m.wall.w,d:m.wall.d}
  }
  return null
}
