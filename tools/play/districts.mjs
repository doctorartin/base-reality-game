// Compile a sparse set of eligible entrances from the installed street
// navigation. No runtime city scans. Creator sites use the same floor test.
import '../malmo/headless.mjs'
import assert from 'node:assert/strict'
import {readFileSync as file,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Group,MeshBasicMaterial} from 'three'
import {makeStockholm} from '../../src/stockholm/model.js'
import {load} from '../../src/malmo/data.js'
import {navigation} from '../../src/malmo/navigation.js'
import {segmentIndex,kerbSigns,hardscape} from '../../src/malmo/paving.js'
import {install} from '../../src/malmo/sights.js'
import {populate} from '../../src/malmo/furniture.js'
import {malmoBuilding,stockholmBuilding,buildings} from '../../src/rooms/city.js'
import {floorPlan} from '../../src/rooms/level-plan.js'
import {assignPortals} from '../../src/rooms/facade.js'
import {fitCounter,shopAccess} from '../../src/play/counter-plan.js'
import {routes} from '../../src/play/routes.js'
import {PROPS,SHOPS,EQUIPMENT} from '../../src/play/catalog.js'
import {xz} from '../../src/malmo/places.js'
import {bays} from '../../src/malmo/parking.js'
import {pedestrians} from '../../src/malmo/life.js'
const cities=JSON.parse(gunzipSync(file('src/creator/registry.gz'))).cities
const {abs,hypot}=Math
const parked=bays.map(([x,z,a,type])=>[...xz(x,z),type==='bike'?1:type==='bus'?9:2.55])
const round=x=>+x.toFixed(5)
const data=await load(),g=new Group(),m=new MeshBasicMaterial()
const nav=navigation(data),roads=segmentIndex(data),mats={ink:m,glass:m,label:m,leaf:m,letter:()=>[0,0,1,1]}
kerbSigns(mats);hardscape(g,data,mats,nav,roads)
install(g,data,mats,nav);populate(data,nav,roads,mats)
const filename='src/play/districts.json',write=process.argv.includes('--write')
const seeds=JSON.parse(file(filename,'utf8'))
const qById=new Map(data.houses.map(q=>[q.id,q]))
if(write)for(const [slot,[label,,,x,z,nx,nz,width,height,lip,sill]] of Object.entries(cities.malmo.doors))if(slot.startsWith('mma.')){
  const q=qById.get(+slot.split('.')[1])
  if(q)(q.entries??=[]).push({slot,label,x,z,nx,nz,width,height,lip,sill})
}
// New eligibility elsewhere must not silently move a published shop or
// respawn cargo. Verify the installed locations against the game index and
// planner. Only the explicit --write operation selects new sites.
function check(name,source,clear){
  const bank=buildings(),{shops,world}=seeds[name]
  bank.register(cities)
  bank.bind(source,name==='stockholm')
  const gates=routes(name).flatMap(r=>r.points)
  const near=(a,b,d)=>hypot(a.x-b.x,a.z-b.z)<d
  assert.equal(shops.length,20)
  assert.equal(world.length,54)
  for(const kind of Object.keys(SHOPS))assert(shops.filter(s=>s.kind===kind).length>=2,name+' '+kind)
  for(const [i,s] of shops.entries()){
    const raw=bank.around(s.x,s.z).find(b=>b.id===s.id)
    assert(raw&&s.city===name&&SHOPS[s.kind],s.id)
    assert(!shops.slice(0,i).some(q=>q.id===s.id||near(q,s,i<4?85:218)),s.id)
    const b=assignPortals(raw,()=>false),d=b.doors.find(d=>d.slot===s.door.slot)
    assert(d&&!b.authored.length&&near(d,s.door,.001),s.id+' original door')
    assert(clear(s.x,s.z,.49)&&!gates.some(p=>near(p,d,6)),s.id+' street access')
    assert(near(s,{x:d.x+2.35*d.nx,z:d.z+2.35*d.nz},.001),s.id+' map position')
    const p=floorPlan(b)
    assert(p&&(b.floors===1||p.lift&&p.hatch),s.id+' circulation')
    assert(shopAccess(b,p,d)&&fitCounter(b,p,s.kind),s.id+' counter access')
  }
  for(const [i,o] of world.entries()){
    const prop=PROPS[o.kind],pad=prop?hypot(prop.w,prop.d)/2+.38:.49
    assert((prop||EQUIPMENT[o.kind])&&Number.isFinite(o.x+o.z+o.yaw),o.kind)
    // The generator measures spacing from a doorway approach, before
    // shifting the item along the street. Reconstruct that actual anchor.
    const doors=bank.around(o.x,o.z).flatMap(b=>assignPortals(b,()=>false).doors)
    const source=doors.find(d=>[-3.6,3.6,-5.7,5.7].some(a=>near(o,
      {x:d.x+1.25*d.nx+a*d.nz,z:d.z+1.25*d.nz-a*d.nx},.001)))
    assert(source&&abs(round(Math.atan2(source.nx,source.nz))-o.yaw)<.0001,name+' '+i+' '+o.kind+' anchor')
    const entry={x:source.x+2.35*source.nx,z:source.z+2.35*source.nz}
    assert(!world.slice(0,i).some(q=>near(q,entry,72))&&!gates.some(q=>near(q,o,5.7)),o.kind)
    assert(clear(o.x,o.z,pad)&&clear(o.x+Math.sin(o.yaw),o.z+Math.cos(o.yaw),.38),name+' '+o.kind+' access')
  }
  console.log('PASS',name,shops.length,'installed shop doors and counters,',world.length,'finds and cargo')
}
function select(name,buildings,clear,base){
  const shops=[],entries=[],world=[]
  const gates=routes(name).flatMap(r=>r.points)
  const dist=p=>hypot(p.x-base,p.z-base)
  const near=(a,b,d)=>hypot(a.x-b.x,a.z-b.z)<d
  const byNear=(a,b)=>dist(a)-dist(b)||a.id.localeCompare(b.id)
  const items=['toolkit','brick','paintball','bottle','grapple','bat','hose','bow','extinguisher','crowbar','shotgun','burst','pop']
  // Keep the immediate story openings, released interiors, protected
  // approaches and challenge gates free of new signs and cargo.
  for(const raw of buildings)if(raw&&raw.floors<24&&raw.ring.length<=40&&raw.doors.length){
    const b=assignPortals(raw,()=>false)
    if(!b.doors.length||b.authored.length)continue
    for(const d of b.doors){
      const x=d.x+2.35*d.nx,z=d.z+2.35*d.nz
      if(!clear(x,z,.49)||gates.some(p=>near(p,d,6)))continue
      entries.push({x,z,b,d,id:d.slot})
    }
  }
  entries.sort(byNear)
  const types=['equipment','cafe','arms','sports']
  for(const e of entries){
    if(shops.length>=20)break
    const {x,z,b,d}=e
    if(shops.some(q=>q.id===b.id||near(q,e,shops.length<4?85:218)))continue
    const kind=types[shops.length%types.length]
    const plan=floorPlan(b)
    if(!shopAccess(b,plan,d)||!fitCounter(b,plan,kind))continue
    const face={x:round(d.x),z:round(d.z),slot:d.slot}
    shops.push({city:name,id:b.id,kind,x:round(x),z:round(z),door:face})
  }
  // Alternate a single street prop with a loose item on each block.
  const kinds=['cart','football','barrier','bin','chair','vending','bench','sign','table','crate']
  for(const e of entries){
    if(world.length>=54)break
    const {d}=e
    if(world.some(o=>near(e,o,72)))continue
    const n=world.length>>1,prop=!(world.length%2)
    const kind=prop?kinds[n%kinds.length]:items[n%items.length]
    const pad=prop?hypot(PROPS[kind].w,PROPS[kind].d)/2+.38:.49
    for(const a of [-3.6,3.6,-5.7,5.7]){
      const x=d.x+1.25*d.nx+a*d.nz,z=d.z+1.25*d.nz-a*d.nx
      if(!clear(x,z,pad)||entries.some(q=>near(q.d,{x,z},2.1))||
        gates.some(p=>near(p,{x,z},5.7))||!clear(x+d.nx,z+d.nz,.38))continue
      world.push({kind,x:round(x),z:round(z),yaw:round(Math.atan2(d.nx,d.nz))})
      break
    }
  }
  for(const kind of Object.keys(SHOPS))assert(shops.filter(s=>s.kind===kind).length>=2,name+' '+kind)
  assert(world.length>=26)
  console.log(name,entries.length,'eligible addresses',shops.length,'shops',world.length,'finds and cargo',shops.slice(0,4))
  return {shops,world}
}
const south=(x,z,r)=>nav.safe(x,z,0,r)&&nav.ground(x,z)==null&&!parked.some(([u,v,d])=>hypot(x-u,z-v)<r+d)
const malmo=write?select('malmo',data.houses.map(q=>malmoBuilding({nav},q)),south,0):
  check('malmo',{nav,data,group:g},south)
