// Katarinahissen / Mosebacke. The playable floor and the mesh share this
// alignment. Streets below the bridge still belong to ordinary pedestrians.
function from(x,z,a,u,v){
  return [x+u*Math.cos(a)+v*Math.sin(a),z-u*Math.sin(a)+v*Math.cos(a)]
}

export const liftTop=35.15
export const shaft=[-204.16,1465.47,-.573]
export const landing=from(...shaft,-.87,14)
export const deck=[
  from(...shaft,0,2.88),from(...shaft,0,41.91),
  [-229.1,1506.5],[-228.8,1512.4],[-226.2,1517.4],[-227.1,1523.4],[-237.2,1619.3]
]
export const spans=deck.slice(1).map(([X,Z],i)=>{
  const [x,z]=deck[i],dx=X-x,dz=Z-z
  const length=Math.hypot(dx,dz),a=Math.atan2(dx,dz)
  return {x,z,dx,dz,length,a,r:i===0?3.84:1.923}
})
export function onWalk(x,z,pad=0){
  if(x> -194||x< -244||z<1463||z>1623)return false
  return spans.some(({x:u,z:v,dx,dz,length,r},i)=>{
    const nx=x-u,nz=z-v
    const cross=Math.abs(nx*dz-nz*dx)/length,along=(nx*dx+nz*dz)/length
    return cross<r-pad&&along>(i===0?pad:-.82)&&
      along<length+(i===spans.length-1?-pad:.69)
  })
}
// The relatively flat city mesh has no indoor stairs or lift cabins.
// Change floors only on an explicit action and land on the checked pad.
// The other end of the walk links to the lower Mosebacke street network.
const ends=[
  {x:-212.2,z:1461,y:0,yaw:-.998,pitch:-.058,label:'To the lookout ↑',name:'Slussen',radius:8.33},
  {x:landing[0],z:landing[1],y:liftTop,yaw:.04,pitch:.235,label:'To Slussen ↓',name:'Katarinahissen',radius:11.54},
  {x:-237,z:1625,y:0,yaw:.71,pitch:.024,label:'To the skywalk ↑',name:'Mosebacke',radius:5.09},
  {x:-236.57,z:1613.9,y:liftTop,yaw:-.107,pitch:.071,label:'To Mosebacke ↓',name:'Mosebacke',radius:6.04},
]
export function liftAt(x,z,y){
  if(x< -250||x> -193||z<1449||z>1640)return null
  return ends.find(p=>Math.abs(p.y-y)<.3&&(p.x-x)**2+(p.z-z)**2<p.radius*p.radius)??null
}
export function otherFloor(end){return ends[ends.indexOf(end)^1]}
