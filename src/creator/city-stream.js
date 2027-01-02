// Each chunk keeps its own scene, doors, colliders and local metre frame.
// Only already-loaded chunks share travel bounds. Retain courtyards and
// subtract the small tolerance used to weld independently rounded outlines.
import {travelClearance} from './geo-travel.js'
import {regionalFootprint} from '../malmo/coverage.js'
import {frameFor} from '../malmo/world-grid.js'
import {project,local,wrap,selectionKey} from './site.js'
import {buffer,joinedWalls} from './block-geometry.js'
import {propContact} from './displacement.js'
import {nearbySolids} from './streetscape.js'
import {edgeDistance,touches} from './contract.js'
import {cityFormat,checkCityPackage} from './city-contract.js'

export function cityPoint(origin,ll){
  const lon=origin.geo[0][0]
  return project(origin.game,local(origin.geo,[lon+wrap(ll[0]-lon),ll[1]]))
}
export function citySite(origin,site){
  const [x,z]=cityPoint(origin,site.geo[0])
  return {...site,game:[[x,z],[x+1,z],[x,z+1]]}
}

// A private preview takes a snapshot of the data, not of the rendered scenes.
// Check every saved part and recompute the links against the current registry
// before admitting the player. Never trust a saved link or a "checked" flag.
const verified=new WeakMap()
export function checkedPart(site,pkg){
  const part=verified.get(site)
  return part?.package===pkg?part:null
}
export async function privateCity(entry,atlas,read){
  const fail=(message,step='preview.invalid')=>{throw Object.assign(Error(message),{step})}
  const get=id=>read(id).catch(e=>fail(e.message,'preview.storage'))
  const batch=entry.draft.cityRoot,id=entry.place.id
  const valid=key=>typeof key==='string'&&/^[a-z0-9-]{1,48}$/.test(key)
  if(!valid(batch)||entry.draft.place?.batch!==batch)fail('The saved area changed. Re-upload the combined file.')
  const root=await get(batch)
  if(!root)fail('Re-upload the combined city file on this device.','preview.missing')
  const {ids,cityPlan:plan}=root
  if(root.id!==batch||!Array.isArray(ids)||ids.length>12||ids.length!==plan?.chunks?.length||
      !ids.includes(id)||new Set(ids).size!==ids.length||!ids.every(valid))
    fail('The saved area is incomplete. Re-upload the combined file.')
  const rows=await Promise.all(ids.map(key=>key===id?entry.draft:get(key)))
  if(rows.some(row=>!row?.package))fail('Re-upload the complete area on this device.','preview.missing')
  if(rows.some((row,i)=>row.id!==ids[i]||row.cityRoot!==batch||row.place?.batch!==batch||row.place.ordinal!==i))
    fail('The saved area changed. Re-upload the combined file.')
  let city
  try{
    city=checkCityPackage({format:cityFormat,name:root.name,plan,chunks:rows.map(r=>r.package)},atlas)
  }catch(error){fail(error.message)}
  const origin=city.chunks[ids.indexOf(id)].site
  const regional=city.chunks.every(c=>regionalFootprint(c.site))
  const parts=new Map(),rings=[]
  for(const checked of city.chunks){
    const {index,package:pkg}=checked,row=rows[index]
    if(selectionKey(row.package.selection)!==selectionKey(pkg.selection))
      fail('The saved area changed. Re-upload the combined file.')
    const site=regional?frameFor(checked.site):checked.site===origin?origin:citySite(origin,checked.site)
    const place={id:row.id,batch,ordinal:index,cityId:city.city,scale:city.scale,buildName:city.name,links:[],
      name:pkg.name,detail:pkg.detail,credit:pkg.credit,rev:row.revision,kind:site.kind,selection:site.selection,
      by:'Your draft',draft:true,ring:site.ring,mark:site.mark,regional}
    verified.set(site,checked)
    const ring=site.outline.map(p=>project(site.game,p))
    rings.push(ring)
    parts.set(row.id,{site,pkg,place,ring,privatePart:true})
  }
  for(const {a,b,ll} of city.links){
    parts.get(ids[a]).place.links.push({id:ids[b],ll})
    parts.get(ids[b]).place.links.push({id:ids[a],ll})
  }
  // The perimeter is for the radar only. Travel still requires a mounted,
  // linked scene and its actual building, water and prop collision masks.
  const perimeter=weld(rings)
  return {...entry,...parts.get(id),area:{parts,perimeter,atlases:{},regional,root:batch}}
}

