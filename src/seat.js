import {intersects} from './layout.js'
const {abs,sin,cos,hypot,min,atan2}=Math
// Each seat stores the world yaw of its usable face. Only sustained motion
// into that face at contact commits. Tangent, rear and diagonal traffic passes.
export function seating(p){
  let stage,seat,exit,goal,t,guard,armed,blend,candidate,into
  function reset(){
    if(seat)(seat.source||seat).taken=false
    stage='free';t=guard=blend=into=0;candidate=seat=null;armed=false
  }
  reset()
  function clear(x,z,b,boxes,people){
    const playerBox={x,z,w:.6,d:.6}
    return !boxes.some(o=>{
      if(o===b||o.broken||!intersects(o,playerBox))return false
      if(!o.compact)return true
      // Adjacent individual chairs can have overlapping world-space
      // bounds on a curve. Check their actual edges in the seat frame.
      const u=x-o.x,v=z-o.z,a=sin(o.seat),c=cos(o.seat)
      return hypot(Math.max(0,abs(u*c-v*a)-.224),Math.max(0,abs(u*a+v*c)-.221))<.29
    })&&!people.some(o=>hypot(o.x-x,o.z-z)<.73)
  }
  function sit(b,boxes,people){
    if(stage!=='free'||b.broken||b.taken||b.seat==null&&b.kind!=='bollard'||!clear(b.x,b.z,b,boxes,people))return false
    seat=b.kind==='bollard'?{...b,seat:atan2(p.x-b.x,p.z-b.z),source:b}:b;b.taken=true
    const nx=sin(seat.seat),nz=cos(seat.seat)
    exit={x:p.x,z:p.z,angle:p.angle}
    const offset=seat.compact?0:Math.max(-.51,min(.51,((p.x-seat.x)*nz-(p.z-seat.z)*nx)*.72))
    goal={x:seat.x+nz*offset+nx*.055,z:seat.z-nx*offset+nz*.055}
    stage='sit';p.pace=0
    return true
  }
  function update(dt,dx,dz,boxes,people,allowed){
    const length=hypot(dx,dz)
    guard=Math.max(0,guard-dt)
    if(stage==='free'){
      if(guard||!allowed||length<.001){candidate=null;into=0;return false}
      let found=null
      for(const b of boxes){
        if(b.broken||b.seat==null||b.taken||abs(p.x-b.x)>1.35||abs(p.z-b.z)>1.35)continue
        const nx=sin(b.seat),nz=cos(b.seat)
        const side=(p.x-b.x)*nz-(p.z-b.z)*nx
        const depth=(p.x-b.x)*nx+(p.z-b.z)*nz
        const face=b.contactDepth??((b.d*abs(nz)+b.w*abs(nx))/2+.3)
        if(abs(side)>(b.compact?.254:.69) || depth<face-.055||depth>face+.13+length||
          -(nx*dx+nz*dz)<.88*length)continue
        if(!clear(b.x,b.z,b,boxes,people)||!clear(p.x,p.z,b,boxes,people))continue
        found=b
        break
      }
      if(!found){candidate=null;into=0;return false}
      if(candidate!==found){candidate=found;into=0}
      into+=dt
      if(into<.10)return false
      if(!sit(found,boxes,people))return false
    }
    if(length<.001)armed=true
    if(stage==='rest'&&length>.001&&armed){
      if(!clear(exit.x,exit.z,seat.source||seat,boxes,people)){
        // Keep a walker who entered the original standing spot from trapping us.
        const a=seat.seat
        const alt=[-.46,.46,-.82,.82,-1.2,1.2].map(d=>({
          x:exit.x+cos(a)*d+.32*sin(a),z:exit.z-sin(a)*d+.32*cos(a)
        })).find(q=>(!seat.canStand||seat.canStand(q.x,q.z))&&clear(q.x,q.z,seat.source||seat,boxes,people))
        if(!alt)return true
        Object.assign(exit,alt)
      }
      stage='stand';t=0
    }
    t=min(1,t+dt/.5)
    const ease=t*t*(3-2*t)
    blend=stage==='stand'?1-ease:ease
    p.x=exit.x+(goal.x-exit.x)*blend
    p.z=exit.z+(goal.z-exit.z)*blend
    const d=seat.seat-exit.angle
    p.angle=exit.angle+atan2(sin(d),cos(d))*blend
    if(t===1){
      if(stage==='stand'){reset();guard=.9}
      else stage='rest'
    }
    return true
  }
  function pose(){
    p.body.position.y-=(seat?.source?.23:.37)*blend
    p.trunk.rotation.x+=.21*sin(Math.PI*blend)
    for(const l of p.limbs){
      l.hip.rotation.x-=1.54*blend;l.knee.rotation.x+=1.47*blend
      l.arm.rotation.x-=.43*blend;l.elbow.rotation.x-=.54*blend
    }
  }
  return {reset,update,pose,sit,get furniture(){return seat?.districtProp},get active(){return stage!=='free'},get stage(){return stage},get weight(){return blend}}
}
