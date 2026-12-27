// Lay out one counter and a browsing aisle next to the proven lobby.
// This planner is also used in the offline package checker. Work in the
// stair frame so rotating a street never changes eligibility.
import {fits,partitions,localSection} from '../rooms/level-plan.js'
import {SHOPS} from './catalog.js'

export const spacing=1.16
const {abs,min,max,hypot}=Math
function along(x,z,x1,z1,x2,z2){
  const u=x2-x1,v=z2-z1,t=min(1,max(0,((x-x1)*u+(z-z1)*v)/(u*u+v*v||1)))
  return hypot(x1+t*u-x,z1+t*v-z)
}
// A registered door can serve a whole station concourse. A storefront
// needs a short, clear approach, including both sides of the threshold.
export function shopAccess(b,p,d){
  const path=p?.approach(d)
  if(!path?.length)return false
  let walk=0
  for(let i=1;i<path.length;i++){
    const a=path[i-1],z=path[i]
    walk+=hypot(z.x-a.x,z.z-a.z)
    // The hall solver can turn back along a wall after entering. Keep
    // storefront aisles out of the open door's swing on the way back.
    if(i>1 && along(d.x,d.z,a.x,a.z,z.x,z.z)<1.07)return false
  }
  if(walk>18)return false
  if(b.clear)for(let i=-6;i<=15;i++)
    if(!b.clear(d.x+d.nx*i*.15,d.z+d.nz*i*.15,b.base,.335))return false
  return true
}
export function fitCounter(b,p,kind){
  if(!p||b.recess||!b.doors.length||b.authored?.length||b.floors<1||p.h<2.6)return null
  const body=b.section?.(0)||b,doors=b.doors.map(d=>p.local(d.x,d.z))
  const walls=partitions(p,localSection(body,p)),paths=[...p.paths.values()]
  const span=spacing*SHOPS[kind].stock.length,half=span/2
  function free(u,v,pad,solid=false){
    if(p.last&&u>-p.w-pad&&u<p.right+pad&&v>-p.depth-pad&&v<pad)return false
    for(const q of walls)if(abs(q.u-u)<q.a+pad&&abs(q.v-v)<q.b+pad)return false
    if(solid){
      if(u>-p.w-.54&&u<p.right+.54&&v>=0&&v<2.06)return false
      if(doors.some(([x,z])=>hypot(u-x,v-z)<2.06))return false
      for(const path of paths)for(let k=1;k<path.length;k++)
        if(along(u,v,...path[k-1],...path[k])<.81)return false
    }
    const {x,z}=p.world(u,v)
    return fits(body,x,z,pad)&&(!b.clear||b.clear(x,z,b.base,pad))
  }
  // [shelf centre, forward in stair-frame, protected lobby endpoint].
  const rows=[]
  for(const gap of [4.08,4.52,5.25,6.65]){
    rows.push([-p.w-gap,1.02,1,0,0,1.02],[p.right+gap,1.02,-1,0,0,1.02],
      [0,gap+1.02,0,-1,0,1.02])
  }
  for(const shift of [0,-half+.64,half-.64])for(const [x,z,nx,nz,x0,z0] of rows){
    const u=x+nz*shift,v=z-nx*shift
    if(!free(u,v,.46,true))continue
    if(!free(u+nz*half,v-nx*half,.22,true)||!free(u-nz*half,v+nx*half,.22,true))continue
    // Trace an entire 1.1 m aisle and every display. The counter, its
    // backboard and vendor have one physical envelope, including corners.
    const n=Math.ceil(span/.32)
    let ok=true
    for(let i=0;i<=n&&ok;i++){
      const d=span*(i/n-.5),a=u+nz*d,c=v-nx*d
      for(const j of [1.32,-1.27,-.96,-.65,-.34,-.03,.28,.4])
        if(!free(a+nx*j,c+nz*j,j>1?.59:.265,j<1)){ok=false;break}
    }
    if(!ok)continue
    const to=hypot(x0-x,z0-z)-1.32
    for(let d=0;d<=to;d+=.22)if(!free(x0-nx*d,z0-nz*d,.46)){ok=false;break}
    if(!ok)continue
    const a=p.world(u,v),face=p.world(u+nx,v+nz)
    const fx=face.x-a.x,fz=face.z-a.z
    const at=(d=0,e=0)=>({x:a.x+fz*d+fx*e,z:a.z-fx*d+fz*e,level:b.base})
    return {kind,span,angle:Math.atan2(fx,fz),at,anchor:at(),front:at(0,1.32),fx,fz,
      via:p.world(x+nx*1.32,z+nz*1.32),
      items:SHOPS[kind].stock.map((id,i)=>({id,...at((i+.5)*spacing-half,.13),offset:(i+.5)*spacing-half})),
      solid(x,z,r=.29){
        const dx=x-a.x,dz=z-a.z,v=dx*fx+dz*fz
        return abs(dx*fz-dz*fx)<half+r&&v> -1.32-r&&v<.4+r
      }}
  }
  return null
}
