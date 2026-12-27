// Sample ordinary streets from the game, using the same headless scene
// setup as coverage.mjs. Intentionally omit the room index. Every exterior
// should still accept contact and recover its original hit point on Reset.
import * as T from 'three'
import assert from 'node:assert/strict'
import {Batch} from '../../src/stockholm/geometry.js'
import {load} from '../../src/malmo/data.js'
import {navigation} from '../../src/malmo/navigation.js'
import {segmentIndex,kerbSigns,hardscape} from '../../src/malmo/paving.js'
import {collectSights} from '../../src/malmo/sights.js'
import {populate} from '../../src/malmo/furniture.js'
import {prepareHouses,paintHouse} from '../../src/malmo/facades.js'
import {entrances} from '../../src/malmo/access.js'
import {edge,xz,bearing,scale} from '../../src/malmo/places.js'
import {batchItems} from '../../src/malmo/items.js'
import {S} from '../../src/stockholm/places.js'
import {makeStockholm} from '../../src/stockholm/model.js'
import {edges} from '../../src/rooms/facade.js'
import {surfaces} from '../../src/rooms/surfaces.js'
import {contacts} from '../../src/rooms/contacts.js'

function sweep(root,polys,label,shift=0){
 const scene=new T.Scene()
 scene.add(root)
 scene.updateMatrixWorld(true)
 const player={x:0,z:0,level:0,g:new T.Group()}
 const outside={scene,people:[]},cuts=surfaces(scene)
 const a=contacts(outside,player,cuts,new Map(),{around:()=>[]},()=>null,()=>null)
 const out={sample:polys.length,matched:0,glass:0,wall:0,restored:0},miss=[]
 for(const [idx,{ring,id}] of polys.entries()){
  let found
  for(const s of edges({ring}).sort((u,v)=>v.w-u.w).slice(0,4)){
   if(s.w<1.6)continue
   const eye=new T.Vector3((s.a[0]+s.b[0])/2+s.nx*1.72,idx%2?4.7:1.55,(s.a[1]+s.b[1])/2+s.nz*1.72)
   const d=new T.Vector3(-s.nx,0,-s.nz)
   eye.x+=s.dx*shift;eye.z+=s.dz*shift
   let h
   for(const y of [eye.y,1.38,2.4]){
    eye.y=y
    h=a.trace(eye,d,2.38)
    if(h?.face)break
   }
   if(!h?.face)continue
   found=true
   out.matched++
   out[h.face.glass?'glass':'wall']++
   const report=a.effect(h,idx%2?'car':'puff')
   assert(report?.broken && !report.open, id+' did not break locally')
   // A second ray can meet the interior or another building. It must
   // never hit a new cap or the skin removed by this impact.
   const after=a.trace(eye,d,h.distance+3.1)
   assert(!after||!after.sealed&&after.distance>h.distance+.035,id+' centre remains closed '+JSON.stringify([h.distance,after?.distance,after?.sealed]))
   a.reset();cuts.reset()
   const restored=a.trace(eye,d,2.38)
   assert(restored?.face&&Math.abs(h.distance-restored.distance)<.00001)
   out.restored++
   break
  }
  if(!found)miss.push(id)
 }
 assert.equal(out.matched,out.sample,label+' missed '+miss.join(', '))
 assert.equal(out.restored,out.sample)
 assert(out.glass&&out.wall)
 console.log('PASS',label,'without the interior index',out)
}
function sample(set){
 console.log('Sampling 18 of', set.length)
 return Array.from({length:18},(_,i)=>set[Math.floor((i+.31)*set.length/18)])
}
{
 const {data,group}=await makeStockholm()
 const homes=sample(data.buildings.filter(b=>b.interiorEnvelope&&b.lo===0&&b.poly[0].length>=4))
 sweep(group,homes.map(q=>({id:q.id,ring:q.poly[0].map(([x,z])=>[x+S,z+S])})),'Stockholm')
}
{
 const data=await load(),nav=navigation(data),roads=segmentIndex(data),mats={city:'Malmö',letter(){return [0,0,1,1]}}
 // Batch keeps tile IDs when it sees the city shader hook.
 mats.ink=new T.MeshBasicMaterial({side:T.DoubleSide});mats.ink.onBeforeCompile=()=>{}
 mats.glass=mats.leaf=mats.label=new T.MeshBasicMaterial({side:T.DoubleSide})
 kerbSigns(mats)
 hardscape(new T.Group(),data,mats,nav,roads)
 const anchors=collectSights(data,nav)
 populate(data,nav,roads,mats);prepareHouses(data,mats)
 const access=entrances(nav,roads)
 for(const {q,build} of anchors)access.visit(new Batch(mats),q,build,true)
 const homes=sample(data.houses.filter(q=>!q.old&&!q.custom&&q.ring&&q.base<.58&&q.h>2.1&&edge(...xz(q.x,q.z))>.01))
 const group=new T.Group()
 group.position.set(-15,0,25);group.rotation.y=bearing;group.scale.set(scale,1,scale)
 group.name='Malmö · sammanhängande stad'
 for(const q of homes){
   const b=new Batch(mats),g=new T.Group()
   access.visit(b,q,paintHouse,true)
   const bind=batchItems(b,{props:[]},true)
   b.finish(g,'Street detail')
   bind(g)
   group.add(g)
 }
 sweep(group,homes.map(q=>({id:q.id,ring:q.ring.map(v=>xz(...v))})),'Malmö',.37)
}
