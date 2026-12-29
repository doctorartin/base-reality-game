// The Roadster lifts clear before translating. Plan without modifying the
// chassis so a trapped car still reaches the ordinary impact solver at speed.
import {startMotion} from './chassis.js'
import {hardImpactSpeed as minImpact} from './impact.js'
const {abs,cos,sin,PI,min,max,sign,hypot}=Math
const ease=t=>t*t*(3-2*t)
const duration=1.86
const stride=.25
// Use the closing component, never the speedometer reading. Crossing a
// wall obliquely needs more energy than striking it square-on.
export const seriousImpact=({kind,closing})=>
  kind==='direct'&&closing>=minImpact||kind==='angled'&&closing>=12

export function launchRoadster(m,land,air,side=1,impact=abs(m.speed)){
  if(!m.tesla||m.stunt||m.wrecked||m.totaled||m.inverted||m.tumble||impact<minImpact)return false
  // Check overhead at the launch point. The street solver has already
  // placed the wheels at the last clear pose, just short of the contact.
  const height=min(4.85,4.08+impact*.035),top=height+2.18
  if(!air(m.x,m.z,1.56,top))return false
  for(const direction of [1,-1]){
    const nx=direction*cos(m.angle),nz=-direction*sin(m.angle)
    const limit=direction>0?min(15,10+impact*.18):min(9,5+impact*.16)
    // The swept, elevated envelope can cross a vehicle or short barrier.
    // Test the longest safe descent first, then shorter ones on this side.
    let d=stride
    for(;d<=limit;d+=stride)
      if(!air(m.x+nx*d,m.z+nz*d,height-.88,top))break
    for(d-=stride;d>=2;d-=stride){
      const x=m.x+nx*d,z=m.z+nz*d
      if(!land(x,z)||!air(x,z,1.56,top))continue
      startMotion(m)
      m.stunt={t:0,x:m.x,z:m.z,dx:nx*d,dz:nz*d,side:sign(side)||1,height,direction}
      return true
    }
  }
  return false
}

export function flyRoadster(m,dt,land,air){
  const f=m.stunt
  if(!f)return false
  f.t+=dt
  const t=min(1,f.t/duration),arc=1-(2*t-1)**4
  const k=ease(min(1,max(0,(t-.24)/.52)))
  const spin=ease(min(1,max(0,(t-.18)/.64)))
  const x=f.x+f.dx*k,z=f.z+f.dz*k
  // A vehicle can move into the landing zone after launch. Stay above
  // traffic and retrace the verified corridor to the nearest free patch.
  // Never freeze over the obstruction and descend through it.
  if(t>=.76&&!land(m.x,m.z)){
    const length=hypot(f.dx,f.dz)
    if(!f.fallback){
      for(let d=stride;d<length+stride;d+=stride){
        const back=min(1,d/length)
        const u=f.x+f.dx*(1-back),v=f.z+f.dz*(1-back)
        if(land(u,v)&&air(u,v,1.56,f.height+2.18)){
          f.fallback={x:u,z:v}
          break
        }
      }
    }
    f.t=.76*duration
    if(!f.fallback)return false
  }
  if(f.fallback){
    const dx=f.fallback.x-m.x,dz=f.fallback.z-m.z
    const step=min(1,dt*10/(hypot(dx,dz)||1))
    m.x+=dx*step;m.z+=dz*step
    if(step<1){f.t=.76*duration;return false}
    f.dx=m.x-f.x;f.dz=m.z-f.z;f.fallback=null
    return false
  }
  m.x=x;m.z=z
  m.alt=f.height*arc
  m.roll=f.side*PI*2*spin
  m.pitch=-f.direction*.15*sin(PI*2*t)*arc
  m.lift=.75*(1-cos(m.roll))
  if(t===1){
    startMotion(m)
    m.spring=-.65
    m.stunt=null
    m.landings++
    return true
  }
  return false
}
