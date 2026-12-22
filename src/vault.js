import {intersects} from './layout.js'
const {sin,cos,hypot,PI}=Math
const obstacle=b=>!b.broken&&!b.taken&&(!b.h||b.h<=1.5)&&(b.rack||b.rail||b.pier||b.seat!=null||['bench','bollard','planter','barrier'].includes(b.kind)&&b.h<=1.35||b.kind==='rack'||b.kind==='fence'||b.kind==='railing'||
  (!b.vehicle&&!b.channel&&b.h>=.32&&b.h<=1.38&&Math.min(b.w,b.d)<1.02))

// Check the entire swept lane before committing to takeoff. In particular,
// a bridge guard must never vault into the canal or through a parked vehicle.
export function planVault(p,dx,dz,boxes,safe){
 const d=hypot(dx,dz)
 if(!d)return
 const x=dx/d,z=dz/d
 const at=k=>({x:p.x+x*k,z:p.z+z*k,w:.6,d:.6})
 if(!boxes.some(b=>obstacle(b)&&intersects(at(d+.05),b)))return
 let top=.35
 for(let k=.05;k<3.65;k+=.09){
  const pos=at(k)
  if(!safe(pos.x,pos.z))return
  let clear=true
  for(const b of boxes){
   if(b.broken||!intersects(pos,b))continue
   if(!obstacle(b)&&!(b.vehicle?.bike&&b.vehicle.docked))return
   clear=false;top=Math.max(top,Math.min(1.38,b.h??1.02))
  }
  if(clear&&k>d+.24){
   const q=at(k+.12)
   if(!safe(q.x,q.z)||boxes.some(b=>!b.broken&&intersects(q,b)))continue
   return {x:p.x,z:p.z,dx:q.x-p.x,dz:q.z-p.z,top,t:0,duration:.5+k*.095}
  }
 }
}
export function vaulting(p){
 let flight=null
 return {
  get active(){return !!flight},
  reset(){flight=null},
  begin(dx,dz,boxes,safe,planned){
    flight=planned||planVault(p,dx,dz,boxes,safe)
    if(!flight)return false
    p.angle=Math.atan2(dx,dz)
    return true
  },
  climb(target,land){
    if(!target)return false
    const base=p.level||0,rise=target.level-base
    if(rise<=.14||rise>3.001)return false
    flight={x:p.x,z:p.z,dx:target.x-p.x,dz:target.z-p.z,base,rise,land,target,t:0,duration:.32+.32*rise}
    p.angle=Math.atan2(flight.dx,flight.dz)
    return true
  },
  move(dt){
    const f=flight
    const t=f.t=Math.min(1,f.t+dt/f.duration)
    const ease=(a,b)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u)}
    let s=t-sin(2*PI*t)*.105
    if(f.target){
     const reach=Math.max(0,f.rise-1.42)
     const low=f.rise<.92
     s=low?ease(.08,.98):.09*ease(0,.31)+.91*ease(.54,.97)
     p.level=f.base+reach*ease(.08,.34)+(f.rise-reach)*ease(low?.06:.38,low?.69:.79)+.1*sin(PI*ease(.5,1))
    }
    p.x=f.x+f.dx*s;p.z=f.z+f.dz*s
    p.stride+=dt*6;p.pace=0
    if(t===1){flight=null;f.land?.(f.target)}
  },
  pose(){
    if(!flight)return
    const {top,t}=flight,arc=sin(PI*t)
    if(flight.target){
      const hanging=Math.min(1,flight.rise/1.35)*sin(PI*Math.min(1,t*1.14))
      p.trunk.rotation.x=arc*(.26+.54*t)
      p.trunk.rotation.z=.13*arc*cos(t*PI)
      for(const {arm,hip,knee,elbow,s} of p.limbs){
       arm.rotation.x=-hanging*(1.68+1.15*cos(PI*t))
       arm.rotation.z=-s*hanging*.21;elbow.rotation.x=-.97*hanging
       hip.rotation.x=-arc*(1.09+s*.72);knee.rotation.x=arc*(1.4+s*.51)
      }
      return
    }
    p.g.position.y+=arc*(top+.13)
    p.trunk.rotation.x=.58*arc;p.trunk.rotation.z=-.28*arc
    for(const limb of p.limbs){
      const swing=cos(PI*t)*limb.s
      limb.arm.rotation.x=arc*(-.91+1.15*swing)
      limb.arm.rotation.z=limb.s*arc*.67
      limb.elbow.rotation.x=-.48*arc
      limb.hip.rotation.x=-arc*(1.45+swing*.92)
      limb.knee.rotation.x=arc*(1.74+.28*swing)
    }
  }
 }
}
