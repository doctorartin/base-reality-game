// Read playable addresses from the same registry as the map and builder.
// Space is measured in world coordinates after applying each city's own
// transform. Rendering and navigation retain their original polygon objects.
import {travelEdge} from '../malmo/region-boundary.js'
import {xz,es,bearing} from '../malmo/places.js'
import {towerLanding,towerSection} from '../malmo/torso-profile.js'
import {inside,edgeDistance,level,collider} from '../stockholm/streets.js'
import {S} from '../stockholm/places.js'
import {featureKey} from '../creator/contours.js'
import {local} from '../creator/site.js'
import {creatorBuildings} from '../creator/occupancy.js'
import {entry} from '../entrances.js'
import {fitCounter,shopAccess} from '../play/counter-plan.js'
import districts from '../play/districts.json' with {type:'json'}
import {hipRoof,ridgeRoof} from './envelope.js'
import {legacyBuilding} from './legacy.js'
const {abs,min,max,floor}=Math
const transform=r=>r.map(([e,s])=>xz(e,s)),north=r=>r.map(([x,z])=>[x+S,z+S])
const atDoor=(p,k)=>[p.x+p.nx*k,p.z+p.nz*k]
const accessible=(clear,y)=>d=>clear(...atDoor(d,.72),y,.31)&&clear(...atDoor(d,-.83),y,.31)

// Keep published shop sites in place when a different stair orientation
// is needed to leave enough room for the original counter and aisle.
const shops=new Map(Object.values(districts).flatMap(d=>d.shops.map(s=>[s.id,s])))
function withShop(b){
  const site=shops.get(b.id)
  if(site)b.acceptPlan=(shell,p)=>{
    const d=shell.doors.find(d=>d.slot===site.door.slot)
    return !d||shell.authored?.length||shopAccess(shell,p,d)&&!!fitCounter(shell,p,site.kind)
  }
  return b
}

