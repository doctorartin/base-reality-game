// node --import ./tools/malmo/headless.mjs tools/verify-streets.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {streetAt} from '../src/traffic.js'
import {curbParking} from '../src/street-parking.js'
import {load} from '../src/malmo/data.js'
import {xz,stops as southStops} from '../src/malmo/places.js'
import {bays} from '../src/malmo/parking.js'
import {navigation} from '../src/malmo/navigation.js'
import {crossingPaint,hardscape,segmentIndex} from '../src/malmo/paving.js'
import {getMap} from '../src/stockholm/model.js'
import {S,stops as northStops} from '../src/stockholm/places.js'
import {navigation as northNav} from '../src/stockholm/streets.js'
import {activity} from '../src/stockholm/life.js'
import {makeDistrict} from '../src/world-kits.js'
import {zones} from '../src/districts.js'
import {localZone} from '../src/world-atlas.js'
import {expansionLife} from '../src/expansion-life.js'

const {abs,hypot,sin,cos}=Math
const data=await load(),roads=segmentIndex(data),nav=navigation(data)
const malmo={data,roads,nav,group:new T.Group(),fleet:[]}
const north=(await getMap()).data
const stockholm={data:north,nav:northNav(north),group:new T.Group(),objects:[]}
const outside={malmo,stockholm,fleet:[],scene:new T.Group(),boxes:[],people:[]}
const bridge=streetAt(outside,84,25)
assert(abs(bridge.z-22.33)<.03&&abs(bridge.angle)<.01&&bridge.width>12)
assert.equal(streetAt(outside,-10000,5000),null)
assert.equal(streetAt({},S,S),null)
const [w,,[[x,z],[u,v]]]=north.lines.find(([w,,p])=>w>6&&hypot(p[1][0]-p[0][0],p[1][1]-p[0][1])>30)
const road=streetAt(outside,S+(x+u)/2,S+(z+v)/2)
assert.equal(road.width,w)
assert(abs((u-x)*sin(road.angle)+(v-z)*cos(road.angle))<.001)
console.log('PASS nearest driveable street and world tangent in both city frames')

// Inspect the real vertices, including the seam with an installed parcel.
const paint=crossingPaint(data.crossings)
assert(paint.length<data.crossings.length)
const p={x:0,z:0,w:6.5,a:0}
assert.equal(crossingPaint([p,{...p,x:.6},{...p,z:6.6}]).length,2)
const mat=new T.MeshBasicMaterial()
hardscape(malmo.group,data,{ink:mat,glass:mat,label:mat,leaf:mat,letter:()=>[0,0,1,1]},nav,roads)
const points=[]
malmo.group.traverse(o=>{
  if(!o.name.includes('Quays and carriageway'))return
  const pos=o.geometry.attributes.position
  for(let i=0;i<pos.count;i++){
    if(abs(pos.getY(i)-.029)>.0001)continue
    const [x,z]=xz(pos.getX(i),pos.getZ(i))
    if(x>99&&x<110&&z>13&&z<31)points.push([x,z])
  }
})
assert.equal(points.length,7*4,'One seven-stripe zebra at the bridge exit')
assert(points.every(([x,z])=>x>104.2&&x<107.9&&z>19.3&&z<25.7))
assert(Math.min(...points.map(p=>p[1]))<19.55&&Math.max(...points.map(p=>p[1]))>25.4)
const spec=localZone(zones.find(z=>z.id==='south'))
const d={finish:'ochre',roof:'flat',approach:'minX',floors:3,height:10,spacing:4,frontage:0}
const {scene}=makeDistrict({ring:spec.building,d},0,{},spec)
scene.updateMatrixWorld()
scene.traverse(o=>{
  if(!o.isMesh)return
  const box=new T.Box3().setFromObject(o)
  assert(!box.intersectsBox(new T.Box3(new T.Vector3(103,.01,19.5),new T.Vector3(107.9,.04,25.5))),
    'Riverfront parcel overlays the native crossing')
})
console.log('PASS one curb-to-curb crossing with the riverfront parcel attached')

