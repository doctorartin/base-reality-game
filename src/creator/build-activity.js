// Reports are temporary signals. Never feed one of these into the catalogue
// of playable places, a reservation, a land query or the streaming index.
export const recentWindow=10*60*1000
export const inProgress=r=>!!r&&!r.shared&&r.reporting!==false&&['started','checking'].includes(r.returnStage)
export const recentBuild=(r,now)=>inProgress(r)&&!r.stale&&r.returnEnd>now&&
  Number.isSafeInteger(r.returnTime)&&r.returnTime<=now+30000&&now-r.returnTime<recentWindow

// One anonymous point per roughly 110 m cell. The server picks the cell
// from the verified map anchor. No player position or private ring goes out.
const columns=y=>Math.max(1,Math.round(360000*Math.cos(((y+.5)/1000-90)*Math.PI/180)))
export function activityCell(ll){
  if(!Array.isArray(ll)||ll.length!==2||!ll.every(Number.isFinite)||
    Math.abs(ll[0])>180||Math.abs(ll[1])>90)return null
  const y=Math.min(179999,Math.floor((90+ll[1])*1000)),n=columns(y)
  return [Math.floor((ll[0]+180)*n/360)%n,y]
}
export function cellPoint(cell){
  if(!Array.isArray(cell)||cell.length!==2||!cell.every(Number.isSafeInteger))return null
  const [x,y]=cell
  if(y<0||y>179999||x<0||x>=columns(y))return null
  return [(x+.5)*360/columns(y)-180,(y+.5)/1000-90]
}