function tower(raw){
  const ring=transform(towerLanding())
  const sections=new Map()
  function section(i){
    if(!sections.has(i))sections.set(i,{ring:i===54?ring:transform(towerSection(190/54*i)),holes:[]})
    return sections.get(i)
  }
  return {...raw,base:.14,top:190.37,ring,section,roof:true,kind:'office',plant:[],lift:true,recess:3.1,
    doors:raw.doors.map(d=>({...d,height:Math.min(d.height||2.33,2.33),cutDepth:3.42})),plates:Array.from({length:8},(_,i)=>(i+1)*190/9)}
}
// Keep the station, museum, post complex and mill on their bespoke
// navigation. A custom street elevation by itself isn't an interior.
const special=new Set([880233,635202,443868,129561,422855,942193,429894,262828])
// Reserve the actual exterior arcade, even on a block with many separate
// wings. Malmö Live and Niagara use disjoint tower footprints instead of
// the parcel's maximum height. Hotel Garden has overlapping sky terraces.
function wings(q){
  if(q.towers&&!q.pass)return q.towers.map(t=>({poly:[t.ring],top:t.height,floors:t.levels}))
  if(q.pass)return q.pass.walls.map(poly=>({poly,top:q.h,floors:q.floors}))
  return [{poly:q.poly,top:q.h,floors:q.floors}]
}
const within=([ring,...holes],x,z)=>inside(ring,x,z)&&!holes.some(h=>inside(h,x,z))
function siblings(parts,wing){
  const adjacent=parts.filter(p=>p!==wing).map(({poly:[ring,...holes],top})=>{
    const hit=collider(ring)
    return (x,z,r,y)=>y<top&&hit(x,z,r)&&!holes.some(h=>inside(h,x,z))
  })
  return (x,z,y,r)=>{
    const [u,v]=es(x,z)
    return adjacent.some(hit=>hit(u,v,r,y))
  }
}
function towerPlant(q,wing){
  // Match roof housings in malmo/konsert.js.
  if(q.id===472750&&wing.top===21){
    const [x,z]=xz(-361.68,181.297)
    return [{x,z,w:17.95,d:25.49,h:2.66,angle:bearing-.109}]
  }
  if(q.id===915174&&wing.top===54.5){
    const [[a,b],[c,d]]=wing.poly[0].slice(10,12),angle=Math.atan2(b-d,c-a),w=Math.hypot(c-a,b-d)
    const [x,z]=xz(a+.45*(c-a)-8.332*Math.sin(angle),b+.45*(d-b)-8.332*Math.cos(angle))
    return [{x,z,w:w*.622+.194,d:7.6,h:2.52,angle:bearing+angle}]
  }
  return []
}
export function malmoBuilding(m,q,doors=q.entries||[],outside,part=0,parts=wings(q)){
  if(q.covered||q.base>.28||special.has(q.id)||!q.ring?.length)return
  if(q.old)return legacyBuilding(m,q,outside)
  if(q.pass&&q.towers||!parts[part])return
  const wing=parts[part],{poly,top}=wing
  const twist=q.id===449376
  const adjacent=parts.length>1&&siblings(parts,wing)
  if(adjacent)doors=doors.filter(d=>within(poly,...es(...atDoor(d,-.81))))
  const plant=towerPlant(q,wing),roof=!q.rise||!q.hip.length
  if(roof&&q.floors>=3&&!twist&&!q.towers){
    for(let j=0;j<min(3,q.front.length);j++){
      const u=q.x+j*3.1,v=q.z-j*2.7
      if(!inside(q.ring,u,v)||q.poly.slice(1).some(r=>inside(r,u,v)))continue
      const [x,z]=xz(u,v)
      plant.push({x,z,w:2.57,d:2.03,angle:bearing,h:1.13})
    }
  }
  const base=max(.086,q.base),floors=max(1,min(wing.floors,floor((top-base)/2.39)))
  // Points within a known-safe disc cannot touch the city limit. Only
  // test the full outline near its boundary or beyond the cached disc.
  const [u,v]=xz(q.x,q.z),margin=travelEdge(u,v)
  const clear=(x,z,y,r,top=y+1.74)=>(margin>=r+Math.hypot(x-u,z-v)||travelEdge(x,z)>=r)&&
    (y>1||abs(m.nav.ground?.(x,z)??0)<.24)&&!m.nav.solid(x,z,top,y+.13,r,q)&&
    !(adjacent&&adjacent(x,z,y,r))
  const survey=()=>doors.length?m.access?.landing({...doors[0],district:q},m):null
  const b={id:'malmo:'+q.id+(part?':wing.'+part:''),survey,label:q.name||doors[0]?.label||'Malmö',shell:m.group,
    ring:transform(poly[0]),holes:poly.slice(1).map(transform),base,top,floors,
    kind:q.style===5||q.style===6?'office':'stone',roof,plant,lift:floors>1,generic:true,
    balconySource:q,damage:true,doors,clear,active:()=>!q.covered,accessible:accessible(clear,base),
    ...(!twist&&hipRoof(q,xz,es))}
  return twist?tower(b):withShop(b)
}
function surveyed(city,registry,ring){
  if(!registry)return
  // The atlas stores millimetre precision in the unrotated city frame.
  const points=ring.map(p=>local(registry.game,p).map(v=>+v.toFixed(3)))
  const slot=featureKey('facade.'+city,points),row=registry.doors[slot]
  if(!row)return
  const [label,,,x,z,nx,nz,width,height,lip,sill]=row
  return {...entry(label,x,z,nx,nz,width,height,lip,sill),slot,synthetic:true,generated:true,packageDoor:true}
}
export function stockholmBuilding(city,q,registry){
  const shape=q.interiorEnvelope
  if(!shape||q.lo!==0)return
  const ring=north(q.poly[0])
  const d=surveyed('stockholm',registry,ring)
  const {top,floors,modern,flat,unit}=shape
  const ridge=shape.ridge&&{...shape.ridge,x:shape.ridge.x+S,z:shape.ridge.z+S}
  const base=.055
  const margin=(x,z)=>edgeDistance(x-S,z-S)
  // Use the rotated playable rectangle as a cheap placement constraint
  // on clipped blocks. Keep normal route and obstacle checks afterwards.
  const clipped=ring.some(p=>margin(...p)<.345)&&ring.some(p=>margin(...p)>=.345)
  const clear=(x,z,y,r,top=y+1.75)=>margin(x,z)>=r&&!city.nav.solid(x-S,z-S,top,y+.13,r,q.poly)&&
    (y>1||abs(level(x-S,z-S,0))<=.21&&!city.tram?.blocks(x-S,z-S,r))
  const plant=unit?[{...unit,x:unit.x+S,z:unit.z+S,angle:0}]:[]
  if(ridge?.stack)plant.push({x:ridge.x,z:ridge.z,w:1.07,d:.88,h:2.6,angle:0})
  // Multipart city data can use the same integer. Footprint identity
  // remains stable across changes to door placement and room ownership.
  return withShop({id:featureKey('stockholm.'+q.id,ring),label:d?.label||'Stockholm',doors:d?[d]:[],plant,ridge,
    kind:modern?'office':'stone',roof:flat,lift:floors>1,base,top,floors,generic:true,...ridgeRoof(ring,top,ridge),
    clear,boundary:clipped?margin:null,accessible:accessible(clear,base),damage:true,ring,holes:q.poly.slice(1).map(north),
    active:()=>true,shell:city.group})
}