const yes=()=>true,no=()=>false,place=()=>{}
const at=({spawn:[x,z]})=>({x,z,level:0})
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const install=(kind,q)=>{
  const m={kind,...q,home:{...q}}
  outside.fleet.push(m)
  return m
}
const curb=curbParking(malmo,false,install)
assert.equal(outside.fleet.length,3)
for(const m of outside.fleet){
  if(m.x<100)assert(m.z-28.98>2.2&&m.x>43&&m.x<58)
  for(const s of [-1.83,1.83])assert(nav.safe(m.x+s*sin(m.angle),m.z+s*cos(m.angle),0,.47))
}
for(const id of ['MMA-SUNDSPROMENADEN','MMA-SLOTTSMOLLAN']){
  const p=at(southStops.find(s=>s.id===id))
  assert(bays.some(([e,s,,type])=>{
    const [x,z]=xz(e,s)
    return type==='bike'&&distance({x,z},p)<8
  }))
}
function visit(curb,p,hidden=yes){
  for(let i=0;i<20;i++)curb.update(outside,p,.8,hidden,place)
}
const market=at(southStops.find(s=>s.id==='MMA-MARKNAD'))
visit(curb,market,no)
assert.equal(curb.pool.length,0,'A car appeared in view')
curb.reset()
outside.trafficPressure=2
visit(curb,market)
assert(curb.pool.length>=2&&curb.pool.length<=4)
const [{car:taken},{car:damaged}]=curb.pool
curb.update(outside,market,.03,yes,place,taken)
damaged.tyres=new Set([1])
outside.trafficPressure=0
for(const stop of southStops)visit(curb,at(stop))
assert(curb.pool.length<=10)
for(const m of [taken,damaged])assert.equal(distance(m,m.home),0)
assert(curb.pool.some(({car})=>distance(car,car.home)>150))
curb.reset()
assert(curb.pool.every(q=>!q.taken&&q.at===q.car.home))
console.log('PASS clear boarding, protected bikes, capped parking and retained taken or damaged cars')

// Feed the real Stockholm traffic allocator a small stand-in for mesh
// attachment. Recorded positions and route ownership are the outputs.
activity(stockholm,outside,{
  attachFleet(){},
  addTraffic(_,route){
    const {x,z,angle,length}=route,dir={x:cos(angle),z:-sin(angle)}
    outside.fleet.push({x,z,length:4.5,pilot:{},lane:{route,x,z,dir,length}})
  }
})
const {traffic}=stockholm,n=outside.fleet.length
const outer=at(northStops.find(s=>s.id==='STO-KATARINA'))
const moved=()=>traffic.pool.filter(m=>m.lane.route!==m.originalRun)
traffic.update(outer,2,no,place)
assert.equal(moved().length,0)
outside.trafficPressure=2
traffic.update(outer,2,yes,place)
assert.equal(moved().length,1)
outside.trafficPressure=0
traffic.update(outer,2,yes,place)
assert(moved().length>1&&moved().every(m=>distance(m,outer)<145&&m.lane.route.stock))
assert.equal(outside.fleet.length,n)
assert(!traffic.pool.some(m=>m.originalRun.bridge))
traffic.reset()
assert.equal(moved().length,0)
const capital=curbParking(stockholm,true,install)
visit(capital,at(northStops.find(s=>s.id==='STO-KUNGSHOLMEN')))
assert(capital.pool.length>0&&capital.pool.length<=7)
console.log('PASS Stockholm lends existing drivers to outer streets, protects bridge traffic and resets')

// Only eligible mapped streets can borrow expansion drivers. Existing
// native lanes cannot exhaust the separate, small expansion budget.
const town={fleet:Array.from({length:6},()=>({lane:{route:{city:true}}})),boxes:[],people:[]}
const populate=expansionLife(town)
function parcel(activity){
  const root=new T.Group()
  root.userData.streetLife={activity,alongX:true,s:1,edge:100,mid:100,
    roads:[[[0,0],[40,0]]],corners:[[-2,-3.3],[42,-3.3],[42,3.3],[-2,3.3]]}
  populate({center:[100,100]},root,[],{attachFleet(){},addTraffic(_,route){
    assert(route.expansion&&route.length>=25&&route.z>0)
    town.fleet.push({lane:{route}})
  }})
}
parcel('quiet')
town.trafficPressure=2
parcel('busy')
assert.equal(town.fleet.length,6)
town.trafficPressure=0
parcel('everyday')
parcel('busy')
parcel('busy')
assert.equal(town.fleet.length,8)
console.log('PASS separate expansion traffic budget, quiet streets and pressure limit')
