import * as T from 'three'
import {S} from '../stockholm/places.js'
import {busParts,copyVehicle} from '../malmo/parking.js'
import {approachCars} from '../malmo/region-boundary.js'
import {xz} from '../malmo/places.js'
import {cityRuns} from '../malmo/flow.js'
import {curbParking} from '../street-parking.js'
import {propContact} from '../creator/displacement.js'
import {touches} from '../creator/contract.js'
import {vehicleSizes} from './catalog.js'
import {watercraft} from './coast.js'
import {streetMarks} from './markings.js'
import {fleetMesh} from './garage.js'

const {cos,sin,abs,min,max,atan2,PI,hypot}=Math
const wheelers=new Set(['motorcycle','scooter','bicycle'])
export const boardName={compact:'Enter car',estate:'Enter car',sport:'Enter car',petrol:'Enter car',ev:'Enter car',
  police:'Drive police car',truck:'Drive truck',van:'Drive van',bus:'Board bus',motorcycle:'Ride motorcycle',
  scooter:'Ride scooter',bicycle:'Ride bike',forklift:'Drive forklift',speedboat:'Board speedboat',jetski:'Ride jet ski'}

export function vehicleFits(kind){
  if(!Object.hasOwn(vehicleSizes,kind))return null
  const [length,width,height]=vehicleSizes[kind]
  return {length,width,height,boat:watercraft(kind),bike:wheelers.has(kind),bus:kind==='bus',forklift:kind==='forklift'}
}

const busGraphics=new Map()
export function instantiate(kind,point,spec,fleet){
  const {x,z,angle,id}=point
  const wheel=spec.bike
  const seat=kind==='motorcycle'?.871:wheel?.85:.91
  const swatch=[...String(id)].reduce((k,v)=>(k*17+v.charCodeAt(0))%7,0)
  const mesh=spec.bus||kind==='bicycle'?new T.Group():fleetMesh(kind,swatch,streetMarks(point.place?.site))
  mesh.name=id;mesh.position.set(x,0,z);mesh.rotation.set(0,angle,0)
  const m={...point,...spec,mesh,kind,seat,wall:{x,z,h:spec.height},time:0}
  if(spec.bus||kind==='bicycle'){
    const source=fleet.find(q=>!q.kind&&!q.retired&&(spec.bus?q.bus:q.bike))
    if(!source)return null
    if(spec.bus)busParts(m,source,busGraphics)
    else copyVehicle(mesh,source.mesh)
  }
  if(!spec.bus)mesh.userData.vehicle={bike:wheel,proxy:m.wall}
  if(m.forklift)m.forks=mesh.getObjectByName('Hydraulic carriage')
  return m
}

// Keep awkward wheelbases, short two-wheelers and buses in the approved
// package shape. Reuse its signed edge and checked walkable geometry.
export function packageBlocked(m,x,z,c,s,impact){
  const asset=m.place
  if(!m.kind)return asset.carBlocked(x,z,c,s,impact)
  const [u,v]=asset.here(x,z),C=cos(asset.angle),S=sin(asset.angle)
  const a=c*C+s*S,b=s*C-c*S
  const cols=Math.ceil(m.length/.65),rows=Math.ceil(m.width/.57)
  const r=hypot(m.length/cols,m.width/rows)*.5
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const dx=m.length*((i+.5)/cols-.5),dz=m.width*((j+.5)/rows-.5)
    const U=u+a*dx+b*dz,V=v-b*dx+a*dz
    if(asset.citySolid?asset.citySolid(...asset.world(U,V),r,impact):asset.blocks.some(g=>touches(g,U,V,r)&&!propContact(g,impact)))return true
  }
  return false
}

export function startFleet(ride,asset,lists){
  const installed=[]
  const rows=asset.play?.vehicles||asset.pkg.play?.vehicles||[]
  function add(kind,q){
    const id=String(asset.place?.id||asset.pkg.id||asset.site.id)+'-'+q.id
    const m=ride.install(kind,{...q,id,place:asset},lists)
    if(m)installed.push(m)
    return m
  }
  for(const q of rows){
    if(watercraft(q.kind))continue
    const [x,z]=asset.world(q.x,q.z)
    add(q.kind,{id:q.id,x,z,angle:asset.angle+q.turn*PI/180})
  }
  const detachWater=ride.marina.creator(asset,add,rows)
  return ()=>{detachWater?.();for(const m of installed)ride.remove(m)}
}

