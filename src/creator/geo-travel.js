// Join already-validated, mounted neighbours only. A map contact alone can
// never clear a wall or create a road, bridge, dry floor or navigable shore.
import {commonLength,geographic,interiorsOverlap,nearLon} from './geo-ring.js'
import {edgeDistance} from './contract.js'
import {local,project} from './site.js'

export function travelPoint(origin,ll){
  return project(origin.game,local(origin.geo,[nearLon(ll[0],origin.geo[0][0]),ll[1]]))
}
export function travelSite(origin,site){
  const game=site.geo.map(p=>travelPoint(origin,p))
  return {...site,game,aligned:true}
}
// The sign comes from membership in an actual mounted face. Distance
// comes from its exposed edges only. Cancelling just the shared intervals
// handles T junctions, courtyards and disconnected faces without buffering
// or resampling the published boundary through a polygon union.
export function travelClearance(assets){
  const origin=assets[0].site
  const rings=assets.map(m=>m.site.ring.map(ll=>travelPoint(origin,ll)))
  const segments=[],eps=2e-7
  for(const r of rings)for(let i=0;i<r.length;i++){
    const [x,z]=r.at(i-1),[b,c]=r[i]
    const len=Math.hypot(b-x,c-z)
    if(len<=eps)continue
    const u=(b-x)/len,v=(c-z)/len,covered=[]
    for(const s of rings)if(s!==r)for(let j=0;j<s.length;j++){
      const [a,d]=s.at(j-1),[p,q]=s[j]
      if(Math.abs((a-x)*v-(d-z)*u)>eps||Math.abs((p-x)*v-(q-z)*u)>eps)continue
      const start=(a-x)*u+(d-z)*v,end=(p-x)*u+(q-z)*v
      const l=Math.max(0,Math.min(start,end)),h=Math.min(len,Math.max(start,end))
      if(h>l+eps)covered.push([l,h])
    }
    const add=(l,h)=>segments.push([x+l*u,z+l*v,u,v,h-l])
    let from=0
    for(const [l,h] of covered.sort((a,b)=>a[0]-b[0])){
      if(l>from+eps)add(from,l)
      from=Math.max(from,h)
    }
    if(len>from+eps)add(from,len)
  }
  return (x,z)=>{
    let min=Infinity
    for(const [a,b,u,v,t] of segments){
      const dx=x-a,dz=z-b,f=Math.min(t,Math.max(0,dx*u+dz*v))
      min=Math.min(min,(dx-u*f)**2+(dz-v*f)**2)
    }
    return Math.sqrt(min)*(rings.some(r=>edgeDistance(r,x,z)>=-eps)?1:-1)
  }
}
export function neighbourRows(origin,places){
  return places.filter(p=>p.kind==='area'&&!p.batch&&!p.legacy&&!p.draft&&!p.study&&
    p.ring?.length>=3&&p.ring.length<=512&&p.id!==origin.place.id&&
    (geographic(p.selection)||origin.site.units))
    .map(p=>({p,ring:p.ring.map(ll=>travelPoint(origin.site,ll)),connections:new Map()}))
}
// Search from mounted geometry, including the next approach at a junction.
// Do not pull a neighbouring town's catalog of full packages or assume
// overlapping author revisions are adjacent.
export function nextNeighbour(rows,installed,failed,x,z,now){
  let best,nearest=155
  for(const row of rows){
    const {p,ring,connections}=row
    const mounted=installed.get(p.id)
    if(mounted?.place.rev===p.rev||failed.get(p.id)>now)continue
    const d=-edgeDistance(ring,x,z)
    if(d>nearest||d===nearest&&best&&best.p.id<p.id)continue
    for(const m of installed.values()){
      if(m===mounted||!m.site.ring||!m.site.units&&!geographic(p.selection))continue
      if(!connections.has(m.site.ring))connections.set(m.site.ring,
        commonLength(m.site.ring,p.ring)>.6&&!interiorsOverlap(m.site.ring,p.ring))
      if(!connections.get(m.site.ring))continue
      best=row;nearest=d;break
    }
  }
  return best
}

// A full-water unit has a verified dry boarding island. Use the actual
// merged shoreline for hulls and swimmers. Keep all dry holes and heights,
// and restore local shore tests immediately when a neighbour unloads.
export const sameWater=(a,b)=>a===b||!!a?.joined&&a.joined===b?.joined
export function waterNetwork(){
  const mounted=new Set()
  function refresh(){
    const seen=new Set()
    for(const item of mounted){
      item.basin.wet=item.local
      delete item.basin.joined
    }
    for(const first of mounted){
      if(seen.has(first))continue
      const group=new Set([first])
      for(const a of group){
        seen.add(a)
        for(const b of mounted){
          if(group.has(b)||a.basin.y!==b.basin.y)continue
          const r=a.asset.site.ring,s=b.asset.site.ring
          if(commonLength(r,s)>.8&&!interiorsOverlap(r,s))group.add(b)
        }
      }
      if(group.size<2)continue
      const list=[...group],land=list.flatMap(({holes})=>holes)
      const clearance=travelClearance(list.map(v=>v.asset))
      const wet=(x,z,r)=>clearance(x,z)>=r&&land.every(q=>edgeDistance(q,x,z)<=-r)
      for(const {basin} of list){basin.wet=wet;basin.joined=group}
    }
  }
  return (asset,basin,patch)=>{
    if(!asset.site.units||!patch?.holes||patch.surface!=='water'||!basin||
      JSON.stringify(patch.ring)!==JSON.stringify(asset.site.outline))return
    const holes=patch.holes.map(r=>r.map(q=>asset.world(...q)))
    const item={asset,basin,holes,local:basin.wet}
    mounted.add(item)
    try{refresh()}catch{mounted.delete(item);refresh();return}
    return ()=>{
      mounted.delete(item)
      basin.wet=item.local
      delete basin.joined
      refresh()
    }
  }
}