const city=await makeStockholm()
const north=(x,z,r)=>city.nav.clear(x-8000,z-8000,0,r)&&
  !city.objects.some(q=>abs(q.floor||0)<1.9&&abs(x-q.x)<q.w*.5+r&&abs(z-q.z)<q.d*.5+r)
const stockholm=write?select('stockholm',city.data.buildings.map(q=>stockholmBuilding(city,q,cities.stockholm)),north,8000):
  check('stockholm',city,north)
// A cold jump start used to build full rigs on consecutive frames.
// The warm pool stays detached until a collision-tested route needs it.
const scene=new Group(),people=[]
const life=pedestrians({nav,roads},{scene,people,boxes:[]})
const warm=life.warm()
assert.equal(life.warm(),warm)
await warm
assert.equal(scene.children.length,0)
assert.equal(people.length,0)
for(const route of routes('malmo')){
  for(let i=0;i<32;i++)life.update(route,1/40)
  assert(people.length<=17)
  assert(scene.children.length===2*people.length)
  assert(people.every(p=>Number.isFinite(p.x+p.z)&&p.track?.length===2))
}
assert(people.length>=10)
console.log('PASS detached pedestrian pool and reuse on all Malmö starts',people.length)
if(write)writeFileSync(filename,JSON.stringify({malmo,stockholm})+'\n')
