// The district's navigation proxies fill entire buildings. Inside a shell
// sweep from the real shoulder against its remaining panels and slabs.
// Rebuild the boom from the look angles, never from an already clipped orbit.
const {sin,cos,min,max,exp,abs}=Math
export function shoulderRig(){
  let arm=Infinity,side=1,angle=0
  function reset(){arm=Infinity;side=1;angle=0}
  function frame(camera,dt,actor,yaw,pitch,blocked,sight=false,climb=false){
    const {x,z,level}=actor
    const base=level+(sight?1.52:climb?1.19:1.32)-(actor.crouch||0)*(sight?.51:.43)
    const wish=sight?2.54:camera.aspect>1?3.72:3.18
    const width=1/camera.projectionMatrix.elements[0]
    const rise=sin(pitch),run=cos(pitch)
    // Keep an offset even in a short car, where the normal view would
    // be completely covered by the back of the head or the backpack.
    function bias(d){
      const offset=min(sight?.65:.47,(sight?.62:.35)*d*width)
      return max(offset,min(.32,.23*d+.13)*(1-min(1,max(0,d-1.1))))
    }
    function sweep(a,s){
      const sx=sin(a),sz=cos(a)
      // Sample the curved transition from a close shoulder into a chase
      // view as well as the final position, including thin panes.
      for(let d=.075;d<wish+.075;d+=.075){
        const t=min(d,wish),w=s*bias(t)*min(1,t/.42)
        if(blocked(x+sx*t*run+sz*w,z+sz*t*run-sx*w,base+t*rise,.094))return max(0,d-.105)
      }
      return wish
    }
    let reach=sweep(yaw,side),turn=0
    if(reach<1.38){
      const alt=sweep(yaw,-side)
      if(alt>reach+.22){side=-side;reach=alt}
    }else if(side<0&&sweep(yaw,1)>=reach-.08)side=1
    // Only round the shoulder if the rear wall leaves less than a head's
    // breadth. Never rotate the player's heading or a deliberate aim.
    if(reach<.68&&!sight){
      let rank=reach
      for(const delta of [.61,-.61,1.08,-1.08,1.52,-1.52]){
        const test=sweep(yaw+delta,side),score=min(1.38,test)-.33*abs(delta)-.14*abs(angle-delta)
        if(score>rank){rank=score;turn=delta;reach=test}
        if(rank>1.12)break
      }
    }
    angle=turn
    arm=reach<=arm?reach:arm+(reach-arm)*(1-exp(-dt*8))
    const d=max(.13,arm),a=yaw+turn,sx=sin(a),sz=cos(a)
    const w=side*bias(d)
    camera.position.set(x+sx*d*run+sz*w,base+d*rise,z+sz*d*run-sx*w)
    // Frame the near shoulder just inside the edge on a narrow phone.
    // The reticle keeps the unmodified aim direction.
    const tuck=sight?0:Math.atan2(w-side*min(abs(w),.54*d*width),d*run)
    camera.rotation.set(-pitch,a+tuck,0,'YXZ')
    return true
  }
  return {frame,reset}
}
