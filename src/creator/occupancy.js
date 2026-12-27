// Adapt only validated native houses and their mounted doors. A street
// upload can't assign a city slot, a new doorway, or its own world frame.
import {areaOf,edgeDistance,localDoorSlot,localRoom,threshold} from './contract.js'
import {constructionFor} from './construction.js'
import {windowRow} from './window-rows.js'
import {featureKey} from './contours.js'
import {districtHouse} from './house.js'
import {hipRoof} from '../rooms/envelope.js'

// Keep authored rooms lazy. As with city rooms the game instantiates one
// chamber on entry, preserving the original outside anchor on return.
export function creatorRooms(asset){
  const {site,pkg,place}=asset,rooms=new Map()
  if(pkg.street?.version!==3)return rooms
  for(const [i,h] of pkg.street.houses.entries())for(const row of h.occupancy?.rooms||[]){
    const room=localRoom(site,pkg,i,row)
    if(asset.street.doors.some(d=>d.slot===room.site.key))rooms.set(room.site.key,{...room,place})
  }
  return rooms
}

// Existing shaped roof routes have their own checked collision, approaches,
// inclined spans and guards. Keep that whole route and its previous lobby.
function routed(street,h){
  return h.terrace&&(h.connect||street.decks?.some(d=>d.from===h.id)||
    street.houses.some(q=>q.connect===h.id)||street.roofDetails?.some(d=>d.on===h.id))
}

// Match the existing boxes in malmo/facades.js roof(). A terrace or a
// skinned envelope suppresses those boxes in living.js frontages().
function equipment(asset,h,q){
  const plant=[]
  if(h.skin||h.terrace||q.floors<3)return plant
  for(let j=0;j<Math.min(3,q.front.length);j++){
    const u=q.x+j*3.1,v=q.z-j*2.7
    if(edgeDistance(h.ring,u,v)<=0||h.holes?.some(r=>edgeDistance(r,u,v)>0))continue
    const [x,z]=asset.world(u,v),scale=asset.group.scale.x
    plant.push({x,z,w:2.57*scale,d:2.03*scale,angle:asset.angle,h:1.13})
  }
  return plant
}

export function creatorBuildings(place){
  const asset=place?.asset||place,street=asset?.pkg?.street
  if(!asset?.street?.doors||!(street?.version>=2))return []
  const {site,world}=asset,buildings=[],seen=new Set()
  const scope=site.kind==='extension'?site.city+'.'+site.key:site.mark.join(',')
  const slots=new Map(asset.street.doors.map(d=>[d.slot,d]))
  const toWorld=ring=>ring.map(([x,z])=>world(x,z))
  for(const [i,h] of street.houses.entries()){
    const openings=h.doors||(h.entry?[h.entry]:[]),o=h.occupancy
    if(routed(street,h))continue
    const doors=[],authored=[]
    const clear=(x,z,y,r)=>asset.roomClear(x,z,i,r)===true
    const accessible=d=>clear(d.x+d.nx*.72,d.z+d.nz*.72)&&clear(d.x-d.nx*.83,d.z-d.nz*.83)
    for(const [k,p] of openings.entries()){
      const d=slots.get(localDoorSlot(site,i,k))
      if(!d?.district||d.district.covered)continue
      if(o?.rooms?.some(r=>r.entrance===k)){authored.push(d);continue}
      // Exterior approach was checked by the importer. Also require clear
      // footing just inside. The native floor planner decides final fit.
      const {x,z,nx,nz}=threshold(h.ring,p)
      const inside=t=>edgeDistance(h.ring,x-t*nx,z-t*nz)>.32&&
        !(h.holes||[]).some(r=>edgeDistance(r,x-t*nx,z-t*nz)>-.32)
      if(inside(.4)&&inside(.94)&&accessible(d))doors.push(d)
      else authored.push(d) // protect the old entrance when a new route wouldn't fit
    }
    // A validated V2/V3 shell can be intact and have no registered door.
    // Reconstruct its rendered shape without creating an entrance, editing
    // the package or taking over an authored room or a linked roof route.
    if(!doors.length&&openings.length)continue
    const q=doors[0]?.district||districtHouse(h,i),holes=h.holes||[]
    const area=Math.abs(areaOf(h.ring))-holes.reduce((n,r)=>n+Math.abs(areaOf(r)),0)
    // The rendered eave (q.h) sets the ceiling. Neither a pitched ridge,
    // an estimated collision box nor roof hardware is a walkable level.
    const roof=h.roof==='flat'&&!q.rise&&o?.roof!==false
    const lift=(o?.lift??(q.floors>1&&area>=8))&&(q.floors>1||roof)
    const generic=o?.roof!==false&&o?.lift!==false
    // Older houses have no id. Stable even if a ring is reversed or
    // re-indexed. A rare key collision must never merge two simulations.
    let key=h.id?'wing-'+h.id:featureKey('ring',h.ring)
    if(seen.has(key))key+='.'+i
    seen.add(key)
    const construction=constructionFor(h)
    buildings.push({id:'creator.'+scope+'.'+key,label:q.name||asset.pkg.name,kind:h.style||h.skin||h.wall,
      ring:toWorld(h.ring),holes:holes.map(toWorld),base:q.base,top:q.h,floors:q.floors,
      roof,generic,...hipRoof(q,world,asset.here),plant:roof?equipment(asset,h,q):[],lift,damage:true,doorDamage:o?.damage!==false,doors,authored,
      construction,windowRow:construction.windows.length?(edge,k)=>windowRow(h,edge,k):null,
      houseIndex:i,asset,shell:asset.group,clear,accessible,active:()=>!!asset.group.parent})
  }
  return buildings
}