// Index boxes once. Plans, local collision and panels are created near
// the actor only. Do not iterate the whole world's doors on each frame.
const cell=v=>floor(v/29)
const key=(x,z)=>x+z*1048576
export function buildings(outside){
  const cells=new Map(),installed=new WeakSet()
  let atlas,revision=0
  const doorsById=new Map(),alternate=new Map()
  function register(cities){
    atlas=cities;revision++
    doorsById.clear();alternate.clear()
    // A tile's detailed mesh may not have streamed in yet. Resolve the
    // same surveyed slots for distant contacts, before q.entries exists.
    const returns=[]
    for(const [slot,[label,,,x,z,nx,nz,width,height,lip,sill]] of Object.entries(cities.malmo?.doors||{})){
      const d={...entry(label,x,z,nx,nz,width,height,lip,sill),slot,packageDoor:true}
      if(slot.startsWith('MMA-EBBAS-HUS.entry.')&&label==='Rundelen')returns.push(d)
      if(!slot.startsWith('mma.'))continue
      const id=+slot.split('.')[1]
      if(!doorsById.has(id))doorsById.set(id,[])
      doorsById.get(id).push(d)
    }
    // The bundled Rundelen targets were retained when those background
    // walls became full city blocks. They still address the same leaves.
    for(const [id,doors] of doorsById){
      const twins=returns.filter(d=>doors.some(p=>abs(d.x-p.x)+abs(d.z-p.z)<.15&&d.nx*p.nx+d.nz*p.nz>.99))
      if(twins.length)alternate.set(id,twins)
    }
  }
  function add(ring,make,owner,house){
    let l=Infinity,r=-l,t=l,b=-l
    for(const [x,z] of ring){l=min(l,x);r=max(r,x);t=min(t,z);b=max(b,z)}
    const row={l,r,t,bottom:b,make,owner,house,keys:[]}
    for(let i=cell(l-32);i<=cell(r+32);i++)for(let j=cell(t-32);j<=cell(b+32);j++){
      const k=key(i,j)
      if(!cells.has(k))cells.set(k,new Set())
      cells.get(k).add(row)
      if(owner)row.keys.push(k)
    }
    return row
  }
  function bind(city,northern=false){
    if(installed.has(city))return
    installed.add(city)
    for(const q of northern?city.data.buildings:city.data.houses){
      if(northern){
        if(!q.interiorEnvelope||q.lo!==0)continue
        add(north(q.poly[0]),()=>stockholmBuilding(city,q,atlas?.stockholm))
      }else{
        if(!q.ring||special.has(q.id))continue
        const parts=wings(q)
        for(const [part,{poly}] of parts.entries())add(transform(poly[0]),()=>{
          let doors=q.entries?.length?q.entries:doorsById.get(q.id)
          if(!doors?.length&&atlas){
            const d=surveyed('malmo',atlas.malmo,transform(q.ring))
            if(d)doors=[d]
          }
          if(alternate.has(q.id))doors=[...doors||[],...alternate.get(q.id)]
          return malmoBuilding(city,q,doors,outside,part,parts)
        },null,q)
      }
    }
    revision++
  }
  function attach(asset){
    const rows=creatorBuildings(asset).map(b=>add(b.ring,()=>b,asset))
    revision++
    return ()=>{
      for(const row of rows)for(const k of row.keys){
        const bin=cells.get(k)
        bin.delete(row)
        if(!bin.size)cells.delete(k)
      }
      revision++
    }
  }
  function around(x,z,asset){
    const list=[]
    for(const row of cells.get(key(cell(x),cell(z)))||[]){
      // The selected polygon may change between the approach, hinge and
      // first indoor step. Only share doors in the same mounted world.
      if(row.owner&&row.owner!==asset){
        if(row.owner.regional?asset?.site?.kind==='area'&&!asset.regional:
          !asset?.clearance||asset.clearance!==row.owner.clearance)continue
      }else if(!row.owner&&asset?.site?.kind==='area'&&!asset.regional)continue
      if(x<row.l-31||x>row.r+31||z<row.t-31||z>row.bottom+31)continue
      // A late catalog or a newly resident tile can fill an empty
      // address. Never retain a provisional doorless result indefinitely.
      if(row.atlas!==atlas||row.entries!==row.house?.entries){
        row.atlas=atlas;row.entries=row.house?.entries;row.b=null
      }
      const b=row.b??=row.make()
      if(b?.active())list.push(b)
    }
    return list
  }
  return {bind,attach,around,register,get revision(){return revision}}
}
