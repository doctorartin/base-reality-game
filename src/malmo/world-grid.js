import {es} from './places.js'
import {localPoint} from '../exterior.js'
import {project} from '../creator/site.js'
import {bounds2,rectLoop} from '../creator/contours.js'

export function frameFor(site){
  // The geographic metre lengths differ slightly. Preserve both axes
  // and use the exact signed outline, never its square working envelope.
  const game=site.geo.map(localPoint)
  const regional=(site.outline||rectLoop(site.bounds)).map(p=>es(...project(game,p)))
  return {...site,game,regional}
}
export function indexedBlock(meta){
  const ring=meta.ring.map(localPoint)
  const [x,z]=localPoint(meta.mark)
  const reach=ring.reduce((r,[u,v])=>Math.max(r,Math.hypot(u-x,v-z)),0)
  return {meta,x,z,regional:true,ring,reach}
}

// A publication readback has already verified the public IDs, rings and
// revisions. Use that result during the gap before the next catalog read.
// Only the confirmed places and previous public neighbours enter the index.
export function afterReadback(directory,places){
  const confirmed=places.map(indexedBlock)
  const ids=new Set(places.map(p=>p.id))
  return confirmed.concat(directory.filter(row=>!row.part&&!row.meta.draft&&!ids.has(row.meta.id)))
}

// Rebuilt only after a catalog change. A player on either side of a
// long narrow block enters the same approach set. No position leaves
// this browser. One cell lookup, then the ordinary distance test.
export function gridFor(rows){
  const bins=new Map(),cell=384,empty=[]
  for(const row of rows){
    const d=row.regional?520:155
    const [l,t,r,b]=row.regional?bounds2(row.ring):
      [row.x-row.reach,row.z-row.reach,row.x+row.reach,row.z+row.reach]
    for(let i=Math.floor((l-d)/cell);i<=Math.floor((r+d)/cell);i++)
      for(let j=Math.floor((t-d)/cell);j<=Math.floor((b+d)/cell);j++){
        const key=i+65536*j
        if(!bins.has(key))bins.set(key,[])
        bins.get(key).push(row)
      }
  }
  return (x,z)=>bins.get(Math.floor(x/cell)+65536*Math.floor(z/cell))||empty
}
