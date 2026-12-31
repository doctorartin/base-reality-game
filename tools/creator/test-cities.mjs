// SQLite/R2 fixtures only. The grid exercises competition and integrity. It is
// never distributed as a proposed map, a real-world survey or a publication.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync as file} from 'node:fs'
import {setup} from './env.mjs'
import {cityIndex} from '../../src/creator/city-index.js'
import {cityFormat,checkCityPackage} from '../../src/creator/city-contract.js'
import {siteFor,blockSelection} from '../../src/creator/site.js'
import {nativePlan} from '../../src/creator/native-plan.js'
// Migrate populated pre-expansion tables using the same single-statement
// boundaries as the deployment reader. Old IDs, balance and revisions survive.
{
  const old=new DatabaseSync(':memory:')
  const run=tag=>{
    for(const sql of file('drizzle/'+tag+'.sql','utf8').split('--> statement-breakpoint'))
      if(sql.trim())old.prepare(sql).run()
  }
  for(const entry of JSON.parse(file('drizzle/meta/_journal.json')).entries){
    if(entry.tag==='0005_city')break
    run(entry.tag)
  }
  old.exec(`INSERT INTO profiles VALUES('existing','OldName','blue',42);
    INSERT INTO play_wallet(uid,revision,cash,karma,updated) VALUES('existing',8,456,-2,111);
    INSERT INTO places VALUES('legacy','District','existing','saved.zip',10,'verified',42);
    INSERT INTO creator_versions VALUES('build',1,'existing',42,'area','{}','{}',0)`)
  const keys=['profiles','places','creator_versions','map_revision','play_wallet']
  const values=()=>keys.map(key=>old.prepare('SELECT * FROM '+key).all())
  const before=values()
  run('0005_city')
  assert.deepEqual(values(),before)
  assert.match(old.prepare("SELECT public_id FROM builder_cards WHERE uid='existing'").get().public_id,/^[a-f0-9]{32}$/)
  old.close()
  console.log('PASS additive migration preserves existing profile, wallet, legacy place and build revision')
}
const {db,atlas,send,state,env}=setup()
state.atlas.cityIndex=file('src/creator/cities.gz').toString('base64')
const index=await cityIndex(state.atlas)
const {id:city,ll}=index.find(c=>c.name==='Tampere'&&c.country==='Finland')
const maker='authenticated-builder',other='authenticated-neighbour'
let time=Date.now()
const real=Date.now
Date.now=()=>time
async function ask(expected,op,user,body){
  const [status,data]=await send('creator/'+op,user,body)
  assert.equal(status,expected,op+' '+JSON.stringify(data).slice(0,200))
  return data
}
const claim={city}
// The original release proof works without an owner request. A handle
// collision alone must never confer the original credits.
{
  const owner=setup()
  const sha=s=>createHash('sha256').update(s).digest('hex')
  const profileCheck=sha('push5-v17:'+sha('past-builder'))
  owner.state.atlas.approved={profileCheck,items:[{id:'test-original',by:'@Original'}]}
  await owner.send('profile','impostor',{handle:'Original',color:'mint'})
  await owner.send('creator/cities')
  assert.equal(owner.db.prepare('SELECT count(*) n FROM builder_cards WHERE original=1').get().n,0)
  await owner.send('profile','impostor',{handle:'Changed',color:'mint'})
  await owner.send('profile','past-builder',{handle:'Original',color:'mint'})
  const result=await owner.send('creator/builder?id=artin')
  assert.equal(result[1].name,'Artin Entezarjou')
  assert.equal(owner.db.prepare('SELECT uid FROM builder_cards WHERE original=1').get().uid,sha('past-builder'))
  await owner.send('profile','past-builder',{handle:'Fresh',color:'mint'})
  assert.equal((await owner.send('creator/builder','past-builder'))[1].id,'artin')
}
const card=await ask(200,'builder?id=artin')
assert.deepEqual(card.founded.sort(),['2673730','2692969'])
assert.equal(card.name,'Artin Entezarjou')
assert.equal((await ask(200,'builder','curator')).id,'artin')
await ask(409,'reserve',maker,{city:'2673730'})
await ask(400,'reserve',maker,{city:'not-in-the-index'})
await ask(401,'reserve',null,claim)
await ask(401,'publish-city',null,{})
await ask(401,'builder',null,{name:'Guest',links:[]})
await ask(403,'builder?id=artin',other,{name:'Fake Owner',links:[]})
// Exercise the URL userinfo rejection with synthetic fields at test time.
const privateLink=new URL('https://example.org')
privateLink.username='user'
privateLink.password='pass'
for(const url of ['javascript:evil',privateLink.href,'https://example.org?token=q','http://example.org']){
  await ask(400,'builder',maker,{name:'Alice',links:[url]})
}
assert.equal((await send('profile',maker,{handle:'Luova',color:'mint'}))[0],200)
const artist=await ask(200,'builder',maker,{name:'Luova Ääni',links:['https://example.org/public']})
assert.equal((await send('world',maker))[1].profile.handle,'Luova')
const neighbour=await ask(200,'builder',other,{name:'Kari',links:[]})
assert(neighbour.id!==artist.id)
assert.deepEqual(artist,await ask(200,'builder?id='+artist.id))
console.log('PASS guest, existing and new builders, public links and original owner credits')
const races=await Promise.all([maker,other].map(u=>send('creator/reserve',u,claim)))
assert.deepEqual(races.map(([s])=>s).sort(),[200,409])
const [won,lost]=races[0][0]===200?[maker,other]:[other,maker]
const lookup=async u=>(await ask(200,'cities',u)).cities.find(c=>c.city===city)
assert.equal((await lookup(won)).reservation.own,true)
assert.equal((await lookup(lost)).reservation.own,false)
assert.equal((await lookup()).founder,null)
await ask(409,'release',lost,claim)
await ask(409,'reserve',won,claim)
const held=(await lookup(won)).reservation.expires
await ask(409,'release',won,{...claim,expires:held-1})
await ask(409,'release',lost,{...claim,expires:held})
await ask(400,'release',won,{...claim,expires:'stale'})
assert.equal((await lookup(won)).reservation.expires,held)
await ask(200,'release',won,{...claim,expires:held})
const active=await ask(200,'reserve',other,claim)
assert.equal(active.expires,time+72*3600000)
time=active.expires
assert.equal(await lookup(),undefined)
await ask(200,'reserve',maker,claim)
console.log('PASS atomic claims, no silent renewal, authorization, explicit release and exact 72h expiry')
const mx=111320*Math.cos(ll[1]*Math.PI/180)
function fixture(scale,offset){
  const selections=[-1,0,1].map(n=>blockSelection([ll[0]+n*180/mx,ll[1]-offset/111320],[[-90,-90],[90,-90],[90,90],[-90,90]]))
  const chunks=selections.map((selection,i)=>{
    const vectors=[]
    for(const n of [-60,-20,20,60]){
      vectors.push({geometry:'street centreline',name:'Test',width:7,points:[[-100,n],[100,n]]})
      for(const x of [-60,-20,20,60])vectors.push({geometry:'building outline',points:[[x-8,n-23],[x+8,n-23],[x+8,n-10],[x-8,n-10]]})
    }
    const pkg=nativePlan(siteFor(atlas,selection),{vectors,lookup:'regional'},'Staging '+(i+1))
    pkg.credit='Synthetic street and building simulation for tests'
    for(const [index,h] of pkg.street.houses.entries())h.tint=index%2?'#b9a17c':'#a09986'
    return pkg
  })
  const name='In-memory '+scale
  return {format:cityFormat,name,plan:{cityId:city,scale,name,chunks:selections},chunks}
}
const centre=fixture('centre',0),district=fixture('district',810),all={package:centre}
const partial={package:{...centre,chunks:centre.chunks.slice(0,1)}}
checkCityPackage(centre,atlas)
await ask(400,'publish-city',maker,partial)
await ask(400,'publish-city',maker,{package:fixture('centre',2200)})
await ask(400,'publish-city',maker,{package:{...centre,plan:{...centre.plan,cityId:'658225'}}})
await ask(400,'renew',maker,{package:{...centre,chunks:[{...centre.chunks[0],credit:'Starter · unchanged'}]}})
await ask(409,'renew',other,partial)
await ask(400,'renew',maker,{package:{...centre,chunks:[]}})
time+=3600000
const renewed=await ask(200,'renew',maker,partial)
assert.equal(renewed.expires,time+72*3600000)
await ask(409,'renew',maker,partial)
await ask(409,'renew',maker,{package:{...centre,chunks:centre.chunks.slice(1,2)}})
assert.equal((await ask(200,'catalog')).places.length,0)
assert.equal((await lookup()).founder,null)
await ask(409,'publish-city',other,all)
assert.equal(db.prepare('SELECT count(*) n FROM city_builds').get().n,0)
console.log('PASS renewable only with new validated progress, draft absent from catalog, founder claim enforced')
const d=await ask(200,'publish-city',other,{package:district})
assert.equal((await lookup()).founder,null)
const block=fixture('district',1610).chunks[0]
const b=await ask(200,'publish',other,{package:block})
await ask(409,'publish-city',maker,{package:district})
await ask(409,'publish',other,{package:district.chunks[1]})
const credits=await ask(200,'builder?id='+neighbour.id)
assert.equal(credits.contributions.length,2)
assert(credits.contributions.some(c=>c.id===d.id&&c.scale==='district'))
assert(credits.contributions.some(c=>c.id===b.id&&c.scale==='block'))
assert.equal((await lookup(maker)).reservation.own,true)
await ask(200,'release',maker,claim)
console.log('PASS parallel district and block publication, distinct credits and overlap protection')
// Inject an error on the second chunk. The first chunk and the founder
// record must both roll back. Then force a stale map after validation.
db.exec(`CREATE TRIGGER broken_chunk BEFORE INSERT ON city_parts WHEN NEW.ordinal=1
  BEGIN SELECT RAISE(ABORT,'test failure'); END`)
