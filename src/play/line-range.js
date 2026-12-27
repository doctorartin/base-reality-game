// Every new cast starts at the player's current feet, including a return
// trip from a high floor. Test the actual 3D span, not just the rise.
export const lineReach=18
export function inReach(start,end){
  if(!start||!end)return false
  const y=start.level??0
  if(!(Math.hypot(end.x-start.x,end.z-start.z,(end.level??0)-y)<=lineReach))return false
  const a=end.anchor
  return !a||Math.hypot(a.x-start.x,a.z-start.z,a.y-(y+1.32))<=lineReach
}
