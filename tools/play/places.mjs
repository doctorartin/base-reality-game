// The same data through the browser checker, bundled kit and real publication
// API over a disposable SQLite DB. No write to a live shared map.
import assert from 'node:assert/strict'
import {setup} from '../creator/env.mjs'
import {portable} from '../creator/portable.mjs'
import {siteFor} from '../../src/creator/site.js'
import {checkPackage,houseBox,touches} from '../../src/creator/contract.js'
import {sampleSelections,waterfront} from '../../src/creator/examples.js'
import {nativePlan} from '../../src/creator/native-plan.js'
import {beginRun,record,sample,separation} from '../../src/play/rules.js'
import {writeFileSync} from 'node:fs'

const {atlas,send,db}=setup(),owner='one',friend='11111111-2222-3333-4444-555555555555'
const ok=async p=>{const [status,v]=await p;assert.equal(status,200,JSON.stringify(v));return v}
const site=siteFor(atlas,{...sampleSelections.husavik,lon:-17.34597,size:120})
const pkg=nativePlan(site,{},'Quayside · local practice')
waterfront(pkg)
const check=p=>checkPackage(p,site,false).play
const {checkPackage:offline}=await import('data:text/javascript;base64,'+Buffer.from(portable).toString('base64'))
// New kits opt into exploration without generated challenges, and keep the
// optional courier route on this documented stretch of quay.
const currentKit=check(pkg)
assert.deepEqual(offline(pkg,site,false).play,currentKit)
assert.equal(currentKit.items[0].kind,'toolkit')
assert.deepEqual(currentKit.routes.map(r=>[r.kind,r.source]),[['delivery','courier']])
// Exercise the exact V66 example through import, publication, scoring and
// revision. Old authored grapple equipment and generated routes still work.
delete pkg.play.autoActivities
pkg.play.items[0]={id:'hook',kind:'grapple',x:-1,z:1}
const play=check(pkg)
assert.deepEqual(offline(pkg,site,false).play,play)
assert.equal(play.shops[0].kind,'equipment')
assert.equal(play.items[0].kind,'grapple')
assert.equal(play.props[0].kind,'football')
assert.equal(play.vehicles[1].kind,'jetski')
const delivery=play.routes.find(o=>o.kind==='delivery')
assert.equal(delivery.source,'courier')
assert.ok(play.routes.some(o=>o.auto))
const auto=structuredClone(pkg)
delete auto.play
const generated=check(auto)
assert.deepEqual(generated,offline(auto,site,false).play)
for(const obj of [...generated.props,...generated.items]){
  assert(!auto.street.houses.some(h=>touches(houseBox(h,0),obj.x,obj.z,4.87)),
    obj.kind+' would take focus on the approach to a breakable wall')
}
assert.ok(generated.vehicles.some(q=>q.kind==='jetski'&&q.access))
assert.ok(generated.vehicles.some(q=>q.kind!=='jetski'&&q.access))
for(const key of ['shops','props','items','routes'])assert.ok(generated[key].some(q=>q.auto),key)
if(process.env.PLAY_SAVE){
  for(const [key,file] of [['waterfront',pkg],['automatic',auto]])
    writeFileSync(process.env.PLAY_SAVE+'/'+key+'.br.json',JSON.stringify(file))
}
const unsuitable=structuredClone(pkg)
delete unsuitable.play
unsuitable.street.houses=[]
unsuitable.street.lanes=[]
unsuitable.street.patches=[{surface:'water',ring:[[-8,-8],[-4,-8],[-4,-4],[-8,-4]]}]
unsuitable.play={version:1,items:[{id:'stick',kind:'bat',x:-3,z:2}]}
const quiet=check(unsuitable)
assert.equal(quiet.routes.length+quiet.vehicles.length+quiet.shops.length,0)
assert.ok(quiet.diagnostics.some(x=>x.startsWith('auto-berth')))
assert.ok(quiet.diagnostics.some(x=>x.startsWith('auto-drive')))
console.log('PASS explicit overrides, automatic',generated.routes.map(o=>o.kind),'+ land, water, shop, prop and equipment. Safe omission on empty ground.')
await ok(send('profile',owner,{handle:'HarbourTester',color:'mint'}))
const publish=p=>send('creator/publish',owner,{package:p})
for(const change of [
  p=>p.vehicles[0].kind='aircraft',p=>p.vehicles[1].z=-34,p=>p.vehicles[0].turn=90,
  p=>p.shops[0].entrance=27,p=>p.shops[0].price=0,p=>p.items[0].id='auto-drive',
  p=>p.props[0].id='hook',p=>p.props[0].x=74,p=>p.items[0].z=15,p=>p.vehicles[0].x=-58,
  p=>p.activities[0].points[1][1]=18,p=>p.activities[0].points[0][1]=2,p=>p.activities[0].reward=20000,
  p=>p.items[0].kind='constructor',p=>p.shops[0].code='bad',p=>p.props.push(...Array(13).fill(p.props[0]))
]){
  const o=structuredClone(pkg)
  change(o.play)
  assert.throws(()=>check(o),String(change))
  assert.throws(()=>offline(o,site,false),String(change))
  assert.equal((await publish(o))[0],400,String(change))
}
const {id}=await ok(publish(pkg))
const reopen=async id=>ok(send('creator/play?id='+id,null))
assert.deepEqual((await reopen(id)).package,pkg)
const catalog=await ok(send('creator/catalog',null))
assert.ok(catalog.places.find(a=>a.id===id).play.some(row=>row.id===delivery.id))
const ref={city:'creator',route:delivery.id,place:id,version:delivery.version}
const {ticket}=await ok(send('play/start',owner,ref))
const run=beginRun(delivery)
let time=0,last=delivery
const sampleAt=(t,q)=>assert.ok(record(run,sample(t,q)),run.fail)
sampleAt(time,last)
for(const p of delivery.points.slice(1)){
  const steps=Math.ceil(separation(last,p)/2)
  for(let n=1;n<=steps&&!run.result;n++)sampleAt(time+=350,{x:last.x+(p.x-last.x)*n/steps,z:last.z+(p.z-last.z)*n/steps})
  if(p.action==='drop')for(let j=0;j<2&&!run.result;j++)sampleAt(time+=350,p)
  last=p
}
assert.ok(run.result)
db.prepare('UPDATE play_attempt SET started=started-? WHERE ticket=?').run(time,ticket)
const receipt=await ok(send('play/finish',owner,{...ref,ticket,events:run.events}))
assert.ok(receipt.reward>0&&receipt.verified)
const challenge=()=>send('play/invite?id='+receipt.share,null,undefined,friend)
assert.equal((await ok(challenge())).place,id)
const update=p=>send('creator/publish?id='+id,owner,{package:p,revision:p.update.revision})
const next=structuredClone(pkg)
next.update={id,revision:1}
next.street.houses[0].wall='lime'
await ok(update(next))
assert.equal((await ok(challenge())).score,receipt.score)
assert.equal((await ok(send('play/start',null,ref,friend))).best,null)
next.update.revision=2
delete next.play
await ok(update(next))
assert.equal((await challenge())[0],404)
assert.equal((await send('play/start',null,ref,friend))[0],404)
const loaded=await reopen(id)
assert.deepEqual(check(loaded.package),generated)
const current=generated.routes[0]
await ok(send('play/start',null,{...ref,route:current.id},friend))
console.log('PASS isolated publication, rejection parity, checked payout, signed-out invite, compatible update, stale course refusal and new auto-generated run.')
