import {ledge} from './human/traverse.js'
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
    // Descend facing the ledge. Run the same planted-hand motion backwards
    // so the feet leave the top before the body lowers past the face.
    const down=!!target.down,from=down?target:p,to=down?p:target
    const base=from.level||0,step=target.transfer&&Math.abs(to.level-base)<.22
    const rail=target.sill?target.rail:Math.max(step ? .18 : 0,target.rail||0),rise=to.level+rail-base
    const dx=to.x-from.x,dz=to.z-from.z
    if(!Number.isFinite(dx+dz+rise)||(!target.sill&&rise<=.14)||rise>3.001||hypot(dx,dz)>1.8)return false
    const span=hypot(dx,dz)
    const duration=target.sill?.56+.32*rise:Math.max(.32+.32*rise,span*(rise<.92?.27:.58))
    flight={x:from.x,z:from.z,dx,dz,base,rise,rail,down,land,target,duck:p.crouch||0,t:down?1:0,duration}
    p.angle=Math.atan2(flight.dx,flight.dz)
    return true
  },
  move(dt){
    const f=flight
    const t=f.t=f.down?Math.max(0,f.t-dt/f.duration):Math.min(1,f.t+dt/f.duration)
    const ease=(a,b)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u)}
    let s=t-sin(2*PI*t)*.105
    if(f.target?.sill){
     // Plant on the sill and stay folded until the trailing foot is
     // through. Level and body use the same height as the fit test.
     const lift=ease(.03,.28)*(1-ease(.72,.97))
     s=ease(.24,.76)
     const floor=f.base+(f.target.level-f.base)*s
     p.level=floor+(f.base+f.rise-floor)*lift
     p.crouch=ease(0,.23)*(1-ease(.77,1))
    }else if(f.target){
     const reach=Math.max(0,f.rise-1.42)
     const low=f.rise<.92&&!f.target.vehicle
     if(f.target.duck)p.crouch=(1-ease(.79,1))*(f.down?1:f.duck+(1-f.duck)*ease(0,.27))
     s=low?ease(.08,.98):.06*ease(0,.31)+.94*ease(.58,.95)
     p.level=f.base+reach*ease(.08,.34)+(f.rise-reach)*ease(low?.06:.38,low?.69:.73)+
       .1*sin(PI*ease(.5,1))-f.rail*ease(.82,1)
    }
    p.x=f.x+f.dx*s;p.z=f.z+f.dz*s
    p.stride+=dt*6;p.pace=0
    if(t===(f.down?0:1)){flight=null;f.land?.(f.target)}
  },
  pose(){
    if(!flight)return
    ledge(p,flight)
    return flight.target?.duck?flight.t:0
  }
 }
}
