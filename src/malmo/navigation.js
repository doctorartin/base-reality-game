import {mill,course} from './kvarnplan.js'
import {descent} from './stair-profile.js'
import {bounds,quad,loops} from '../stockholm/geometry.js'
import {inside,along} from '../stockholm/streets.js'
import {edge,es,xz} from './places.js'

const {min,max,floor,abs,hypot}=Math
const cell=v=>floor(v/23)
const key=(x,z)=>x+z*1024

// Large connected rings (particularly the moat and canals) mustn't turn
// every step into a walk of the entire shoreline. Cache edges per scan band.
function collider(ring){
  if(ring.length<42)return (x,z,r)=>{
    if(inside(ring,x,z))return true
    if(r>0)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const a=ring[j],b=ring[i]
      if((a[1]-z)*(b[1]-z)>r*r||(a[0]-x)*(b[0]-x)>r*r)continue
      if(along(x,z,a,b)<r*r)return true
    }
    return false
  }
  const spans=new Map()
  loops(ring,(a,b)=>{
    for(let i=cell(min(a[1],b[1])-4);i<=cell(max(a[1],b[1])+4);i++){
      if(!spans.has(i))spans.set(i,[])
      spans.get(i).push([a,b])
    }
  })
  return (x,z,r)=>{
    let hit=false
    for(const [a,b] of spans.get(cell(z))||[]){
      if((a[1]>z)!==(b[1]>z)&&x<a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1]))hit=!hit
      if(r>0&&(a[0]-x)*(b[0]-x)<r*r&&along(x,z,a,b)<r*r)return true
    }
    return hit
  }
}

export function navigation(data){
  const cells=new Map(),objects=[]
  function insert(poly,low,high,type='mass',house=null){
    const [l,t,r,b]=bounds(poly[0])
    const item={l,t,r,b,poly,low,high,type,house,hit:collider(poly[0])}
    objects.push(item)
    for(let x=cell(l-4);x<=cell(r+4);x++)for(let y=cell(t-4);y<=cell(b+4);y++){
      const k=key(x,y)
      if(!cells.has(k))cells.set(k,[])
      cells.get(k).push(item)
    }
    return item
  }
  for(const h of data.houses)if(!h.old){
    if(h.id===422855){
      insert([course(5.278)],-.08,mill.deck,'house',h)
      insert(h.poly,mill.deck-.252,h.h+h.rise,'house',h)
      continue
    }
    const floor=h.pass?.height??h.base
    insert(h.poly,floor-.06,h.h+h.rise*.5,'house',h)
    if(h.pass)for(const piece of h.pass.walls)insert(piece,h.base-.06,floor,'arcade',h)
  }
  for(const p of data.ground.closed)insert(p,-6,.68,'bank')
  function test(e,s,top=1.77,base=.07,radius=.29,ignore=null,original=false){
    const set=cells.get(key(cell(e),cell(s)))
    if(!set)return
    for(const item of set){
      const {l,t,r,b,low,high,house,poly,hit}=item
      if(e<l-radius||s<t-radius||e>r+radius||s>b+radius||top<low||base>high||!original&&(house?.covered||item.prop?.covered||item.prop?.broken))continue
      if(ignore&&item.prop===ignore)continue
      if(!hit(e,s,radius))continue
      let open=false
      for(let j=1;j<poly.length;j++){
        const inner=poly[j]
        if(!inside(inner,e,s))continue
        open=true
        for(let i=0,k=inner.length-1;i<inner.length;k=i++){
          if(along(e,s,inner[i],inner[k])<radius*radius){open=false;break}
        }
        if(open)break
      }
      if(!open&&!(item.prop&&typeof ignore==='function'&&ignore(item.prop)))return item
    }
  }
  const solid=(x,z,top,bottom,r,ignore)=>!!test(...es(x,z),top,bottom,r,ignore)
  const safe=(x,z,y=0,r=.29,ignore=null)=>{
    const level=descent(x,z)??y
    return edge(x,z)>=r&&!solid(x,z,level+1.75,level+.12,r,ignore)
  }
  const block=(x,z,w,d,a=0,h=1.35)=>insert([quad(x,z,w,d,a)],0,h,'fixture')
  function car(m,x,z,c,s,ignore){
    const radius=m.bike?.34:m.bus?1.18:.91
    const limit=max(0,(m.length||(m.bike?1.79:4.5))*.5-radius)
    const n=max(1,Math.ceil(limit/radius))
    for(let j=-n;j<=n;j++){
      const i=limit*j/n
      if(descent(x+i*c,z-i*s)!=null||!safe(x+i*c,z-i*s,0,radius,ignore))return true
    }
    return false
  }
  // Test in world space, just as Stockholm's orbit guard does. Low
  // furniture mustn't compress the player's camera at head height.
  function protect(px,py,pz,cam,occupied=null){
    // A bus shelter uses one solid walking envelope. When the character
    // is sitting inside it, start the camera ray through that envelope.
    // Continue to collide with adjacent railings, trees, buildings etc.
    const ignore=occupied?.kind==='bus_stop'?occupied:null
    const dx=cam.x-px,dy=cam.y-py,dz=cam.z-pz
    const n=Math.ceil(hypot(dx,dy,dz)/.21)
    for(let i=1;i<=n;i++){
      const t=i/n,h=py+dy*t
      const x=px+dx*t,z=pz+dz*t
      // Do not bury the camera in the stair or clip it against the
      // canal exclusion below the quay. The camera can look back
      // from above the water without making the water walkable.
      const grade=h<.93?descent(x,z,true):undefined
      if(grade!=null){
        const hit=test(...es(x,z),h+.1,h-.14,.13,ignore)
        if(h>=grade+.137&&(!hit||hit.type==='bank'))continue
      }else if(!solid(x,z,h+.1,h-.14,.13,ignore))continue
      const k=max(.005,(i-1)/n)
      cam.set(px+dx*k,py+dy*k,pz+dz*k)
      return true
    }
  }
  function sight(a,b,endY,ignore){
    const count=Math.ceil(hypot(b.x-a.x,b.z-a.z)/.44)
    const startY=a.y??((a.level||0)+1.4)
    for(let i=1;i<count;i++){
      const q=i/count,h=startY+(endY-startY)*q
      if(solid(a.x+(b.x-a.x)*q,a.z+(b.z-a.z)*q,h+.01,h-.01,.01,ignore))return false
    }
    return true
  }
  const fixtures=(e,s)=>cells.get(key(cell(e),cell(s)))||[]
  return {fixtures,insert,test,solid,safe,car,block,sight,objects,protect,ground:descent}
}
