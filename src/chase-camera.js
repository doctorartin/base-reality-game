import {Vector3} from 'three'
import {S} from './stockholm/places.js'
const {abs,min,max,sin,cos,hypot,exp,atan2}=Math

// Segment vs padded wall in a single pass, also for very thin glass or
// pillars. Ignore low objects under the sight line and the driver's own rig.
export function boomRange(x,y,z,s,c,slope,range,boxes,vehicle){
  const u=1/(s||1e-8),w=1/(c||1e-8)
  for(const b of boxes){
    if(b.broken||b.channel||vehicle&&b.vehicle===vehicle)continue
    const dx=b.x-x,dz=b.z-z,a=b.w*.5+.2,d=b.d*.5+.2
    if(abs(dx)>range+a||abs(dz)>range+d)continue
    const left=(dx-a)*u,right=(dx+a)*u,near=(dz-d)*w,far=(dz+d)*w
    let t=max(0,min(left,right),min(near,far))
    const end=min(range,max(left,right),max(near,far))
    if(t>=range||t>end)continue
    // A rising boom can enter a suspended obstruction from below, and a
    // lowered one can hit a low barrier after clearing its front edge.
    const bottom=(b.floor??0)-.13,top=(b.floor??0)+(b.h??Infinity)+.13
    if(slope>0)t=max(t,(bottom-y)/slope)
    if(slope<0)t=max(t,(top-y)/slope)
    if(t>end||y+slope*t<bottom-1e-6||y+slope*t>top+1e-6)continue
    range=max(.001,t-.08)
  }
  return range
}
// A wall cancels inward velocity immediately. Don't snap the view to the
// resulting slip angle. Sweep the boom using the filtered yaw as usual.
export function wallView(from,to,dt){
  const gap=atan2(sin(to-from),cos(to-from))
  return from+max(-3.9*dt,min(3.9*dt,gap*(1-exp(-dt*12))))
}
export function chase(){
  const probe=new Vector3()
  let arm=0,stretch=0,widen=0,over=0,side=0,last=null
  return function follow(cam,player,angle,ride,overview,boxes,mesh,nav,stock,dt){
    const car=ride.occupied, {x,z}=player
    if(!car){last=null;return 1}
    const k=ride.blend*(1-overview)
    const s=sin(angle),c=cos(angle),floor=car.boat?car.basin.y:stock?player.level:0
    const flight=max(0,ride.level)
    if(last!==car){arm=Infinity;over=stretch=widen=side=0;last=car}
    const speed=min(1,ride.speed/42)
    stretch+=(speed-stretch)*(1-exp(-dt*3.4))
    widen+=(ride.impact-widen)*(1-exp(-dt*10))
    const tall=car.kind==='truck'||car.kind==='van'||car.forklift
    const target=floor+(ride.bus?2.36:tall?1.57:1.04)+ride.level*.91
    const water=car.boat||ride.phase==='water'
    const range=(ride.bus?15.6:ride.bike?4.4:6.34+stretch*2.15+flight*.51)+widen*1.72
    // Keep the lens over the canal even when the car has sunk.
    const height=floor+(ride.bus?9.2:(tall?5.12:3.47)+stretch*.56+flight*.81)+.62*widen-
      (water?0:ride.pitch*min(8,range))
    const origin=floor+(ride.bus?2.36:1.41)+flight*.91
    // A clear centre ray can still leave the lens buried in an awning
    // running parallel to the street. Measure clearance on BOTH shoulders
    // and slide the boom a little towards the road, still looking at the car.
    const building=stock?mesh:nav
    let shift=0
    if(!water&&building?.solid&&flight<1.5){
      const offset=stock?S:0
      const close=sign=>{
        for(const portion of [1,.72,.44]){
          const u=x-offset+s*range*portion+c*1.3*sign
          const v=z-offset+c*range*portion-s*1.3*sign
          if(building.solid(u,v,height+.22,origin+.4,.67))return true
        }
        return false
      }
      shift=(Number(close(-1))-Number(close(1)))*1.29
    }
    side+=(shift-side)*(1-exp(-dt*(shift?14:4.7)))
    const swivel=atan2(side,range),sn=sin(angle+swivel),cs=cos(angle+swivel)
    const clearance=(endY,span=range)=>{
      const slope=(endY-origin)/max(.001,span)
      let length=car.boat?span:boomRange(x,origin,z,sn,cs,slope,span,boxes,car)
      if(!water){
        probe.set(x+sn*length,origin+slope*length,z+cs*length)
        mesh.protect(x,origin,z,probe,stock?.83:undefined)
        nav?.protect(x,origin,z,probe,null,.83)
        length=min(length,hypot(probe.x-x,probe.z-z))
      }
      return length
    }
    let clear=clearance(height),checkedHeight=height
    // Try looking over a sign or low wall before pulling in tight. Filter
    // the return. A tall obstruction still shortens the boom immediately.
    over*=exp(-dt*6.8)
    if(!water&&clear<range-.2){
      const high=clearance(height+1.35)
      if(high>clear+1){clear=high;over=1.35;checkedHeight+=over}
    }
    if(clear>arm+.002)arm+=(clear-arm)*(1-exp(-dt*8))
    else arm=clear
    let rise=height+over+max(0,(ride.bus?11:3.7)-arm)*.39
    if(!water&&(arm<range-.001||over>.001)){
      // When pushed over the rear axle, keep the roof smaller than a
      // portrait viewport even with the look stick pitching down the lens.
      if(!ride.bike){
        const rear=max(0,arm-(car.length||4.5)*.5)
        const roof=floor+flight+(car.height||car.wall?.h||1.7)
        rise=max(rise,roof+1.48*(car.width||1.93)-.58*rear*rear)
      }
      // Sweep the actual lifted angle, including boxes. If a ceiling
      // blocks the lift, preserve the clear segment under it instead of
      // driving the camera down into the vehicle's roof.
      if(clearance(rise,arm)<arm-.001)rise=origin+(checkedHeight-origin)*arm/range
    }
    cam.driveYaw=swivel*k
    cam.x+=(x+sn*arm-cam.x)*k
    cam.z+=(z+cs*arm-cam.z)*k
    cam.y+=(rise-cam.y)*k
    cam.pitch+=(-atan2(rise-target,arm)-cam.pitch)*k
    return 1-k*(widen*.119+stretch*.037)
  }
}

