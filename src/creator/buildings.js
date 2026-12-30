// Authoritative city footprints and slots only. A map tile can suggest
// street detail but can never confer an interior or a landing.
import museum from '../shell-scope.json' with {type:'json'}
import central from '../centralplan-scope.json' with {type:'json'}
import {local,project,contains,mDist,selectionKey} from './site.js'
import {edgeDistance,localDoorSlot,maxLocalRooms} from './contract.js'
import {bounds2,rectLoop,signed,featureKey} from './contours.js'
const {abs,min,max,hypot}=Math
const cached=new WeakMap()
const covered=(q,[x,z],extra=0)=>x>=q.box[0]-extra&&z>=q.box[1]-extra&&x<=q.box[2]+extra&&z<=q.box[3]+extra
// The same identity is used by the offline street survey and the map.
// Numeric district IDs alone are not unique for multipart buildings.
export const entranceKey=(city,q)=>featureKey('facade.'+city,q.rings[0])
export const newEntrance=key=>key?.startsWith('facade.')
// Creator entrances belong to one checked street. Bind the actual mounted
// door, never a URL or a parsed slot string, to its parent and room index.
// The package and ownership info stay out of the door's serializable data.
const roomTargets=new WeakMap()
export const streetInterior=door=>roomTargets.get(door)
// In Play, the live door points to its verified parent. Outside a private
// preview the same choices are available on the saved street in Build.
// In either case derive doors from the checked package, never a URL.
export function streetRooms(pkg,place){
  const houses=pkg.street?.houses
  if(!houses?.length||!place||place.sample||place.study)return []
  const full=houses.reduce((n,h)=>n+(h.occupancy?.rooms?.length||0),0)>=maxLocalRooms
  const options=[]
  for(const [house,h] of houses.entries()){
    if(pkg.play?.shops?.some(s=>s.house===h.id))continue
    for(let entrance=0;entrance<(h.doors?.length||(h.entry?1:0));entrance++){
      if(!h.occupancy?.rooms?.some(r=>r.entrance===entrance))options.push({house,entrance,pkg,place,full})
    }
  }
  return options
}
export function bindStreetInteriors({site,pkg,place,street},trial){
  if(!street.doors?.length||trial)return
  const doors=new Map(street.doors.map(d=>[d.slot,d]))
  for(const room of streetRooms(pkg,place)){
    const door=doors.get(localDoorSlot(site,room.house,room.entrance))
    if(door)roomTargets.set(door,room)
  }
  return ()=>{for(const door of doors.values())roomTargets.delete(door)}
}
export function canBuildInterior(door){
  return !!door?.slot&&!door.district?.covered&&(door.placeRoof?roomTargets.has(door):
    newEntrance(door.slot)||/^(mma\.|city\.|malmo-c\.|MMA-(?:EBBAS-HUS|REACH-NEPTUNIGATAN-1)\.entry\.)/.test(door.slot))
}
export function interiorEdit({place,pkg,full},live){
  const id=place.draft?pkg.update?.id:place.id
  const current=id&&live.find(p=>p.id===id)
  if(!place.draft&&!place.own||id&&!current?.own)
    throw Error('Only the original street creator can update this interior.')
  if(current&&(current.rev!==(place.draft?pkg.update.revision:place.rev)||
      selectionKey(current.selection)!==selectionKey(pkg.selection)))
    throw Error('This street has changed. Open the latest version and select its door again.')
  if(full)throw Error('This street already has '+maxLocalRooms+' authored rooms. Existing rooms will stay in place.')
  return current||null
}
export function buildingIndex(atlas,context){
  const cities={},byDoor=new Map()
  if(!context)return {cities,byDoor}
  if(cached.has(context))return cached.get(context)
  for(const [city,c] of Object.entries(atlas.cities)){
    const all=cities[city]=[],byId=new Map()
    const add=(id,rings,label)=>{
      const q={city,id,rings,box:bounds2(rings[0]),area:abs(signed(rings[0])),label,doors:[]}
      q.ll=rings[0].map(p=>project(c.geo,p))
      byId.set(String(id),q);all.push(q)
      return q
    }
    for(const [type,,,rings,id] of context[city]?.solids||[])if(type==='house')add(id,rings)
    if(city==='malmo'){
      // Centralplan predates district IDs. Use its actual scope rings in
      // the original game frame. The 'station' collision strip on its own
      // represents only a section of the sheds.
      const native=ring=>ring.map(p=>local(c.game,p))
      central.buildings.forEach(({ringXZ},i)=>add('central-'+i,[native(ringXZ)],i===0?'Malmö C':''))
      add('museum',[native(museum.scope.footprintXZ)],museum.label)
      for(const row of museum.neighbors)add(row.id,[native(row.footprint)],'Snapperupsgatan')
      // Existing quay collision mass, bounded by the walk in quay-profile.
      add('exchange',[native(rectLoop([-26,37,55,73]))],'Börshuset')
    }
    const byWall=new Map(all.map(q=>[entranceKey(city,q),q]))
    for(const [key,d] of Object.entries(c.doors)){
      const [label,e,s]=d
      const p=[e,s],ll=project(c.geo,p)
      let house
      if(newEntrance(key))house=byWall.get(key)
      else if(key.startsWith('mma.'))house=byId.get(key.split('.')[1])
      else if(label===museum.label)house=byId.get('museum')
      else if(key.startsWith('city.')||key.startsWith('malmo-c.'))
        house=byId.get(label==='Börshuset'?'exchange':'central-0')
      else{
        let best=1.5
        const next=label==='Snapperupsgatan'?museum.neighbors.map(v=>byId.get(v.id)):all
        for(const q of next)if(covered(q,p,best)){
          const d=abs(edgeDistance(q.rings[0],...p))
          if(d<best){best=d;house=q}
        }
      }
      const door={label,selection:{kind:'interior',city,key},ll,data:d,house}
      byDoor.set(key,door)
      if(!house)continue
      if(!newEntrance(key))house.label ||= label
      house.doors.push(door)
    }
    all.sort((a,b)=>a.area-b.area)
  }
  cached.set(context,{cities,byDoor})
  return cached.get(context)
}
export function buildingAt(model,city,ll){
  const p=local(model.atlas.cities[city].geo,ll)
  return model.buildings?.cities[city]?.find(q=>covered(q,p)&&
    (contains(q.rings[0],p)||edgeDistance(q.rings[0],...p)>=-.012)&&
    !q.rings.slice(1).some(r=>contains(r,p)))
}
export function doorsAt(model,house,point){
  return (house?.doors||[]).filter(d=>model.openKeys.has(selectionKey(d.selection))).sort((a,b)=>
    mDist(a.ll,point)-mDist(b.ll,point)||a.selection.key.localeCompare(b.selection.key))
}
// Prefer the real walk-up on the selected face. These are candidates,
// never spawn authority. The game checks live collisions and level again.
export function walkUps(model,city,ll,house){
  const c=model.atlas.cities[city],p=local(c.geo,ll),goal=project(c.game,p),spots=[]
  if(house){
    for(const {data:[,,,x,z,nx,nz,,,lip]} of house.doors){
      const offset=2.2+lip
      spots.push([x+offset*nx,z+offset*nz])
    }
    const ring=house.rings[0],sign=Math.sign(signed(ring))
    for(const [i,[x,z]] of ring.entries()){
      const [u,v]=ring[(i+1)%ring.length],a=u-x,b=v-z,L=hypot(a,b)
      if(L<.62)continue
      const f=min(.92,max(.08,((p[0]-x)*a+(p[1]-z)*b)/(L*L)))
      spots.push(project(c.game,[x+f*a+sign*2.7*b/L,z+f*b-sign*2.7*a/L]))
    }
    spots.sort((a,b)=>hypot(a[0]-goal[0],a[1]-goal[1])-hypot(b[0]-goal[0],b[1]-goal[1]))
  }else spots.push(goal)
  return {city,goal,spots:spots.slice(0,20)}
}
