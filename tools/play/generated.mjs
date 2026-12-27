// node --import ./tools/malmo/headless.mjs tools/play/generated.mjs
// Test placement only. run.mjs drives and traverses an imported place.
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {area} from './area.mjs'
import {creatorRoutes} from '../../src/play/creator-routes.js'
import {driving} from '../../src/play/rules.js'

const split=[[0,60,0,30,7],[0,0,0,30,7],[0,0,0,-30,7],[0,-60,0,-30,7]]
const source=area(new Scene(),{lanes:split})
const {site,pkg,blocks}=source
function plan({activities,street,place,extra=[],name='Example',id='qa'}={}){
  const diagnostics=[]
  const list=creatorRoutes({id,site:{...site,...place},pkg:{...pkg,name,street:{...pkg.street,...street},play:{activities}},
    blocks:[...blocks,...extra],diagnose:(id,message)=>diagnostics.push([id,message])})
  return {list,diagnostics,drive:list.find(q=>driving(q.kind)),walk:list.find(q=>!driving(q.kind))}
}
const linked=plan()
assert.equal(linked.drive?.kind,'race')
assert.equal(linked.walk?.kind,'hunt')
assert.equal(linked.drive.metres,109)
assert.equal(linked.drive.id,source.play.routes.find(q=>q.kind==='race')?.id)
assert.ok(linked.list.every(q=>q.auto&&q.place==='qa'&&q.version===1&&q.city==='creator'))
const ids=opts=>plan(opts).list.map(q=>q.id)
assert.deepEqual(ids({name:'New sign',id:'published'}),ids())
assert.notDeepEqual(ids({place:{mark:[10,55]}}),ids())

// Moving from a surveyed seam, an inset yard, or a gap in a lane cannot
// silently extend the authorized route. The middle of each segment counts.
for(const opts of [
  {street:{paving:['road','cobble','road','road']}},
  {street:{lanes:[split[0],split[1],split[3]]}},
  {extra:[{id:'wall',x:0,z:13,w:30,d:1}]},
  {extra:[{id:'parked',x:.9,z:22,w:2,d:4.7}]},
  {extra:[{id:'pond',x:0,z:-22,w:9,d:9}]},
  {place:{reserve:[[-8,14,8,16,'old seam']]}},
  {place:{outline:[[-60,-60],[60,-60],[60,14],[-15,14],[-15,16],[60,16],[60,60],[-60,60]]}}
]){
  const {drive,diagnostics}=plan(opts)
  assert.ok(!drive,JSON.stringify(opts))
  assert.ok(diagnostics.some(([id,msg])=>id==='auto-drive'&&msg.includes('road')))
}
const small=area(new Scene(),{size:36})
assert.equal(small.play.routes.length,1)
assert.ok(!driving(small.play.routes[0].kind))
const useless=plan({street:{lanes:[],houses:[]}})
assert.equal(useless.list.length,0)
assert.deepEqual(useless.diagnostics.map(p=>p[0]),['auto-drive','auto-walk'])
const island=plan({extra:[{x:0,z:-5,w:120,d:116},{x:32,z:56,w:56,d:8},{x:-32,z:56,w:56,d:8}]})
assert.equal(island.list.length,0)
assert.equal(island.diagnostics.length,2)

// Explicit compatible routes take precedence, still get the shared course
// template and never bypass collision, length, lane or approach validation.
for(const kind of ['race','delivery','stunt','parkour','contract','hunt','escape']){
  const points=kind==='stunt'?[[0,51],[0,-51]]:[[0,51],[0,17],[0,-17],[0,-51]]
  const {list}=plan({activities:[{id:'custom',kind,points}]})
  assert.equal(list[0].source,'custom')
  assert.equal(list[0].kind,kind)
  assert.equal(list[0].auto,false)
  assert.equal(list.filter(q=>driving(q.kind)===driving(kind)).length,1)
}
for(const [kind,points] of [
  ['race',[[0,40],[0,4]]],['delivery',[[0,52],[6,-45]]],['stunt',[[0,50],[0,5],[0,-50]]],
  ['parkour',[[0,0],[0,38]]],['hunt',[[0,0],[0,8],[0,18],[0,0]]],['contract',[[0,20],[120,-20]]],
  ['escape',[[20,42],[20,-42]]]
]){
  const {list,diagnostics}=plan({activities:[{id:'bad',kind,points}]})
  assert.ok(!list.some(q=>q.source==='bad'),kind)
  assert.ok(diagnostics.some(([id,msg])=>id==='bad'&&msg.length>16),kind)
}
console.log('PASS imported split streets, 7 explicit templates, stable IDs, gap, water, barrier, footprint, seam and sparse omissions')
