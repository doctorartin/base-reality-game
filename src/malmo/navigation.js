import {mill,course} from './kvarnplan.js'
import {descent} from './stair-profile.js'
import {bounds,quad} from '../stockholm/geometry.js'
import {inside,along,collider} from '../stockholm/streets.js'
import {travelEdge} from './region-boundary.js'
import {edge,es,xz} from './places.js'

const {min,max,floor,abs,hypot}=Math
const cell=v=>floor(v/23)
const key=(x,z)=>x+z*1024

export function navigation(data){
  const cells=new Map(),objects=[],overlays=new Set()
  function mountPlace(test){
    overlays.add(test)
    return ()=>overlays.delete(test)
  }
  function insert(poly,low,high,type='mass',house=null,mounted=null){
    const [l,t,r,b]=bounds(poly[0])
    const item={l,t,r,b,poly,low,high,type,house,hit:collider(poly[0])}
    if(!mounted)objects.push(item)
    for(let x=cell(l-4);x<=cell(r+4);x++)for(let y=cell(t-4);y<=cell(b+4);y++){
      const k=key(x,y)
      if(!cells.has(k))cells.set(k,[])
      const list=cells.get(k)
      list.push(item)
      if(mounted)mounted.push([k,list,item])
    }
    return item
  }
  // The regional atlas owns no doors or prop identities. Add these solid
  // walls only to local probes, never to the permanent authored object list.
  function mountFootprints(outlines){
    const mounted=[]
    for(const [ring,h] of outlines)insert([ring],-.1,h,'outline',null,mounted)
    return ()=>{
      for(const [k,list,item] of mounted){
        const i=list.indexOf(item)
        if(i>=0)list.splice(i,1)
        if(!list.length)cells.delete(k)
      }
      mounted.length=0
    }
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
  const banks=data.ground.closed.map(p=>insert(p,-6,.68,'bank'))
  function restoreLand(indices){
    for(const i of indices)banks[i].surveyEdge=true
  }
  function test(e,s,top=1.77,base=.07,radius=.29,ignore=null,original=false,lens=false){
    if(!original&&overlays.size)for(const probe of overlays){
      const hit=probe(e,s,top,base,radius,ignore)
      if(hit)return hit
    }
    const set=cells.get(key(cell(e),cell(s)))
    if(!set)return
    for(const item of set){
      const {l,t,r,b,low,high,house,poly,hit}=item
      if(item.surveyEdge||e<l-radius||s<t-radius||e>r+radius||s>b+radius||top<low||base>high||!original&&(house?.covered||item.prop?.covered||item.prop?.broken))continue
      if(ignore&&(item.prop===ignore||!original&&(house===ignore||item.entryHouse===ignore)))continue
      if(!hit(e,s,radius,lens))continue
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
  const safe=(x,z,y=0,r=.29,ignore=null,travelling=false)=>{
    const level=descent(x,z)??y
    return (travelling?travelEdge:edge)(x,z)>=r&&!solid(x,z,level+1.75,level+.12,r,ignore)
  }
  const block=(x,z,w,d,a=0,h=1.35)=>insert([quad(x,z,w,d,a)],0,h,'fixture')
  function car(m,x,z,c,s,ignore,travelling=false){
    const radius=m.kind?max(.31,m.width*.5):m.bike?.34:m.bus?1.18:.91
    const limit=max(0,(m.length||(m.bike?1.79:4.5))*.5-radius)
    const n=max(1,Math.ceil(limit/radius))
    for(let j=-n;j<=n;j++){
      const i=limit*j/n
      if(descent(x+i*c,z-i*s)!=null||!safe(x+i*c,z-i*s,0,radius,ignore,travelling))return true
      if(m.height>1.8&&solid(x+i*c,z-i*s,m.height,1.74,radius,ignore))return true
    }
    return false
  }
  // Test in world space, just as Stockholm's orbit guard does. Low
  // furniture mustn't compress the player's camera at head height.
  function protect(px,py,pz,cam,occupied=null,margin=.13){
    // A bus shelter uses one solid walking envelope. When the character
    // is sitting inside it, start the camera ray through that envelope.
    // Continue to collide with adjacent railings, trees, buildings etc.
    const ignore=occupied?.kind==='bus_stop'?occupied:null
    const dx=cam.x-px,dy=cam.y-py,dz=cam.z-pz
    const n=Math.ceil(hypot(dx,dy,dz)/.21)
    // The building footprint stops at the wall. Cover projecting trim
    // toward the lens, without widening the shoulder at the player's feet.
    const spread=margin>.13?hypot(dx,dz)/1.55:0
    for(let i=1;i<=n;i++){
      const t=i/n,h=py+dy*t
      const x=px+dx*t,z=pz+dz*t
      const radius=.13+(margin-.13)*min(1,t*spread)
      // Do not bury the camera in the stair or clip it against the
      // canal exclusion below the quay. The camera can look back
      // from above the water without making the water walkable.
      const grade=h<.93?descent(x,z,true):undefined
      if(grade!=null){
        const hit=test(...es(x,z),h+.1,h-.14,.13,ignore)
        if(h>=grade+.137&&(!hit||hit.type==='bank'))continue
      }else if(!test(...es(x,z),h+.1,h-.14,radius,ignore,false,margin>.13))continue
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
  return {restoreLand,mountPlace,fixtures,insert,mountFootprints,test,solid,safe,car,block,sight,objects,protect,ground:descent}
}