await assert.rejects(send('creator/publish-city',maker,all),/test failure/)
db.exec('DROP TRIGGER broken_chunk')
assert.equal(db.prepare('SELECT count(*) n FROM creator_current').get().n,4)
assert.equal(db.prepare("SELECT count(*) n FROM city_builds WHERE scale='centre'").get().n,0)
const batch=env.DB.batch
env.DB.batch=stmts=>{
  db.exec('UPDATE map_revision SET seq=seq+1')
  return batch(stmts)
}
await ask(409,'publish-city',maker,all)
env.DB.batch=batch
assert.equal(db.prepare('SELECT count(*) n FROM creator_current').get().n,4)
console.log('PASS failed second chunk rolls back group, stale map rejected atomically')
const submitted=await Promise.all([maker,other].map(u=>send('creator/publish-city',u,all)))
assert.deepEqual(submitted.map(([s])=>s).sort(),[200,409])
const pub=submitted.find(([s])=>s===200)[1]
const winner=submitted[0][0]===200?maker:other
const profile=await ask(200,'builder',winner)
assert.equal((await lookup()).founder.id,profile.id)
await ask(409,'reserve',winner,claim)
assert.equal(pub.ids.length,3)
for(const id of pub.ids){
  const {place,package:pkg}=await ask(200,'play?id='+id)
  assert.equal(place.rev,1)
  assert.equal(place.builder,profile.id)
  assert.equal(place.cityId,city)
  assert.equal(place.batch,pub.id)
  assert(place.links.length&&place.links.every(l=>pub.ids.includes(l.id)&&l.ll.length===2))
  await ask(409,'publish?id='+id,winner,{package:pkg,revision:1})
  await ask(409,'rollback?id='+id,winner,{to:1,revision:1})
}
assert.equal(db.prepare('SELECT count(*) n FROM city_parts').get().n,6)
assert.equal(db.prepare('SELECT count(*) n FROM creator_current').get().n,7)
await ask(200,'builder',winner,{name:'Renamed',links:[]})
assert.deepEqual((await lookup()).founder,{id:profile.id,name:'Renamed'})
const visible=JSON.stringify([await ask(200,'builder?id='+profile.id),await ask(200,'catalog'),await ask(200,'cities')])
for(const {uid} of db.prepare('SELECT uid FROM profiles').all())assert(!visible.includes(uid))
assert(!/authenticated-|fixture\.invalid|"(uid|email|account|visitor|public_id)"\s*:/.test(visible))
Date.now=real
console.log('PASS simultaneous whole submissions, linked play endpoints, permanent founding, public privacy')
