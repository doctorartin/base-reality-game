// Track mounted surfaces, not the editor/session mode. A private area may
// contain many independently streamed parts, all one destination to its owner.
export function areaCrossings(){
  let lastX,lastZ,settled,proposed,seconds=0,fromX,fromZ
  return function visit(x,z,dt,surface){
    const reset=!surface||!settled||Math.hypot(lastX-x,lastZ-z)>=15
    lastX=x;lastZ=z
    if(reset){
      proposed=null
      settled=surface
      return 'reset'
    }
    // A slow or failed mount is neither an empty area nor a public arrival.
    // Wait for the scene without losing the surface we just left.
    if(surface==='pending'||surface===settled){
      proposed=null
      return surface==='pending'?'reset':null
    }
    if(proposed!==surface){
      proposed=surface;seconds=0;fromX=x;fromZ=z
      return null
    }
    seconds+=dt
    if(seconds<.08&&Math.hypot(x-fromX,z-fromZ)<1.2)return null
    const origin=settled
    settled=surface
    proposed=null
    return origin==='pending'?'reset':surface
  }
}
