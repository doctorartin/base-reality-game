// A powered rebound for the two demo Roadsters only. Driven by the same
// 90 Hz clock as the chassis. The horizontal path stays on the clear side of
// the collision. Never choose a landing through a wall or across the canal.
import {startMotion} from './chassis.js'
const {abs,cos,sin,PI,min,max,sign}=Math
const ease=t=>t*t*(3-2*t)
const duration=1.86

export function launchRoadster(m,clear,headroom,side=1){
  if(!m.tesla||m.stunt||m.lockout>0||abs(m.speed)<3.15||m.wrecked)return false
  const forward=sign(m.speed),nx=-cos(m.angle)*forward,nz=sin(m.angle)*forward
  const speed=abs(m.speed)
  let distance=0
  // Check the whole swept footprint. A narrow street calls for a shorter
  // rebound. If there is a ceiling, brake without clipping the overhead deck.
  if(!headroom(m.x,m.z)){
    startMotion(m)
    m.braking=true;m.lockout=.55
    return true
  }
  for(let d=.16;d<min(7.5,2.4+speed*.32);d+=.16){
    const x=m.x+nx*d,z=m.z+nz*d
    if(!clear(x,z)||!headroom(x,z))break
    distance=d
  }
  startMotion(m)
  m.stunt={t:0,x:m.x,z:m.z,dx:nx*distance,dz:nz*distance,side:sign(side)||1,
    height:min(4.65,3.55+speed*.066),forward,stopped:false}
  return true
}

export function flyRoadster(m,dt,clear){
  const f=m.stunt
  if(!f)return false
  const t=min(1,(f.t+=dt)/duration),arc=4*t*(1-t)
  const k=ease(min(1,t*1.08)),spin=ease(min(1,max(0,(t-.09)/.81)))
  const x=f.x+f.dx*k,z=f.z+f.dz*k
  if(!f.stopped){
    // Re-check moving people and traffic. Never teleport through a late
    // arrival or rotate the collision boxes with an upside-down cabin.
    if(clear(x,z)){m.x=x;m.z=z}
    else f.stopped=true
  }
  m.alt=f.height*arc
  m.roll=f.side*PI*2*spin
  m.pitch=f.forward*.22*sin(PI*2*t)*arc
  m.lift=.75*(1-cos(m.roll))
  if(t===1){
    startMotion(m)
    m.spring=-.65
    m.lockout=1.35
    m.stunt=null
    m.landings++
    return true
  }
  return false
}
