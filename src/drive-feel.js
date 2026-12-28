// The three passes share Sport's exact lateral calibration. Only the
// vertical travel changes. Distances are CSS pixels from touch-down.
const sport={dead:5,reach:44,curve:.28,turnIn:.62,minSpeed:8.6,rack:1.49,yaw:1.18,hold:.78,slide:.32}
export const tunes=Object.freeze({
  short:{...sport,pedalReach:46},
  sport:{...sport,pedalReach:60},
  long:{...sport,pedalReach:78}
})
export function tuneFor(key){
  return Object.hasOwn(tunes,key)?tunes[key]:tunes.sport
}
export function wheelInput(dx,tune){
  const reach=Math.min(1,Math.max(0,Math.abs(dx)-tune.dead)/(tune.reach-tune.dead))
  return reach?Math.sign(dx)*reach*(1-tune.curve+tune.curve*reach):0
}
export const brakeEdge=4,reverseEdge=10
export function pedalPosition(up,reach){
  if(up>brakeEdge){
    const u=Math.min(1,(up-brakeEdge)/(reach-brakeEdge))
    return u*(.29+.71*u)
  }
  if(up< -reverseEdge)return -Math.min(1,(-up-reverseEdge)/(reach*.65-reverseEdge))
  return 0
}
// A stationary re-grip coasts. Only a deliberate stroke arms the brake.
// Returning to a given height always asks for the same speed, independent
// of the car's speed or the path the finger took.
export function speedInput(p,m){
  m.pedalHeld=false
  if(!p)return 0
  const up=p.sy-p.y
  if(p.car!==m){p.car=m;p.armed=false}
  if(Math.abs(up)>brakeEdge)p.armed=true
  m.pedalHeld=p.armed
  return pedalPosition(up,m.tune.pedalReach)
}
