// A map choice is a destination, never permission to teleport to a different
// street. Each probe is made against the live, fully mounted walking layer.
// No search or scene scans run in the frame loop.
const {hypot,ceil,cos,sin,PI}=Math
const span=([x,z],[a,b])=>hypot(a-x,b-z)
const along=([x,z],[a,b],t)=>[x+(a-x)*t,z+(b-z)*t]
function corridor(a,b,pass){
  const n=ceil(span(a,b)/.32)
  for(let i=1;i<=n;i++)if(!pass(...along(a,b,i/n)))return false
  return true
}
export function nearRoute(roads,[e,s]){
  const line=roads.road(e,s)
  if(!line)return false
  const {a,b,L,w}=line,dx=b[0]-a[0],dz=b[1]-a[1]
  const t=Math.max(0,Math.min(1,((e-a[0])*dx+(s-a[1])*dz)/(L*L)))
  return hypot(e-a[0]-t*dx,s-a[1]-t*dz)<w/2+3.5
}
function exit(q,clear,onRoute){
  // Prove a continuous walk out of the landing. A single clear pixel
  // inside a ring of objects or a detached part of a pier isn't enough.
  for(let i=0;i<16;i++){
    const a=PI*i/8,r=5.5,p=[q[0]+r*cos(a),q[1]+r*sin(a)]
    if(!corridor(q,p,clear))continue
    if(!onRoute||onRoute(...q)||onRoute(...p))return true
    // Open squares can start well away from a roadway. Prove a continuous
    // connection out to a mapped path while leaving the pin exactly put.
    let last=p
    for(let d=9;d<=41;d+=4){
      const next=[q[0]+d*cos(a),q[1]+d*sin(a)]
      if(!corridor(last,next,clear))break
      if(onRoute(...next))return true
      last=next
    }
  }
  return false
}
// Work outward through only the object actually hit at the requested
// point. Stop each ray at the first other boundary. Never cross a bank,
// jump a railing or search the opposite shore for a "nearby" street.
function outsideHit(goal,terrain,obstacle){
  const found=[],hit=obstacle?.(...goal)
  if(!hit||!['house','fixture','mass','fountain'].includes(hit.type))return found
  for(let j=0;j<20;j++){
    const dx=.3*cos(j*PI/10),dz=.3*sin(j*PI/10)
    for(let i=1;i<=40;i++){
      const p=[goal[0]+i*dx,goal[1]+i*dz]
      if(terrain(...p)){found.push(p);break}
      if(obstacle(...p)!==hit)break
    }
  }
  return found.sort((a,b)=>span(a,goal)-span(b,goal)).slice(0,8)
}
export function mapLanding({goal,spots,accepted},terrain,clear,onRoute,obstacle){
  const valid=(x,z)=>terrain(x,z)&&clear(x,z)
  // Door candidates are already points on the outside of the selected
  // facade. Do not tunnel through an obstacle to reach the next court.
  const anchors=spots.filter(p=>span(goal,p)<=32&&terrain(...p)).slice(0,8)
  if(!anchors.length&&spots.length===1&&span(spots[0],goal)<.25)
    anchors.push(...outsideHit(goal,terrain,obstacle))
  // Static route proof is independent of transient cars and people. Cache
  // it per approach only for this check, then verify the live walking exit.
  const paths=new Map()
  function connected(a){
    if(!onRoute)return true
    if(!paths.has(a))paths.set(a,exit(a,terrain,onRoute))
    return paths.get(a)
  }
  const reachable=q=>span(q,goal)<=32&&anchors.some(a=>span(q,a)<=12&&connected(a)&&corridor(a,q,terrain))
  const confirm=q=>valid(...q)&&reachable(q)&&exit(q,valid)
  if(accepted&&confirm(accepted))return {point:accepted}
  if(!accepted&&anchors.length&&span(anchors[0],goal)<.25&&confirm(anchors[0]))
    return {point:anchors[0]}
  const near=point=>({point,confirm:true,distance:Math.round(span(point,goal))})
  // Ground can become obstructed by a car or person while the map is
  // open. Never silently substitute a second point after confirmation.
  for(const a of anchors)if(confirm(a))return near(a)
  for(const r of [.95,1.65,2.4,3.4,4.8,6.6,9,12]){
    for(const a of anchors.slice(0,3))for(let j=0;j<20;j++){
      const q=[a[0]+r*cos(j*PI/10),a[1]+r*sin(j*PI/10)]
      if(span(q,goal)<=32&&confirm(q))return near(q)
    }
  }
  return {reason:'blocked'}
}
