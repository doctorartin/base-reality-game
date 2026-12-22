// Read the actual nearby roof triangles once on entry. Test support in
// the same drawing frame as building collision, including courtyards.
// A roof cannot be inferred by extruding a lot boundary up to its ridge.
import {inside} from '../stockholm/streets.js'
import {topRing} from './torso.js'
import {xz as cityWorld,es as cityLocal} from './places.js'
const {abs,min,max,hypot,floor,atan2}=Math
export function landing(door,city){
  const xz=city.world||cityWorld,es=city.here||cityLocal
  const q=door.district
  if(!q||q.covered)return null
  const cells=new Map(),index=(x,z)=>floor(x/5)+4096*floor(z/5)
  const [u,v]=es(door.x,door.z)
  const solid=(x,z)=>inside(q.ring,x,z)&&!q.poly.slice(1).some(h=>inside(h,x,z))
  const torso=!city.world&&q.name==='Turning Torso'
  if(torso){
    // Look inland over the playable streets, away from the limit of
    // the maritime background. Keep the hatch on the top disc.
    const [cx,cz]=xz(-1424,-489),yaw=atan2(cx+15,cz-25),level=190.422
    const x=cx-Math.sin(yaw)*3.05,z=cz-Math.cos(yaw)*3.05
    const supports=(x,z)=>{
      const [a,b]=es(x,z)
      return inside(topRing,a+.33,b)&&inside(topRing,a-.33,b)&&inside(topRing,a,b+.33)&&inside(topRing,a,b-.33)
    }
    const tread=(x,z)=>{
      if(!supports(x,z))return null
      const r=hypot(x-cx,z-cz)
      return 190.052+.37*max(0,min(1,(7.15-r)/.33))
    }
    return {x,z,level,yaw,pitch:.49,platform:true,district:true,supports,tread}
  }
  city.group.traverseVisible(o=>{
    if(!o.isMesh||o.material!==city.mats.ink)return
    const g=o.geometry,ps=g.attributes.position.array,ii=g.index?.array
    if(!ii)return
    const {center,radius}=g.boundingSphere
    if(hypot(center.x-q.x,center.z-q.z)>radius+hypot(q.r-q.l,q.d-q.t))return
    for(let i=0;i<ii.length;i+=3){
      const a=ii[i]*3,b=ii[i+1]*3,c=ii[i+2]*3
      const x=ps[a],y=ps[a+1],z=ps[a+2]
      if(y<1.78||x<q.l-4||x>q.r+4||z<q.t-4||z>q.d+4)continue
      const dx=ps[b]-x,dz=ps[b+2]-z,ex=ps[c]-x,ez=ps[c+2]-z
      const den=dx*ez-ex*dz
      if(abs(den)<.0025)continue
      const dy=ps[b+1]-y,ey=ps[c+1]-y
      const triangle={x,y,z,dx,dz,dy,ex,ez,ey,den}
      for(let j=floor((x+min(0,dx,ex))/5);j<=floor((x+max(0,dx,ex))/5);j++)
        for(let k=floor((z+min(0,dz,ez))/5);k<=floor((z+max(0,dz,ez))/5);k++){
          const key=j+k*4096
          if(!cells.has(key))cells.set(key,[])
          cells.get(key).push(triangle)
        }
    }
  })
  function top(x,z){
    if(!solid(x,z))return null
    let h=0
    for(const t of cells.get(index(x,z))||[]){
      const dx=x-t.x,dz=z-t.z
      const r=(dx*t.ez-dz*t.ex)/t.den,s=(t.dx*dz-t.dz*dx)/t.den
      if(r>=-.00001&&s>=-.00001&&r+s<=1.00001)h=max(h,t.y+r*t.dy+s*t.ey)
    }
    return h>1.82?h+.058:null
  }
  function tread(x,z,current,step=.35){
    const [e,s]=es(x,z),h=top(e,s)
    if(h===null||abs(current-h)>step)return null
    for(const [a,b] of [[.205,0],[-.205,0],[0,.205],[0,-.205]]){
      const t=top(e+a,s+b)
      if(t===null||abs(t-h)>.49)return null
    }
    return h
  }
  let best,cost=Infinity
  function trial(e,s){
    const level=top(e,s)
    if(!level||level<min(4,q.h*.39))return
    const [x,z]=xz(e,s)
    if(tread(x,z,level)===null)return
    const yaw=atan2(-door.nx,-door.nz)
    let span=0
    for(const a of [-.77,0,.77])for(const b of [-.77,0,.77]){
      const h=top(e+a,s+b)
      if(!h)return
      span=max(span,abs(level-h))
    }
    const rank=span*5+hypot(e-u,s-v)*.067-level*.15
    if(rank>=cost)return
    best={x,z,level,yaw,platform:true,district:true,tread,supports:(x,z)=>tread(x,z,level,1.3)!==null}
    cost=rank
  }
  for(const d of [4.5,6.5,2.4,8.5,11,15,20,28])for(const side of [0,-2.5,2.5])
    trial(...es(door.x-door.nx*d+door.nz*side,door.z-door.nz*d-door.nx*side))
  trial(q.x,q.z)
  if(!best){
    const gap=max(1.05,max(q.r-q.l,q.d-q.t)/32)
    for(let a=q.l+.85;a<q.r;a+=gap)for(let b=q.t+.85;b<q.d;b+=gap)trial(a,b)
  }
  return best||null
}