// A street obstruction moves the lens only. Keep the steering heading and
// aim ray owned by the controls, including when leaving a paired action.
export function streetRig(){
  let turn=0,arm=Infinity,side=1,shift=0,focusX=0,focusZ=0
  let subject=null,offset=0,angle=0,goal=0,refresh=0
  const probe=new Vector3()
  function reset(){
    offset=angle=turn=shift=focusX=focusZ=goal=refresh=0;arm=Infinity;side=1;subject=null
  }
  function pairedYaw(actor,partner,yaw,dt,manual){
    if(subject!==partner){
      subject=partner
      const gap=actor.angle-Math.PI-yaw
      const delta=atan2(sin(gap),cos(gap))
      offset=partner?max(-.78,min(.78,delta+(delta>0?-1.06:1.06))):0
    }
    if(manual)offset=0
    angle+=(offset-angle)*(1-exp(-dt*7))
    if(!offset&&abs(angle)<.001)angle=0
    return angle
  }
  function frame(camera,actor,partner,dt,sweep,manual){
    const {x,z,level}=actor,pos=camera.position
    const yaw=camera.rotation.y,origin=level+1.41
    const length=p=>hypot(p.x-x,p.z-z)
    const direct=length(pos)
    // Keep the last clear side when both sides of a post are viable.
    // The usual open-street frame needs no extra collision checks.
    refresh-=dt
    if(direct>=2.2||manual){goal=refresh=0}
    else if(refresh<=0){
      refresh=.14;goal=0
      let best=direct
      for(const step of [.31,.64,1.08,1.57]){
        for(const sign of [side,-side]){
          sweep(yaw+sign*step,probe)
          const rank=min(2.85,length(probe))-.46*step-(sign===side?0:.28)
          if(rank>best+.12){best=rank;goal=sign*step}
        }
        if(best>2.12)break
      }
      if(goal)side=Math.sign(goal)
    }
    const change=goal-turn
    turn+=max(-4.6*dt,min(4.6*dt,change*(1-exp(-dt*(goal?16:7)))))
    if(abs(turn)<.002&&!goal)turn=0
    // Sweep each intermediate angle too. Only lengthen along a known
    // clear segment, never interpolate through a corner between two rays.
    if(turn){
      sweep(yaw+turn,pos)
      camera.rotation.y=yaw+turn
    }
    const reach=length(pos)
    arm=reach<=arm?reach:arm+(reach-arm)*(1-exp(-dt*10))
    if(arm<reach-.002){
      const k=arm/reach
      pos.set(x+(pos.x-x)*k,origin+(pos.y-origin)*k,z+(pos.z-z)*k)
    }
    // Ease toward the midpoint instead of cutting to a fixed side shot.
    const blend=1-exp(-dt*9)
    const pair=partner&&!manual
    focusX+=((pair?(partner.x-x)*.5:0)-focusX)*blend
    focusZ+=((pair?(partner.z-z)*.5:0)-focusZ)*blend
    shift+=((pair?1:0)-shift)*blend
    // A clipped lens may lie between both people. Don't swivel the
    // camera back through the avatar while the shoulder is recovering.
    const weight=shift*max(0,min(1,(arm-.65)/1.1))
    if(weight>.002){
      const target=camera.quaternion.clone()
      camera.lookAt(x+focusX,level+1.06,z+focusZ)
      camera.quaternion.slerp(target,1-weight)
    }
    return arm
  }
  return {frame,pairedYaw,reset}
}
