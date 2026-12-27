import {Vector3} from 'three'
const {abs,min,max,sin,cos,hypot,exp,atan2}=Math

// Segment vs padded wall in a single pass, also for very thin glass or
// pillars. Ignore low objects under the sight line and the driver's own rig.
export function boomRange(x,y,z,s,c,slope,range,boxes,vehicle){
  const u=1/(s||1e-8),w=1/(c||1e-8)
  for(const b of boxes){
    if(b.broken||b.channel||b.vehicle===vehicle||(b.floor||0)+b.h<y-.13)continue
    const dx=b.x-x,dz=b.z-z,a=b.w*.5+.2,d=b.d*.5+.2
    if(abs(dx)>range+a||abs(dz)>range+d)continue
    const left=(dx-a)*u,right=(dx+a)*u,near=(dz-d)*w,far=(dz+d)*w
    const t=max(0,min(left,right),min(near,far))
    if(t>=range||t>min(max(left,right),max(near,far))||(b.floor||0)+b.h<y+slope*t-.13)continue
    range=max(.08,t-.08)
  }
  return range
}
export function chase(){
  const probe=new Vector3()
  let arm=0,stretch=0,widen=0,over=0,last=null
  return function follow(cam,player,angle,ride,overview,boxes,mesh,nav,stock,dt){
    const car=ride.occupied, {x,z}=player
    if(!car){last=null;return 1}
    const k=ride.blend*(1-overview)
    const s=sin(angle),c=cos(angle),floor=car.boat?car.basin.y:stock?player.level:0
    const flight=max(0,ride.level)
    if(last!==car){arm=Infinity;over=stretch=widen=0;last=car}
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
    const clearance=(endY)=>{
      const slope=(endY-origin)/range
      let length=car.boat?range:boomRange(x,origin,z,s,c,slope,range,boxes,car)
      if(!water){
        probe.set(x+s*length,origin+slope*length,z+c*length)
        mesh.protect(x,origin,z,probe)
        nav?.protect(x,origin,z,probe)
        length=min(length,hypot(probe.x-x,probe.z-z))
      }
      return length
    }
    let clear=clearance(height)
    // Try looking over a sign or low wall before pulling in tight. Filter
    // the return. A tall obstruction still shortens the boom immediately.
    if(!water&&clear<range-.2){
      const high=clearance(height+1.35)
      if(high>clear+1){clear=high;over=1.35}
    }else over*=exp(-dt*5.2)
    if(clear>arm)arm+=(clear-arm)*(1-exp(-dt*5.8))
    else arm=clear
    const rise=height+over+max(0,(ride.bus?11:3.7)-arm)*.39
    cam.x+=(x+s*arm-cam.x)*k
    cam.z+=(z+c*arm-cam.z)*k
    cam.y+=(rise-cam.y)*k
    cam.pitch+=(-atan2(rise-target,arm)-cam.pitch)*k
    return 1-k*(widen*.119+stretch*.037)
  }
}
