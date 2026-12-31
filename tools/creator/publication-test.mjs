// Throwaway D1 only. Optional BR_SAVED_PLAY points to a public /play
// response outside the repo. No network, release data or editing keys saved.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
import {setup} from './env.mjs'
import {api} from '../../worker/api.js'
import {siteFor,project} from '../../src/creator/site.js'
import {sampleSelections,template} from '../../src/creator/examples.js'
import {areaOf,checkPackage} from '../../src/creator/contract.js'
import {proximity} from '../../src/malmo/proximity.js'
import {indexedBlock,gridFor,frameFor,afterReadback} from '../../src/malmo/world-grid.js'
import {localPoint} from '../../src/exterior.js'
import {bearingAt} from '../../src/creator/player-marker.js'
import {ll,es} from '../../src/malmo/places.js'

{
  // Test the local gap after a successful readback, before any catalog I/O.
  // A new ID, a revision and a combined publication all use the same path.
  const row=(id,e,rev=1)=>indexedBlock({id,rev,mark:ll(e,3875),
    ring:[[e-20,3860],[e+20,3860],[e+20,3890],[e-20,3890]].map(p=>ll(...p))})
  const q=row('draft',104),old=row('a',100),b=row('b',900)
  q.meta.draft=true
  const original=[old,b,q,{...q,part:{}}],a=row('a',130,2),c=row('c',240)
  const point=e=>localPoint(ll(e,3875))
  for(const arrived of [[a],[a,c]]){
    const changed=afterReadback(original,arrived.map(t=>t.meta))
    assert.deepEqual(changed.map(t=>t.meta.id),[...arrived.map(t=>t.meta.id),'b'])
    assert(changed.every(t=>!t.part&&!t.meta.draft))
    assert.equal(changed.at(-1),b)
    const grid=gridFor(changed),nearest=proximity(changed)
    for(const {meta} of arrived){
      const xy=localPoint(meta.mark)
      assert.equal(grid(...xy).filter(v=>v.meta.id===meta.id).length,1)
      assert.equal(nearest(xy[0]+22,xy[1]).meta,meta)
    }
    assert.equal(nearest(...point(945)).meta,b.meta)
    assert.equal(old.meta.rev,1)
    assert.equal(q.meta.draft,true)
  }
  console.log('PASS verified locations immediately replace the local index, including revisions and multi-part footprints')
}
const {db,atlas,env,state,req}=setup()
const secret=()=>randomBytes(32).toString('hex')
const key=secret(),other=secret()
const size=()=>db.prepare('SELECT count(*) n FROM creator_versions').get().n
const seq=()=>db.prepare('SELECT coalesce(max(seq),0) n FROM map_revision').get().n
const saved=process.env.BR_SAVED_PLAY?JSON.parse(readFileSync(process.env.BR_SAVED_PLAY)):null
const body=saved?.package||template(siteFor(atlas,sampleSelections.husavik))
const pkg={package:body},site=siteFor(atlas,body.selection)
const endpoint=async (op,{user,data,right,rights=true,ip}={})=>{
  const r=req('creator/'+op,user,data)
  if(ip)r.headers.set('cf-connecting-ip',ip)
  if(right)r.headers.set('x-br-edit',right)
  if(right&&rights)r.headers.set('x-br-rights','confirmed')
  const res=await api(r,env,state)
  assert.match(res.headers.get('cache-control'),/no-store/)
  const json=await res.json(),str=JSON.stringify(json)
  assert(!str.includes(key)&&!str.includes(other)&&!str.includes(':guest:'))
  return [res.status,json]
}
async function check(status,...args){
  const [code,json]=await endpoint(...args)
  assert.equal(code,status,args[0]+' '+(json.error||''))
  return json
}
if(saved){
  const{place}=saved
  assert.equal(JSON.stringify(site.ring),JSON.stringify(place.ring))
  assert.equal(Math.round(areaOf(site.outline)),2563)
  assert.equal(checkPackage(body,site,false).repairs.length,0)
  const frame=frameFor(site),item=indexedBlock(place),bins=gridFor([item])
  for(const [i,p] of site.outline.entries()){
    const [x,z]=project(frame.game,p),[u,v]=localPoint(place.ring[i])
    assert(Math.hypot(x-u,z-v)<.012)
    for(const dir of [-500,500])assert(bins(x+dir,z).includes(item))
  }
  assert(!bins(item.x+1400,item.z).length)
  const [x,z]=localPoint(place.mark)
  for(const angle of [0,Math.PI/2,Math.PI,-Math.PI/2]){
    const a=bearingAt((x,z)=>ll(...es(x,z)),{x,z,angle})
    assert(Math.abs(a.ll[0]-place.mark[0])+Math.abs(a.ll[1]-place.mark[1])<1e-10)
    const b=bearingAt((x,z)=>ll(...es(x,z)),null,{x,z,angle:angle-Math.PI/2})
    assert(Math.abs(Math.cos(a.heading-b.heading)-1)<1e-6)
  }
  console.log('PASS saved Västkustvägen geometry, both approaches, bearing, exact outline and validation')
}
const start=seq()
assert.equal((await check(200,'catalog')).places.length,0)
await check(401,'publish',{data:pkg})
await check(400,'publish',{data:pkg,right:key,rights:false})
await check(403,'publish',{data:pkg,right:'123'})
await check(403,'reserve',{data:{},right:key})
await check(400,'publish',{data:{package:{}},right:key})
assert.equal(start,seq());assert.equal(size(),0)
const accepted=await check(200,'publish',{data:pkg,right:key})
const id=accepted.id,who='?id='+id
assert.equal(start+1,seq())
assert.equal(size(),1)
assert.equal((await check(200,'publish',{data:pkg,right:key})).id,id)
assert.equal(size(),1)
const list=await check(200,'catalog?since='+start)
assert.equal(list.seq,seq())
assert.equal(list.places.length,1)
const visible=list.places[0]
assert(visible.anonymous&&!visible.own&&!visible.by&&!visible.builder)
assert.deepEqual(visible.ring,site.ring)
assert.equal((await check(200,'catalog?since='+seq())).unchanged,true)
assert.deepEqual((await check(200,'play'+who)).package,checkPackage(body,site,false).package)
const stranger='elsewhere'
await check(409,'publish',{data:pkg,right:other})
await check(403,'history'+who,{user:stranger})
await check(403,'history'+who,{right:other})
await check(200,'history'+who,{right:key})
await check(403,'publish'+who,{data:{...pkg,revision:1},right:other})
await check(200,'notice',{right:key,data:{selection:site.selection,edit:id}})
const rev={revision:1,package:{...body,name:'Checked revision'}}
await check(200,'publish'+who,{right:key,data:rev})
await check(409,'publish'+who,{right:key,data:rev})
await check(200,'rollback'+who,{right:key,data:{revision:2,to:1}})
assert.equal(size(),3)
assert.equal(seq(),start+3)
console.log('PASS rights, signed-out publish, idempotent retry, atomic world revision, uncredited catalog, same-key revision, rollback, stale and foreign keys')
await check(200,'report'+who,{data:{reason:'Obstruction',rev:3}})
const hold={user:'curator',data:{hide:true}}
await check(403,'moderate'+who,{...hold,user:stranger})
await check(403,'moderate'+who,{...hold,right:key})
const before=seq()
await check(200,'moderate'+who,hold)
assert.equal(seq(),before+1)
assert.equal((await check(200,'catalog')).places.length,0)
await check(404,'play'+who)
await check(409,'publish',{data:pkg,right:other})
await check(409,'publish'+who,{right:key,data:{...rev,revision:3}})
await check(200,'moderate'+who,{user:'curator',data:{hide:false}})
assert.equal((await check(200,'play'+who)).place.rev,3)
assert.equal(seq(),before+2)
console.log('PASS owner-only moderation hides, protects the footprint, advances the map and restores all revisions')
const limited='192.0.2.3'
for(let n=0;n<12;n++)await check(400,'publish',{right:secret(),data:{},ip:limited})
await check(429,'publish',{right:secret(),data:{},ip:limited})
assert(!JSON.stringify(db.prepare('SELECT * FROM guest_limits').all()).includes(limited))
const now=seq()
db.exec('UPDATE guest_volume SET bytes=25165824')
await check(429,'publish'+who,{right:key,data:{...rev,revision:3},ip:'192.0.2.1'})
assert.equal(seq(),now);assert.equal(size(),3)
assert.equal(db.prepare('SELECT bytes FROM guest_volume').get().bytes,25165824)
assert(!db.prepare('SELECT count(*) n FROM builder_cards').get().n)
const buckets=()=>db.prepare('SELECT COUNT(*) n FROM guest_limits').get().n
const total=buckets()
db.exec("UPDATE guest_limits SET attempts=600 WHERE salt IS NOT NULL")
await check(429,'publish',{right:secret(),data:{},ip:'192.0.2.59'})
assert.equal(buckets(),total)
assert.equal(seq(),now)
console.log('PASS bounded daily counters, storage guard rollback, no profile, raw address or raw secret in responses')
