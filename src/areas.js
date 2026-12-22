import reserved from './reserves.json' with {type:'json'}
export {reserved}
import rows from './frontages.json' with {type:'json'}
import { addition, onBlock } from './exterior.js'
import { inJunction } from './blocks.js'
import { quay, inQuay } from './quay.js'
import station from './centralplan-scope.json' with {type:'json'}
export {station}
export const stationPart=area=>station.surfaceIds.includes(area?.id)
export const nextPaving=()=>streets.find(s=>stationPart(s)&&!s.loaded)
// A reviewed cross-section is a line, not a shoreline polygon. Allow two
// metres of tap tolerance along Z only, never extend onto the opposite bank.
export function stationAt([x,z]){
  const [a,b]=station.canal.sampleXZ
  return !!streets.length&&!builtAt([x,z])&&(contains(station.selectionXZ,[x,z])||
    (x>=a[0]&&x<=b[0]&&Math.abs(z-a[1])<=2))
}
import centralplanGround from './centralplan-ground.json' with {type:'json'}
import ring from './ring.json' with {type:'json'}
import { quayFiles, blockFiles } from './kit-names.js'
export const pilot={...quay,center:[9,61],label:quayFiles.label,seed:true,files:quayFiles}
import kits from './frontage-kits.json' with {type:'json'}
for(const area of rows)Object.assign(area,kits[area.id],{frontageDraft:true,files:blockFiles(area.label)})
let areas=rows
export const frontageAtId=id=>areas.find(area=>area.id===id)
// Enabled only by the phone profile with the matching in-tab loader.
export const streets=[]
export const corridors=[]
// Courtyards open the same read-only evidence card. Keep their holes in the overlay.
export function corridorAt(point){
  return corridors.find(r=>contains(r.corners,point)) ||
    corridors.find(r=>r.review&&((r.legacyLot&&contains(r.legacyLot,point))||r.features.some(({rings})=>contains(rings[0],point))))
}
export function enableStreets(){
  if(streets.length)return
  // The Adelgatan study crosses the new landing by 8.66 m².
  areas=rows.filter(r=>r.center[0]>170)
  for(const r of ring)streets.push({...r,corners:r.contract.ringXZ,files:blockFiles(r.label),lines:[...r.contract.seamsXZ]})
  // Either side may be installed first. Preserve the four original kit manifests.
  for(const r of streets.slice(4))for(const neighbor of r.contract.neighbors){
    const other=streets.find(o=>o.id===neighbor.id)
    if(!other)continue
    for(const line of neighbor.edges){
      r.lines.push(Object.assign(line.slice(),{from:other}))
      if(!other.contract.holesXZ)other.lines.push(Object.assign(line.slice(),{from:r}))
    }
  }
}
export function mapCorners(area){
  return !area.loaded && area.id===centralplanGround.owner ? centralplanGround.combinedGroundXZ : area.corners
}
// One pilot unit owns the street, museum and both reconciled adjacent rings.
// Do not take their convex hull or fill neighboring land between corners.
export function mapRings(area){
  return area.wholeBlock?[mapCorners(area),...area.neighbors.map(n=>n.footprint)]:[mapCorners(area)]
}
function inNeighbor(area,pos){
  return area.wholeBlock && area.neighbors.some(n=>contains(n.footprint,pos))
}
export function mapContains(area,pos){
  if(inNeighbor(area,pos))return true
  return contains(mapCorners(area),pos)&&!area.contract?.holesXZ?.some(h=>contains(h,pos))
}
export function within(area,pos){
  if(area.covers&&area.loaded)return area.covers(pos)
  if(inNeighbor(area,pos))return true
  return contains(area.corners,pos)&&!area.contract?.holesXZ?.some(h=>contains(h,pos))
}
export const installedStreet=(x,z)=>streets.find(r=>r.loaded&&within(r,[x,z]))
export function nearEdge(x,z){
  for(const r of streets)if(!r.loaded&&!r.subset&&!r.corridorLegacy&&within(r,[x,z]))return r
  for(const r of streets)if(!r.loaded&&!r.subset&&!r.corridorLegacy)for(const line of r.lines)if(!line.from||line.from.loaded)
    for(let i=1;i<line.length;i++){
      const [a,b]=line[i-1],[u,v]=line[i]
      const t=Math.min(1,Math.max(0,((x-a)*(u-a)+(z-b)*(v-b))/((u-a)**2+(v-b)**2)))
      if(Math.hypot(x-a-t*(u-a),z-b-t*(v-b))<3.1)return r
    }
}
export function unavailable(x,z){
  if(!streets.length||x< -390||x>131||z< -150||z>100)return ''
  const hit=reserved.find(s=>contains(s.rings[0],[x,z])&&!s.rings.slice(1).some(h=>contains(h,[x,z])))
  return hit?.reason||'Boundary · Choose the adjacent street surface.'
}
export function contains(ring,[x,y]){
  let inside=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[u,v]=ring[j]
    if((b>y)!==(v>y)&&x<a+(u-a)*(y-b)/(v-b))inside=!inside
  }
  return inside
}
export function builtAt([x,z]){
  if(addition&&inQuay(x,z))return {label:pilot.label,spawn:[-46,54]}
  const street=installedStreet(x,z)
  if(street?.catalog)return street.prepare()
  if(street&&!street.subset)return {label:street.label,cityReach:street.cityReach,spawn:street.center,surfaceTest:!!street.contract,wholeBlock:street.wholeBlock,bundled:!!street.bundled}
  if(onBlock(x,z))return inJunction(x,z)?{label:'Neptunigatan',spawn:[-60,20]}:{label:'Skeppsbron',spawn:[-6,10]}
  return null
}
// Bake the closed-road search offline. Materialize only a small local set
// from complete, non-intersecting contours. No guessed global lots.
export function inventory(){
  const live=new Map([pilot,...streets,...areas.filter(v=>v.seed)].map(v=>[v.id,v]))
  const list=()=>[...live.values()].filter(v=>!v.loaded&&!v.subset&&!v.corridorLegacy&&(v!==pilot||!addition))
  function propose([x,z]){
    const point=[x,z]
    if(builtAt(point)||unavailable(x,z))return []
    // The offline road contours contain complete mapped building footprints.
    // Never move a selection across a road or waterfront to a nearby parcel.
    const parcel=areas.find(area=>contains(area.corners,point))
    if(!parcel)return []
    live.set(parcel.id,parcel)
    return [parcel]
  }
  function restore(id){
    const unit=pilot.id===id?pilot:streets.find(r=>r.id===id&&!r.loaded)||frontageAtId(id)
    if(!unit||unit===pilot&&addition)return
    live.set(id,unit)
    return unit
  }
  return {list,propose,restore}
}