// A few known pull-ins around the station. The fallback bays use the same
// driveable lines as traffic and validate against the current scene. No
// invisible vehicle can be obtained from a menu or an unbuilt road.
const base=[
  ['forklift',60,-26,-PI/2],['police',57,-13,-PI/2],['motorcycle',27.2,5.3,-PI/2],
  ['scooter',16.12,3.98,-PI/2],['estate',-79,-2,0],['van',47.6,-37.4,-PI/2],
  ['truck',63,-38,-PI/2],['compact',-62,15,PI]
]
const capital=[
  ['forklift',-390,90,-PI/2],['police',-183,62,-PI/2],['motorcycle',-131,58,PI/2],
  ['scooter',-122,-23,PI/2],['estate',-246,25,-PI/2],['van',-382,171,-PI/2],
  ['truck',-298,106,PI/2],['compact',149,77,-.367]
]
export function districtFleet(ride,city,stock,lists){
  const shift=stock?S:0
  let roads
  function* shoulders(){
    if(!stock){
      for(const q of cityRuns(city))if(q.length>25&&q.segment.w>6)yield q
    }else{
      for(const [w,,p] of city.data.lines){
        if(w<6.45)continue
        for(let i=1;i<p.length;i++){
          const [x,z]=p[i-1],[u,v]=p[i]
          if(hypot(u-x,v-z)>31)yield {x:x+S,z:z+S,angle:-atan2(v-z,u-x),segment:{w}}
        }
      }
    }
  }
  const install=(kind,q)=>ride.install(kind,{...q,stock},lists)
  for(const [kind,u,v,angle] of stock?capital:base){
    const x=u+shift,z=v+shift,id=(stock?'STO':'MMA')+'-street-'+kind
    let m=install(kind,{x,z,angle,id})
    if(!m){
      roads??=[...shoulders()]
      const d=q=>hypot(q.x-x,q.z-z)
      for(const q of roads.sort((a,b)=>d(a)-d(b)).slice(0,42)){
        const c=cos(q.angle),s=sin(q.angle)
        const offset=stock?q.segment.w*.5-.53:1.55
        const a=q.x+c*8+s*offset,b=q.z-s*8+c*offset
        m=install(kind,{x:a,z:b,angle:q.angle,id})
        if(m)break
      }
    }
    if(m&&stock)city.fleet.push(m)
  }
  ride.marina.native(city,stock,install)
  city.curb=curbParking(city,stock,install)
  if(!stock&&city.region&&!city.regionalCars){
    city.regionalCars=[]
    for(const {e,s,u,v,id} of approachCars()){
      const [x,z]=xz(e,s),[a,b]=xz(e+u,s+v)
      const car=install('compact',{id,x,z,angle:atan2(z-b,a-x)})
      if(car)city.regionalCars.push(car)
    }
  }
}

export function startPoint(ride,outside,kind,safe){
  const m=outside.fleet.find(v=>v.kind===kind&&!v.stock&&!v.place&&!v.lane)
  if(!m)return null
  const {x,z,angle}=m.home
  if(m.boat){
    const d=m.landing,yaw=atan2(d.x-x,d.z-z)
    return {x:d.x,z:d.z,yaw,angle:yaw+PI,pitch:atan2(1.11-m.basin.y,5.8)}
  }
  for(const side of [-1,1])for(const offset of [0,.38,-.46]){
    const f=side*(m.width*.5+.92),c=cos(angle),s=sin(angle)
    const u=x+f*s+offset*c,v=z+f*c-offset*s
    if(!safe(u,v)||outside.people.some(o=>hypot(o.x-u,o.z-v)<.84)||
       outside.boxes.some(b=>!b.broken&&abs(u-b.x)<b.w*.5+.38&&abs(v-b.z)<b.d*.5+.38))continue
    const yaw=atan2(u-x,v-z)
    return {x:u,z:v,pitch:m.bike?.247:.177,yaw,angle:yaw+PI}
  }
  return null
}

export function riderPose(p,m,blend){
  const stand=m.kind==='scooter',jet=m.kind==='jetski',helm=m.kind==='speedboat'
  const f=m.forklift?-.41:stand?-.119:helm?-.14:-.229
  const y=m.forklift?.221:stand?.185:jet?-.138:helm?-.02:0
  const w=helm?-.389:0
  p.g.position.x+=(cos(m.angle)*f+sin(m.angle)*w)*blend
  p.g.position.z+=(-sin(m.angle)*f+cos(m.angle)*w)*blend
  p.body.position.y+=(y+m.lift)*blend
  p.body.rotation.z=m.roll*blend
  p.trunk.rotation.x+=((stand?.103:jet?.343:m.kind==='motorcycle'?.42:.174)-p.trunk.rotation.x)*blend
  for(const l of p.limbs){
    const t=l.s*blend,mid=stand?-.46:helm||m.forklift?-1.35:-.872
    l.hip.rotation.set(interpolate(l.hip.rotation.x,mid+(stand?l.s*.359:0),blend),0,t*(jet?.369:stand?.088:.201))
    l.knee.rotation.x=interpolate(l.knee.rotation.x,stand?.536:helm||m.forklift?1.52:1.37,blend)
    if(l.foot)l.foot.rotation.x=interpolate(l.foot.rotation.x,stand?-.092:.059,blend)
    l.arm.rotation.set(interpolate(l.arm.rotation.x,stand?-.73:-.402,blend),0,t*.176)
    l.elbow.rotation.set(interpolate(l.elbow.rotation.x,stand?-.721:-1.19,blend),0,-t*.04)
    l.grip?.(blend*.84)
  }
}
function interpolate(a,b,t){return a+(b-a)*t}
export function swimPose(p){
  const t=p.t||0,turn=p.stride*.833,climb=p.climb
  if(climb){
    const beat=sin(climb.t*PI*8)
    for(const l of p.limbs){
      l.hip.rotation.x=-.562+beat*l.s*.449
      l.knee.rotation.x=.694-beat*l.s*.513
      l.arm.rotation.x=-1.944+beat*l.s*.505
      l.elbow.rotation.x=-.951
    }
    return
  }
  const kick=min(1,p.pace*1.52)
  const lean=.168+.904*kick
  p.body.rotation.x=lean
  p.body.position.z=-1.126*sin(lean)
  p.body.position.y=.044*sin(t*4.6)+1.187*(1-cos(lean))
  p.trunk.rotation.set(.042,.21*cos(turn)*kick,0)
  if(p.head)p.head.rotation.x=-lean*.87
  for(const l of p.limbs){
    const s=l.s,pull=.5+.5*s*cos(turn)
    l.hip.rotation.x=.046+s*.25*sin(2*turn)*kick
    l.knee.rotation.x=.31-s*.264*cos(2*turn)
    l.arm.rotation.set(-1.05-kick*1.619*pull,s*.28,s*(.949+.327*sin(t*3)-kick*.52))
    l.elbow.rotation.x=-.357-.554*(1-pull)
  }
}