// Distance to a sampled midpoint can be hundreds of metres off along the
// same shared street. Rank by the closest real outline, also looking one
// turn ahead through an already mounted neighbour at a junction.
export function nextPart(area,installed,active,arrival,occupied,x,z,failed,reach=155){
  const distances=new Map(),now=performance.now()
  function distance(id){
    if(!distances.has(id))distances.set(id,Math.max(0,-edgeDistance(area.parts.get(id).ring,x,z)))
    return distances.get(id)
  }
  let target,nearest=reach
  for(const m of installed.values()){
    if(m!==active&&distance(m.place.id)>55)continue
    for(const {id} of m.place.links){
      if(installed.has(id)||now<(failed.get(id)||0))continue
      const d=distance(id)
      if(d<nearest){nearest=d;target=area.parts.get(id)}
    }
  }
  if(!target)return
  let victim
  if(installed.size>=4){
    // Keep a warm return path until a clearly closer section needs its
    // slot. At a tight junction keep both sides of the actual crossing,
    // even if the arrival and the occupied car pin two distant scenes.
    // At speed the vehicle edge cue starts at 24 m. Allow another 20 m
    // for the next streaming tick, idle task and vehicle overhang.
    let farthest=nearest<=44?54:nearest+Math.min(32,nearest*.5)
    for(const m of installed.values()){
      if(m===active||m===arrival||m===occupied)continue
      const d=distance(m.place.id)
      if(d>farthest){farthest=d;victim=m}
    }
    if(!victim&&(nearest>44||installed.size>=6))return
  }
  return {target,victim,nearest}
}

const weld=rings=>rings.length===1?rings:joinedWalls(rings.map(r=>buffer([r],.16)))
export function cityBounds(assets,exact=false){
  const rings=exact?[]:assets.map(m=>m.site.outline.map(p=>project(m.site.game,p)))
  // A distant respawn chunk can be disconnected from the current ones.
  const boundary=exact?travelClearance(assets):null
  const groups=[]
  const seen=new Set()
  if(!exact)for(const first of assets){
    if(seen.has(first))continue
    const part=new Set([first])
    for(const a of part){
      seen.add(a)
      for(const b of assets)if(a.place.links?.some(l=>l.id===b.place.id))part.add(b)
    }
    const chunks=[...part].map(m=>rings[assets.indexOf(m)])
    const merged=chunks.length>1&&weld(chunks)
    if(merged)groups.push({rings:merged,pad:.16})
    else for(const ring of chunks)groups.push({rings:[ring],pad:0})
  }
  function clearance(x,z){
    if(boundary)return boundary(x,z)
    let best=-Infinity
    for(const {rings,pad} of groups){
      let d=edgeDistance(rings[0],x,z)
      for(let i=1;i<rings.length;i++)d=Math.min(d,-edgeDistance(rings[i],x,z))
      best=Math.max(best,d-pad)
    }
    return best
  }
  function solid(x,z,r,home,house,impact,y,top){
    for(const m of assets){
      if(Math.abs(x-m.cx)>m.radius+r||Math.abs(z-m.cz)>m.radius+r)continue
      const [u,v]=m.here(x,z)
      for(const b of nearbySolids(m,u,v,r)){
        if(home===m&&house!=null&&b.houseIndex===house)continue
        if(y!=null&&(b.h<y+.12||b.base>top))continue
        if(touches(b,u,v,r)&&!propContact(b,impact))return true
      }
    }
    return false
  }
  const clear=(x,z)=>clearance(x,z)>=.3&&!solid(x,z,.315)
  for(const m of assets){
    m.distance=m.clearance=clearance
    m.clear=clear
    m.roomClear=(x,z,house=null,r=.315,impact=null,y,top)=>clearance(x,z)>=.3&&!solid(x,z,Math.max(.315,r),m,house,impact,y,top)
    m.citySolid=(x,z,r,impact)=>solid(x,z,r,null,null,impact)
    m.carBlocked=(x,z,c,s,impact)=>{
      for(let k=-2;k<=2;k++)for(let j=-1;j<=1;j++)
        if(solid(x+k*.91*c+j*.56*s,z-k*.91*s+j*.56*c,.45,null,null,impact))return true
      return false
    }
  }
  return {clear,clearance}
}
