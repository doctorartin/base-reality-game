// Fixed private practice route. The camera and steering use the normal car controller.
// Geometry is for on-device guidance only. The report never contains coordinates.
import route from './region-route.json' with {type:'json'}
import {xz} from './places.js'
const path=[...route.approaches[1].slice(1).reverse(),...route.route.slice().reverse(),...route.approaches[0].slice(1)].map(p=>xz(...p))
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const legs=[]
let length=0
for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],d=dist(a,b)
  legs.push({a,b,d,start:length,x:(b[0]-a[0])/d,z:(b[1]-a[1])/d})
  length+=d
}
const corners=legs.flatMap((leg,i)=>{
  if(!i)return []
  const prev=legs[i-1],s=prev.x*leg.z-prev.z*leg.x
  return Math.abs(s)>.52?[{at:leg.start,right:s>0}]:[]
})
const gates=[path[route.approaches[1].length-1],path[path.length-route.approaches[0].length]]
const [x,z]=path[0]
const angle=Math.atan2(-legs[0].z,legs[0].x)
export const driveCarId=route.region+'-'+(route.route.length-1)
export const driveOrigin={x,z,angle,yaw:angle-Math.PI/2,pitch:.11}
export function approachHint(x,z,reverse=false){
  let at=0,nearest=Infinity
  for(const p of legs){
    const u=x-p.a[0],v=z-p.a[1],s=Math.max(0,Math.min(p.d,u*p.x+v*p.z))
    const offset=(u-s*p.x)**2+(v-s*p.z)**2
    if(offset<nearest){nearest=offset;at=p.start+s}
  }
  if(nearest>13**2)return 'Free drive'
  const turns=reverse?corners.slice().reverse():corners
  for(const t of turns){
    const d=(t.at-at)*(reverse?-1:1)
    if(d< -3)continue
    return (t.right!==reverse?'Right':'Left')+(d<9?' now':' in '+Math.round(d/5)*5+' m')
  }
  return reverse?'Ahead to Friisgatan':'Ahead to Möllevångsgatan'
}
export function atGate(x,z){
  for(let i=0;i<2;i++){
    const p=gates[i]
    if((p[0]-x)**2+(p[1]-z)**2<=18*18)return i
  }
  return -1
}
export function crossingName(x,z,street){
  const i=atGate(x,z)
  return i===0?'Friisgatan':i===1?'Möllevångsgatan':street||'Malmö'
}
