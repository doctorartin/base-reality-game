// Each chunk keeps its own scene, doors, colliders and local metre frame.
// Only already-loaded chunks share travel bounds. Retain courtyards and
// subtract the small tolerance used to weld independently rounded outlines.
import {project,local,wrap} from './site.js'
import {buffer,joinedWalls} from './block-geometry.js'
import {edgeDistance,touches} from './contract.js'

export function cityPoint(origin,ll){
  const lon=origin.geo[0][0]
  return project(origin.game,local(origin.geo,[lon+wrap(ll[0]-lon),ll[1]]))
}
export function citySite(origin,site){
  const [x,z]=cityPoint(origin,site.geo[0])
  return {...site,game:[[x,z],[x+1,z],[x,z+1]]}
}
export function cityBounds(assets){
  const rings=assets.map(m=>m.site.outline.map(p=>project(m.site.game,p)))
  // A distant respawn chunk can be disconnected from the current ones.
  const groups=[]
  const seen=new Set()
  for(const first of assets){
    if(seen.has(first))continue
    const part=new Set([first])
    for(const a of part){
      seen.add(a)
      for(const b of assets)if(a.place.links.some(l=>l.id===b.place.id))part.add(b)
    }
    const chunks=[...part].map(m=>rings[assets.indexOf(m)])
    const weld=chunks.length>1&&joinedWalls(chunks.map(r=>buffer([r],.16)))
    if(weld)groups.push({rings:weld,pad:.16})
    else for(const ring of chunks)groups.push({rings:[ring],pad:0})
  }
  function clearance(x,z){
    let best=-Infinity
    for(const {rings,pad} of groups){
      let d=edgeDistance(rings[0],x,z)
      for(let i=1;i<rings.length;i++)d=Math.min(d,-edgeDistance(rings[i],x,z))
      best=Math.max(best,d-pad)
    }
    return best
  }
  function solid(x,z,r,home,house){
    for(const m of assets){
      if(Math.abs(x-m.cx)>m.radius+r||Math.abs(z-m.cz)>m.radius+r)continue
      const [u,v]=m.here(x,z)
      for(const b of m.blocks)if(!(home===m&&house!=null&&b.houseIndex===house)&&touches(b,u,v,r))return true
    }
    return false
  }
  const clear=(x,z)=>clearance(x,z)>=.3&&!solid(x,z,.315)
  for(const m of assets){
    m.distance=m.clearance=clearance
    m.clear=clear
    m.roomClear=(x,z,house=null,r=.315)=>clearance(x,z)>=.3&&!solid(x,z,Math.max(.315,r),m,house)
    m.citySolid=solid
    m.carBlocked=(x,z,c,s)=>{
      for(let k=-2;k<=2;k++)for(let j=-1;j<=1;j++)
        if(solid(x+k*.91*c+j*.56*s,z-k*.91*s+j*.56*c,.45))return true
      return false
    }
  }
  return {clear,clearance}
}
