// Synthetic users, the real HTTP handler and disposable in-memory SQLite.
// No network, saved browser state, hosted database or production identifiers.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {gzipSync,gunzipSync} from 'node:zlib'
import {setup} from '../creator/env.mjs'
import {historical} from './v59-fixture.mjs'
import {api} from '../../worker/api.js'
import {replaySweep} from '../../worker/replays.js'
import {progress} from '../../src/play-events.js'
import {expandFrames,validateChunk} from '../../src/replay/wire.js'
import {recorder} from '../../src/replay/recorder.js'
import {summarize} from '../../src/replay/evidence.js'

const hour=3600000,day=24*hour,origin='https://replay.invalid'
const hash=s=>createHash('sha256').update(s).digest('hex')
const source=hash('candidate'),release=source.slice(0,12)
const visitor='12345678-1234-4567-8123-000000000001'
const token=i=>hash(String(i)).slice(0,32)
const run=token(1),key=token(2),session=r=>token('session:'+hash(visitor)+':'+r)
const consent={v:1,op:'allow',run,key},remove={...consent,op:'delete'}
const entry=(id=run)=>({schema:1,run:id,previous:false,city:'malmo',platform:'mobile',elapsed:0,status:'active',
  source:'x',campaign:'synthetic_test',creative:'test_a',detail:false,part:1,cleared:0,progress:progress(),events:[]})
const chunk=(n=1)=>({v:1,start:(n-1)*40+10,end:n*40-10,lost:0,frames:[],
  events:[[2*n-1,(n-1)*40+10,n===1?'opt_in':'map'],[2*n,n*40-10,n===1?'ready':'map_exit']]})
const pack=obj=>gzipSync(JSON.stringify(obj))
const owner={'oai-authenticated-user-id':'curator','oai-authenticated-user-email':'curator@fixture.invalid'}
const other={'oai-authenticated-user-id':'guest','oai-authenticated-user-email':'guest@fixture.invalid'}
const exclusion=[owner,{cookie:'__Host-br-no-stats=1'},{'x-br-test':'1'},{DNT:'1'},{'Sec-GPC':'1'}]
const privacyCanary='PRIVATE-DO-NOT-SAVE'
const bytes=db=>db.prepare(`SELECT sum(pgsize) n FROM dbstat WHERE name LIKE 'replay_%'
  OR name LIKE 'sqlite_autoindex_replay_%'`).get().n
const usage=db=>db.prepare('SELECT * FROM replay_meter').get()
const count=(db,table)=>db.prepare('SELECT count(*) n FROM '+table).get().n
function verifyCharge(db){
  const m=usage(db)
  const actual=bytes(db),logical=db.prepare(`SELECT 262144+
    (SELECT 8192*count(*) FROM replay_permits)+(SELECT coalesce(sum(reserved),0) FROM replay_sessions) n`).get().n
  assert.equal(m.used,logical)
  assert(actual<=m.used&&m.used<=100000000)
  assert(m.spent<=12000&&m.burst<=1800)
  return actual
}
let now=Date.UTC(2026,11,30,12)
Date.now=()=>now
function client(){
  const {db,state,env}=setup()
  state.atlas.kit={basis:{source}}
  const call=async(path,body,headers={},expected=200)=>{
    const r=await api(new Request(origin+'/api/'+path,{method:body===undefined?'GET':'POST',
      headers:{origin,'x-junction':'16','x-visit':visitor,'content-type':'application/json',...headers},
      body:body===undefined?undefined:Buffer.isBuffer(body)?body:JSON.stringify(body)}),env,state)
    const text=await r.text()
    const valid=Array.isArray(expected)?expected.includes(r.status):expected===r.status
    assert(valid,path+' '+r.status+' expected '+expected+' '+text.slice(0,180))
    assert.equal(r.headers.get('cache-control'),'private, no-store')
    assert(!text.includes(privacyCanary)&&!text.includes(key)&&!text.includes(visitor))
    return JSON.parse(text)
  }
  const begin=(id=run)=>call('journey',entry(id))
  const grant=(data=consent,status=200,headers={})=>call('journey',data,{'x-br-replay':'1',...headers},status)
  const append=(n=1,c=chunk(n),status=200,headers={})=>call('journey',Buffer.isBuffer(c)?c:pack(c),{
    'x-br-replay':'1','x-br-part':String(n),'x-br-run':run,'x-br-key':key,'x-br-release':release,
    'content-type':'application/octet-stream',...headers},status)
  const get=(mode='sessions',status=200,headers=owner)=>call('replay?mode='+mode,undefined,headers,status)
  const chunks=(after=0,status=200)=>get('chunks&id='+session(run)+'&after='+after,status)
  return {db,state,env,call,begin,grant,append,get,chunks}
}

async function ownerExercise(){
  const {db,begin,grant,append,get}=client()
  const request={'x-br-test':'1','x-br-owner-replay':'mobile'}
  const test={...request,...owner}
  const only='sessions&audience=builder_test'
  await grant(consent,403,request)
  await grant(consent,403,{...request,...other})
  await grant(consent,403,{...test,'x-br-test':'0'})
  await grant(consent,403,{...test,'x-br-owner-replay':'arbitrary'})
  for(const deny of [{DNT:'1'},{'Sec-GPC':'1'}]){
    assert((await grant(consent,200,{...test,...deny})).excluded)
  }
  await append(1,chunk(),403,test)
  assert.equal(count(db,'replay_sessions'),0)
  assert.equal((await grant(consent,200,test)).release,release)
  await append(1,chunk(),403,request)
  assert((await append(1,chunk(),200,owner)).excluded)
  assert((await append(1,chunk(),200,{...test,DNT:'1'})).excluded)
  assert.equal((await append(1,chunk(),200,test)).part,1)
  await get(only,403,other)
  const start=(await get(only)).sessions[0]
  assert(start.id!==session(run)&&start.part===1&&start.source==='owner_qa'&&start.platform==='mobile')
  assert.equal(start.campaign,null)
  assert.equal((await get('chunks&id='+start.id)).chunks.length,1)
  await grant({...consent,run:token(93),previous:run,via:'preview'},200,test)
  const page=await get(only)
  assert.equal(page.sessions[0].prior,start.id)
  assert(!('runs' in page.coverage))
  assert.equal((await get()).sessions.length,0)
  assert.equal((await get()).coverage.runs,0)
  for(const table of ['journey_runs','journey_packets','builder_checks','activity'])assert.equal(count(db,table),0)
  const publicRun=token(94)
  await begin(publicRun)
  await grant({...consent,run:publicRun,previous:run,via:'preview'})
  const ordinary=await get()
  assert.equal(ordinary.sessions.length,1)
  assert.equal(ordinary.sessions[0].prior,null)
  assert.equal((await get(only)).sessions.length,2)
  await grant(remove)
  await grant({...remove,run:token(93)},200,test)
  await get('chunks&id='+start.id,404)
  assert.equal((await get(only)).sessions.length,0)
  assert.equal((await get()).sessions.length,1)
  verifyCharge(db)
  db.close()
  console.log('PASS owner opt-in only, exclusions, protected handoff, separate reports, budget, erasure')
}

async function migration(){
  const db=new DatabaseSync(':memory:')
  const journal=JSON.parse(readFileSync('drizzle/meta/_journal.json')).entries
  const migrate=({tag})=>{
    for(const statement of readFileSync('drizzle/'+tag+'.sql','utf8').split('--> statement-breakpoint')){
      if(!statement.trim())continue
      if(tag==='0008_replays')assert.match(statement.replace(/^--.*$/gm,'').trim(),/^CREATE (TABLE|INDEX|UNIQUE INDEX|TRIGGER) /)
      db.prepare(statement).run()
    }
  }
  const index=journal.findIndex(r=>r.tag==='0008_replays')
  assert.equal(journal[index-1].tag,'0007_builder_checks')
  journal.slice(0,index).forEach(migrate)
  db.prepare("INSERT INTO profiles VALUES('fixture','old_profile','mint',?)").run(now)
  db.prepare("INSERT INTO builder_checks VALUES('2026-12-30',?,'mobile','optin','import','unknown','file.zip','zip','to1m','unknown',3)").run(release)
  db.prepare("INSERT INTO feedback_inbox(id,created,quota,category,source,body) VALUES('prev',?,'quota','feedback','help',?)").run(now,privacyCanary)
  await historical(db,{...entry(),detail:true,events:[[1,0,'opt_in']]},visitor)
  const snapshot=()=>['journey_runs','journey_packets','profiles','builder_cards','builder_checks','feedback_inbox']
    .map(table=>db.prepare('SELECT * FROM '+table).all())
  const before=snapshot()
  assert.equal(journal[index+1].tag,'0009_replay_guard')
  journal.slice(index).forEach(migrate)
  // V68 adds a nullable category to feedback. Compare every preexisting
  // field as before and independently verify the old row wasn't relabelled.
  assert.equal(db.prepare("SELECT builder_kind FROM feedback_inbox WHERE id='prev'").get().builder_kind,null)
  before.at(-1)[0].builder_kind=null
  assert.equal(count(db,'replay_guard'),0)
  assert.deepEqual(snapshot(),before)
  assert.equal(count(db,'replay_sessions'),0)
  assert.equal(count(db,'replay_meter'),0)
  assert.throws(()=>db.prepare('INSERT INTO replay_permits(code,issued) VALUES(?,?)')
    .run(hash(run),now),/missing replay meter/)
  const schemaBytes=bytes(db)
  assert(schemaBytes<=262144)
  // Exercise removal in this in-memory fixture only. Operational rollback
  // can leave the additive tables installed and still use the V59 Worker.
  db.exec('DROP TABLE replay_guard; DROP TABLE replay_sessions; DROP TABLE replay_chunks; DROP TABLE replay_permits; DROP TABLE replay_meter')
  assert.deepEqual(snapshot(),before)
  db.close()
  console.log('PASS V59 migration, rollback and existing data isolation. Replay schema bytes',schemaBytes)
}

async function access(){
  const {db,state,call,begin,grant,append,get,chunks}=client()
  const before=usage(db)
  const blank=await get()
  assert.deepEqual(blank.sessions,[])
  assert.equal(blank.storage.used,262144)
  assert.equal(blank.storage.initialized,false)
  assert.equal(blank.storage.spent,0)
  assert.equal(before,undefined)
  assert.equal(count(db,'replay_meter'),0)
  await grant(consent,409)
  await begin()
  assert.equal(count(db,'journey_runs'),1)
  await append(1,chunk(),403)
  await call('journey',{...entry(),detail:true,events:[[1,0,'opt_in']]},{},403)
  await call('journey',consent,{},400)
  for(const headers of exclusion){
    assert.deepEqual(await grant(consent,200,headers),{ok:true,excluded:true})
    assert.deepEqual(await append(1,chunk(),200,headers),{ok:true,excluded:true})
  }
  for(const headers of [{origin:'https://elsewhere.invalid'},{'x-junction':'wrong'},{'x-visit':'bad'}])
    await grant(consent,403,headers)
  for(const headers of [{'x-br-replay':'2'},{'x-br-flush':'1'},{'x-br-part':'1'},{'content-type':'text/plain'}])
    await grant(consent,400,headers)
  for(const data of [{...consent,v:2},{...consent,text:privacyCanary},{...consent,op:'capture'},
    {...consent,run:'wrong'},{...consent,key:'X'.repeat(32)},{...consent,op:'decline'}])await grant(data,400)
  assert.deepEqual(usage(db),before)
  assert.equal(count(db,'replay_permits'),0)
  assert.equal(count(db,'replay_chunks'),0)
  for(const h of [{},other,{'x-br-test':'1'}]){
    await get('sessions',403,h)
    await get('chunks&id='+session(run),403,h)
  }
  await get('sessions&from=2026-02-31',400)
  await get('sessions&before=-1',400)
  await get('chunks&id='+session(run)+'&after=49',400)
  db.exec(`CREATE TRIGGER reject_first BEFORE INSERT ON replay_sessions
    BEGIN SELECT RAISE(ABORT,'${privacyCanary}'); END`)
  await grant(consent,503)
  assert.equal(count(db,'replay_meter'),0)
  assert.equal(count(db,'replay_permits'),0)
  db.exec('DROP TRIGGER reject_first')
  const both=await Promise.all([grant(),grant()])
  both.forEach(r=>assert.deepEqual(r,{ok:true,release}))
  await grant({...consent,key:token(3)},403)
  assert.equal(count(db,'replay_sessions'),1)
  assert.equal(usage(db).spent,20)
  const empty=await get()
  assert.equal(empty.storage.initialized,true)
  assert.equal(empty.coverage.runs,1)
  assert.equal(empty.sessions[0].part,0)
  assert.equal(empty.sessions[0].id,session(run))
  assert.equal(empty.sessions[0].source,'x')
  assert.equal(empty.sessions[0].campaign,'synthetic_test')
  assert.equal(empty.storage.dbBytes,4096*db.prepare('PRAGMA page_count').get().page_count)
  assert.equal(empty.sessions[0].expires,now+7*day)
  for(const headers of [{'x-br-run':token(3)},{'x-br-key':token(3)},{'x-visit':crypto.randomUUID()},
    {'x-br-release':token(4).slice(0,12)},{origin:'https://wrong.invalid'}])await append(1,chunk(),403,headers)
  for(const headers of [{'content-length':'999999'},{'content-encoding':'gzip'},{'x-br-flush':'2'}])
    await append(1,chunk(),400,headers)
  for(const n of [0,49,'01','-1','1.1'])await append(n,chunk(),400)
  await append(2,chunk(2),409)
  for(const invalid of [{...chunk(),file:privacyCanary},{...chunk(),v:2},{...chunk(),end:1800001},{...chunk(),lost:-1},
    {...chunk(),frames:[[12,1,0,1]]},{...chunk(),events:[[1,10,'search',privacyCanary]]},
    {...chunk(),events:[[1,10,'check','file.zip','import','unknown',privacyCanary,'to1m','unknown']]},
    {...chunk(),events:[[1,11,'key','password',1]]},{...chunk(),events:[[1,10,'city',12345,0]]},
    {...chunk(),events:[[1,10,'screen','feedback',21,privacyCanary]]},Buffer.alloc(32769),
    gzipSync(' '.repeat(131073)+JSON.stringify(chunk())),Buffer.from('invalid gzip')])
    await append(1,invalid,400)
  for(const body of [Buffer.alloc(20481),Buffer.from(JSON.stringify({...chunk(),text:privacyCanary})),pack(chunk())])
    await append(1,body,400,{'x-br-flush':'1'})
  assert.equal(count(db,'replay_chunks'),0)
  // An input with a gzip filename is valid, but only its decoded, checked
  // values may survive. The filename must be absent even from the blob.
  const wire=pack(chunk()),header=wire.subarray(0,10)
  header[3]|=8
  const withName=Buffer.concat([header,Buffer.from(privacyCanary+'\0'),wire.subarray(10)])
  const results=await Promise.all([append(1,withName),append(),append()])
  assert(results.every(r=>r.ok&&r.part===1))
  assert.equal(usage(db).spent,26)
  await append(1,{...chunk(),lost:1},409)
  await append(2,{...chunk(2),start:12},409)
  const stored=Buffer.from(db.prepare('SELECT data FROM replay_chunks').get().data)
  assert(!stored.includes(privacyCanary))
  assert.deepEqual(JSON.parse(gunzipSync(stored)),chunk())
  const rich={...chunk(2),lost:2,frames:[[51,0,1,2,6]],events:[
    [3,50,'screen','build',15,'centre'],[4,51,'upload_open'],[5,52,'upload'],
    [6,53,'check','file.zip','import','unknown','zip','to1m','unknown'],
    [7,54,'feature','upload','failure','invalid']]}
  assert(validateChunk(rich))
  await append(2,Buffer.from(JSON.stringify(rich)),200,{'x-br-flush':'1'})
  await append(2,rich)
  const timing={active:1500,fpsSamples:2,fpsSum:78,slow:3}
  await call('journey',{...entry(),part:2,elapsed:1700,progress:{...progress(),...timing}})
  const summary=summarize(summarize(null,chunk()),rich)
  const view=(await get('sessions&release='+release)).sessions[0]
  for(const [k,v] of Object.entries(timing))assert.equal(view[k],v)
  const dotColumns=db.prepare('PRAGMA table_info(replay_sessions)').all().map(r=>r.name)
  for(const k of Object.keys(timing))assert(!dotColumns.includes(k))
  assert.deepEqual(view.summary,summary)
  assert.equal(view.events,7)
  assert.equal(view.lost,2)
  assert.equal(view.frames,1)
  assert.equal((await get('sessions&release=000000000000')).sessions.length,0)
  for(let n=3;n<=6;n++)await append(n)
  const first=await chunks(),last=await chunks(first.after)
  assert.equal(first.after,4)
  assert.equal(last.after,null)
  assert.deepEqual([...first.chunks,...last.chunks].map(c=>c.part),[1,2,3,4,5,6])
  assert.deepEqual(first.chunks[1],{...rich,part:2})
  const dot=JSON.stringify(db.prepare('SELECT * FROM replay_sessions').all())
  for(const value of [privacyCanary,run,key,visitor,hash(visitor),owner['oai-authenticated-user-email'],
    'synthetic_test','test_a','proof','replay-page','replay-proof'])assert(!dot.includes(value))
  assert.equal(count(db,'journey_packets'),0)
  assert.equal(count(db,'builder_checks'),0)
  // A new version can report the old release without accepting its writes.
  state.atlas.kit.basis.source=hash('different')
  assert.equal((await chunks()).release,release)
  assert.notEqual((await get()).release,release)
  await append(7,chunk(7),403)
  await grant({...remove,key:token(4)},403)
  assert.equal(count(db,'replay_chunks'),6)
  await grant(remove,200,{...owner,'x-visit':'',dnt:'1','sec-gpc':'1'})
  await grant(remove)
  await chunks(0,404)
  state.atlas.kit.basis.source=source
  await append(7,chunk(7),403)
  await grant(consent,403)
  await grant({...consent,key:token(9)},403)
  assert.equal(count(db,'replay_sessions'),0)
  assert.equal(count(db,'replay_chunks'),0)
  const tombstone=db.prepare('SELECT * FROM replay_permits').get()
  assert.equal(tombstone.session,null)
  assert.equal(tombstone.proof,null)
  assert.equal(count(db,'journey_runs'),1)
  const early={...consent,run:token('cancel'),key:token('aborted')}
  await begin(early.run)
  await grant({...early,op:'delete'})
  await grant(early,403)
  assert.equal(count(db,'replay_sessions'),0)
  verifyCharge(db)
  db.close()
  console.log('PASS opt-in, exclusions, owner-only reads, privacy, canonical gzip, final keepalive, duplicate races, release boundaries, deletion and late requests')
}

async function transition(){
  const {db,call,begin,grant,get}=client()
  await begin()
  await grant()
  const second=token(101),third=token(102),other=token(103),copied=token(104)
  const link=(target,previous=run,via='preview')=>({...consent,run:target,previous,via})
  const alternate={'x-visit':'12345678-1234-4567-8123-000000000002'}
  now+=4000
  await begin(second)
  await grant(link(second,run,'external'),400)
  await grant(link(second,'sensitive'),400)
  await grant({...link(second),op:'delete'},400)
  await call('journey',entry(other),alternate)
  await grant(link(other),200,alternate)
  assert.equal(db.prepare('SELECT count(*) n FROM replay_sessions WHERE prior IS NOT NULL').get().n,0)
  await grant(link(second))
  await grant(link(second))
  now+=8000
  await begin(copied)
  await grant(link(copied))
  await begin(third)
  await grant(link(third,second,'signin'))
  const state=async()=>Object.fromEntries((await get()).sessions.map(r=>[r.id,[r.prior,r.via]]))
  const linked=await state()
  assert.deepEqual(linked[session(second)],[session(run),'preview'])
  assert.deepEqual(linked[session(third)],[session(second),'signin'])
  assert.deepEqual(linked[session(copied)],[null,null])
  await grant({...remove,run:second})
  assert.deepEqual((await state())[session(third)],[null,null])
  now+=1800001
  await begin(token(105))
  await grant(link(token(105)))
  assert.deepEqual((await state())[session(token(105))],[null,null])
  verifyCharge(db)
  db.close()
  console.log('PASS one-use builder link, same visitor and release, no cross-browser, stale or deleted predecessor')
}

async function failureAndExpiry(){
  const {db,env,call,begin,grant,append,get,chunks}=client()
  const initial=now,real=env.DB.prepare
  await begin()
  // Model the two platform possibilities without touching a hosted binding.
  let size
  env.DB.prepare=sql=>{
    if(sql.startsWith('PRAGMA'))throw new Error(privacyCanary)
    const result=real(sql)
    if(sql.includes('AS oldest')){
      const old=result.all
      result.all=async()=>({...await old(),meta:{size_after:size}})
    }
    return result
  }
  await grant(consent,503)
  size=349999999
  await grant(consent,503)
  assert.equal(count(db,'replay_sessions'),0)
  size=3456789
  await grant()
  assert.equal((await get()).storage.dbBytes,size)
  size=350000001
  await append(1,chunk(),503)
  assert.equal(count(db,'replay_chunks'),0)
  // Ordinary traffic still works while replay storage is unavailable.
  await call('journey',{...entry(),part:2})
  assert.equal(db.prepare('SELECT part FROM journey_runs').get().part,2)
  env.DB.prepare=real
  const before=usage(db)
  db.exec(`CREATE TRIGGER reject_part BEFORE UPDATE OF part ON replay_sessions
    BEGIN SELECT RAISE(ABORT,'${privacyCanary}'); END`)
  await append(1,chunk(),503)
  assert.deepEqual(usage(db),before)
  assert.equal(count(db,'replay_chunks'),0)
  db.exec('DROP TRIGGER reject_part')
  await append()
  const saved=usage(db)
  db.prepare('UPDATE replay_meter SET burst=1800').run()
  await append(2,chunk(2),429)
  now+=300000
  await append(2)
  assert.equal(usage(db).spent,saved.spent+6)
  assert.equal(usage(db).burst,6)
  db.prepare('UPDATE replay_meter SET spent=12000').run()
  await append(3,chunk(3),429)
  await append(2) // An acknowledged retry is still idempotent.
  assert.equal(usage(db).spent,12000)
  now=initial+1800000
  await append(3,chunk(3),403)
  await grant(consent,403)
  now=initial+7*day-1
  assert.equal((await chunks()).chunks.length,2)
  now++
  // Even if cleanup is delayed or fails, expired bytes cannot be read.
  await chunks(0,404)
  assert.equal(count(db,'replay_chunks'),2)
  const batch=env.DB.batch
  env.DB.batch=()=>{throw new Error(privacyCanary)}
  assert.equal(await replaySweep(env.DB,now),false)
  assert.equal((await get()).sessions.length,0)
  env.DB.batch=batch
  assert.equal(await replaySweep(env.DB,now),true)
  await grant(consent,403)
  for(const t of ['replay_sessions','replay_chunks','replay_permits'])assert.equal(count(db,t),0)
  assert.equal(count(db,'journey_runs'),1)
  verifyCharge(db)
  // Replay admission fails closed before 0008 has reached a binding.
  db.exec('DROP TABLE replay_sessions; DROP TABLE replay_chunks; DROP TABLE replay_permits; DROP TABLE replay_meter')
  const id=token('unprovisioned')
  await begin(id)
  await grant({...consent,run:id},503)
  await call('journey',{...entry(id),part:2})
  db.close()
  console.log('PASS headroom and unknown capacity, missing migration, abort rollback, expiry, quota failure, unaffected aggregate traffic')
}

async function metering(){
  const {db,begin,grant,append,get}=client()
  const early={...consent,run:token('early')}
  await begin(early.run)
  await grant({...early,op:'delete'})
  await grant(early,403)
  assert.equal(usage(db).used,262144+8192)
  await begin()
  await grant()
  await append()
  db.exec('DELETE FROM replay_meter')
  await grant(consent,503)
  await append(2,chunk(2),503)
  await get('sessions',503)
  const second={...consent,run:token('absent')}
  await begin(second.run)
  await grant(second,503)
  assert.equal(count(db,'replay_meter'),0)
  assert.equal(count(db,'replay_sessions'),1)
  assert.equal(count(db,'replay_chunks'),1)
  await grant(remove)
  assert.equal(count(db,'replay_chunks'),0)
  assert.equal(count(db,'replay_sessions'),0)
  db.close()
  console.log('PASS lazy metering, refusal first, missing meter fails closed and erasure remains available')
}

async function raceAndPages(){
  const {db,env,begin,grant,append,get}=client()
  await begin()
  await grant()
  const batch=env.DB.batch
  // Simulate an unrelated request revoking access after validation but
  // immediately before the serialized append transaction.
  env.DB.batch=items=>{
    db.prepare('DELETE FROM replay_sessions WHERE id=?').run(session(run))
    env.DB.batch=batch
    return batch(items)
  }
  await append(1,chunk(),409)
  assert.equal(count(db,'replay_chunks'),0)
  assert.equal(count(db,'replay_sessions'),0)
  const pair=[]
  for(let i=0;i<53;i++){
    const r=token('grant'+i),k=token('proof'+i)
    await begin(r)
    await grant({...consent,run:r,key:k})
    pair.push({'x-br-run':r,'x-br-key':k})
  }
  const first=await get(),last=await get('sessions&before='+first.before)
  assert.equal(first.coverage.runs,54)
  assert.equal(first.sessions.length,50)
  assert.equal(last.sessions.length,3)
  assert.equal(last.before,null)
  assert.equal(new Set([...first.sessions,...last.sessions].map(s=>s.id)).size,53)
  // Only one of two contenders can buy the last six daily units.
  db.exec('UPDATE replay_meter SET spent=11994')
  const race=await Promise.all(pair.slice(0,2).map(h=>append(1,chunk(),[200,409,429],h)))
  assert.equal(race.filter(r=>r.ok).length,1)
  assert.equal(count(db,'replay_chunks'),1)
  assert.equal(usage(db).spent,12000)
  for(const h of pair.slice(0,2))await grant({...remove,run:h['x-br-run'],key:h['x-br-key']})
  assert.equal(count(db,'replay_chunks'),0)
  verifyCharge(db)
  now+=day
  await begin(token('another day'))
  await grant({...consent,run:token('another day')})
  assert.equal(usage(db).spent,20)
  now+=7*day
  const old=count(db,'replay_sessions')
  await replaySweep(env.DB,now)
  assert.equal(count(db,'replay_sessions'),old-12)
  assert.equal((await get()).sessions.length,0)
  for(let i=0;i<8;i++)await replaySweep(env.DB,now)
  assert.equal(count(db,'replay_sessions'),0)
  assert.equal(count(db,'replay_permits'),0)
  verifyCharge(db)
  db.close()
  console.log('PASS late in-flight append, daily budget race, saturated deletion, date rollover, bounded cleanup and stable pagination')
}

// Transport integration. A deterministic scene fixture exercises the real
// recorder, Worker, storage, owner pagination and checkpoint decoder. This
// test has no renderer, so it cannot measure real frame time or fidelity.
async function roundTrip(){
  const {db,begin,grant,append,get,chunks}=client()
  await begin()
  await grant()
  const original=[],started=now
  let retried=false,raw=false,sent=0,error
  const capture=recorder({clock:()=>now-started,schedule:()=>{},async send(bytes,part,flush){
    sent+=bytes.length
    raw||=flush
    try{
      const r=await append(part,Buffer.from(bytes),200,flush?{'x-br-flush':'1'}:{})
      if(!retried){retried=true;return false} // Lost response after commit.
      return r.ok
    }catch(e){error=e;return 'stop'}
  }})
  capture.event('opt_in')
  for(let i=0;i<1200;i++){
    const t=i*100,drive=i>=480&&i<900
    now=started+t
    if(i===1)capture.event('ready')
    if(i===3)capture.event('move')
    if(i===480)capture.event('drive',{vehicle:'car'})
    if(i===760)capture.event('crash',{kind:'wall',speed:42})
    if(i===970)capture.event('map')
    if(i===1080)capture.event('upload_open')
    if(i===1090)capture.event('check',{flow:'import',scope:'unknown',step:'file.zip',file:'zip',size:'to96k',version:'unknown'})
    if(i%20===1)capture.event('pulse',{active:t,fps:40,slow:0})
    capture.capture(t,()=>{
      const a=Array(108).fill(0)
      a[0]=a[3]=1;a[2]=+drive;a[4]=511;a[5]=100;a[7]=drive?35:5
      a[8]=i*12;a[12]=i*12-150;a[16]=i*20;a[18]=700;a[19]=1000;a[20]=540
      for(let joint=22;joint<37;joint++)a[joint]=i*joint
      a[37]=544;a[39]=i*2
      if(drive){a[78]=256;a[79]=2;a[80]=a[8]}
      const scene=i<970?a:[1,2,6]
      original.push({t,scene})
      return scene
    })
    if((i+1)%90===0)await capture.flush()
  }
  capture.event('leave')
  await capture.flush(true)
  if(error)throw error
  assert(retried&&raw)
  const pages=[]
  let after=0
  do{
    const page=await chunks(after)
    pages.push(...page.chunks)
    after=page.after
  }while(after!==null)
  const {sessions:[s],storage}=await get()
  assert.equal(original.length,1200)
  assert.deepEqual(pages.flatMap(expandFrames),original)
  assert.equal(s.frames,1200)
  assert.equal(s.lost,0)
  assert.equal(s.summary.features.upload.why,'file.zip')
  assert.equal(s.summary.signals.crash,1)
  assert.equal(storage.spent,20+s.part*6)
  assert.equal(s.part,pages.length)
  verifyCharge(db)
  db.close()
  console.log('PASS 1,200 fixture frames through recorder and owner decoder. Stored bytes',s.bytes,
    'sent with retry and final keepalive',sent,'parts',s.part,'charged write units',storage.spent)
}

// Deliberately dense, noisy poses for storage stress. This fixture measures
// limits rather than making a payload claim about normal gameplay.
function dense(index){
  const start=(index-1)*19000,c={v:1,start,end:start+19000,frames:[],events:[],lost:0}
  let seed=27
  for(let i=0;i<190;i++){
    const a=Array(108).fill(0)
    a[0]=a[3]=1;a[5]=100;a[8]=i*10;a[18]=750;a[19]=1000;a[20]=550;a[37]=544
    for(const k of [22,43])for(let j=0;j<15;j++)a[k+j]=(seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8
    c.frames.push([start+100*i,0,...a])
  }
  assert(validateChunk(c))
  return c
}

async function limits(){
  const {db,begin,grant,append}=client()
  await begin()
  await grant()
  let stopped=false
  for(let n=1;n<=48;n++){
    const reply=await append(n,dense(n),[200,429])
    if(!reply.ok){stopped=true;break}
  }
  const row=db.prepare('SELECT part,bytes FROM replay_sessions').get()
  assert(stopped&&row.bytes<=512000&&row.bytes>512000-32768)
  assert.equal(row.bytes,db.prepare('SELECT sum(length(data)) AS n FROM replay_chunks').get().n)
  const example=db.prepare('SELECT * FROM replay_chunks WHERE part=1').get()
  const id=token('tiny')
  await begin(id)
  await grant({...consent,run:id})
  for(let n=1;n<=48;n++)await append(n,chunk(n),200,{'x-br-run':id})
  await append(49,chunk(49),400,{'x-br-run':id})
  assert.equal(db.prepare('SELECT part FROM replay_sessions WHERE id=?').get(session(id)).part,48)
  verifyCharge(db)
  db.close()
  console.log('PASS 48-part limit and 512,000-byte compressed limit. Last accepted total',row.bytes,'bytes in',row.part,'dense chunks')
  return example
}

async function pressure(example){
  const {db,env,begin,grant,append,get}=client()
  const insertPermit=db.prepare('INSERT INTO replay_permits(code,issued,session,proof) VALUES(?,?,?,?)')
  const insertSession=db.prepare(`INSERT INTO replay_sessions(id,v,release,platform,city,source,started,updated)
    VALUES(?,1,?,'mobile','malmo','x',?,?)`)
  const add=db.prepare('INSERT INTO replay_chunks VALUES(?,?,?,?)')
  const charge=db.prepare('UPDATE replay_sessions SET part=?,bytes=bytes+?,reserved=reserved+? WHERE id=?')
  const bytesPerPart=example.data.length,chargePerPart=8192+Math.ceil(bytesPerPart/4096)*4096
  const oldest=[]
  let t=now-6*day,index=0
  // Initialize the meter using the same runtime path as a fresh binding.
  const current=now,bootstrap={...consent,run:token('bootstrap')}
  now=t-hour
  await begin(bootstrap.run)
  await grant(bootstrap)
  await grant({...bootstrap,op:'delete'})
  assert(await replaySweep(env.DB,t))
  assert.equal(usage(db).used,262144)
  now=current
  // Populate to the real hard boundary, including 4-KiB SQLite b-trees
  // and overflow pages. The clock advances across several simulated days.
  db.exec('BEGIN')
  while(100000000-usage(db).used>=32768){
    const id=token('full'+index++)
    oldest.push(id)
    insertPermit.run(hash('page'+id),t,id,hash('proof'+id))
    insertSession.run(id,release,t,t)
    for(let part=1;part<=16&&100000000-usage(db).used>=chargePerPart;part++){
      add.run(id,part,example.fingerprint,example.data)
      charge.run(part,bytesPerPart,chargePerPart,id)
    }
    t+=32*60000
  }
  db.exec('COMMIT')
  assert(t<now)
  const high=usage(db).used,actual=verifyCharge(db),n=count(db,'replay_chunks')
  assert(high>99967000)
  assert.throws(()=>db.exec('UPDATE replay_meter SET used=100000001'),/CHECK/)
  await begin()
  const stamp=()=>db.prepare('SELECT generation FROM replay_guard WHERE id=1').get().generation
  const beforeEviction=stamp()
  db.exec(`CREATE TRIGGER failed_admission BEFORE INSERT ON replay_sessions
    BEGIN SELECT RAISE(ABORT,'${privacyCanary}'); END`)
  await grant(consent,503)
  assert.equal(usage(db).used,high)
  assert.equal(stamp(),beforeEviction)
  assert.equal(count(db,'replay_chunks'),n)
  assert(db.prepare('SELECT 1 FROM replay_sessions WHERE id=?').get(oldest[0]))
  db.exec('DROP TRIGGER failed_admission')
  await grant()
  assert.notEqual(stamp(),beforeEviction)
  await append()
  const meter=(await get()).storage
  assert.equal(meter.cap,100000000)
  assert.equal(meter.used,usage(db).used)
  assert.equal(meter.spent,26)
  assert(!db.prepare('SELECT 1 FROM replay_sessions WHERE id=?').get(oldest[0]))
  assert(db.prepare('SELECT 1 FROM replay_sessions WHERE id=?').get(oldest[1]))
  assert(!db.prepare('SELECT 1 FROM replay_chunks WHERE session=?').get(oldest[0]))
  assert.equal(count(db,'journey_runs'),2)
  verifyCharge(db)
  db.close()
  console.log('PASS oldest-first replay-only eviction at',high,'charged bytes,',actual,'measured bytes with indexes,',n,'dense chunks')
}

// Roll back the entire D1 state like a restore. The independent object
// store deliberately stays current. No real database or restore is used.
async function restoreProtection(){
  const {db,env,begin,grant,append,get,chunks}=client()
  const second=token('other'),otherGrant={...consent,run:second}
  const value=()=>db.prepare('SELECT * FROM replay_guard').get()
  const object=()=>env.BUCKET.head('internal/replay/erasure-v1')
  await begin();await begin(second)
  const legacy=db.prepare('SELECT * FROM journey_runs ORDER BY id').all()
  await append(1,chunk(),403)
  assert(!object())
  await grant();await grant(otherGrant);await append()
  const marker=value().generation
  assert.equal(object().customMetadata.generation,marker)
  const first=await get(),probe=await chunks(48)
  assert.equal(first.sessions.length,2)
  assert.match(first.access,/^[0-9a-f]{64}$/)
  assert(!JSON.stringify(first).includes(marker))
  assert.deepEqual(probe.chunks,[])
  assert.equal(probe.access,first.access)
  await get('chunks&id='+session(run)+'&after=48',403,other)
  const batch=env.DB.batch
  // A savepoint keeps the same D1 SQL, constraints and triggers in the
  // nested write transaction. Rollback restores guard, consent and payload.
  env.DB.batch=async stmts=>{
    db.exec('SAVEPOINT nested')
    try{const results=stmts.map(x=>x.run());db.exec('RELEASE nested');return results}
    catch(e){db.exec('ROLLBACK TO nested;RELEASE nested');throw e}
  }
  db.exec('SAVEPOINT beforeErasure')
  await grant({...remove,key:token('bad')},403)
  assert.equal(value().generation,marker)
  await grant(remove)
  const next=value().generation
  assert.notEqual(next,marker)
  assert.equal(object().customMetadata.generation,next)
  const surviving=await get('chunks&id='+session(second)+'&after=48')
  assert.notEqual(surviving.access,first.access)
  assert.equal(surviving.access,(await get()).access)
  assert.equal(count(db,'replay_chunks'),0)
  assert.equal((await get()).sessions.length,1)
  await chunks(0,404)
  await grant(remove)
  assert.equal(value().generation,next)
  const opaque=await env.BUCKET.get('internal/replay/erasure-v1')
  assert.equal(new TextDecoder().decode(opaque.body),next)
  assert.equal(next.length,33)
  db.exec('ROLLBACK TO beforeErasure;RELEASE beforeErasure')
  env.DB.batch=batch
  assert.equal(value().generation,marker)
  assert.equal(object().customMetadata.generation,next)
  assert.equal(count(db,'replay_chunks'),1)
  // A raw database restore has brought back the bytes. An owner query
  // must not be allowed to read or revive them, even with a valid receipt.
  for(const body of [await get('sessions',503),await chunks(0,503),await grant(consent,503),
     await append(2,chunk(2),503),await append(1,chunk(),503),await grant(remove,503)]){
    for(const k of ['summary','chunks','sessions','signals','steps','part','release'])assert(!(k in body))
  }
  assert.equal(object().customMetadata.generation,next)
  await get('sessions',403,other)
  assert.deepEqual(db.prepare('SELECT * FROM journey_runs ORDER BY id').all(),legacy)
  now+=7*day
  await chunks(0,404)
  assert.equal((await get()).sessions.length,0)
  assert.equal(count(db,'replay_chunks'),0)
  assert.deepEqual(db.prepare('SELECT * FROM journey_runs ORDER BY id').all(),legacy)
  db.close()
  console.log('PASS rollback restored deleted bytes, independent generation blocked reads and writes. Seven-day expiry and original journey isolation.')
}

async function interruptedErasure(){
  const {db,env,begin,grant,append,get,chunks}=client()
  const otherId=token('other')
  await begin();await begin(otherId)
  const bucket=env.BUCKET,head=bucket.head,put=bucket.put
  bucket.head=()=>{throw Error('synthetic failure')}
  await grant(consent,503)
  assert.equal(count(db,'replay_sessions'),0)
  bucket.head=head
  await grant();await grant({...consent,run:otherId});await append()
  bucket.head=()=>null
  await get('sessions',503);await chunks(0,503)
  bucket.head=head
  bucket.put=async()=>null
  await grant(remove,503)
  assert.equal(count(db,'replay_chunks'),0)
  await get('sessions',503)
  bucket.put=put
  await grant(remove)
  assert.equal((await get()).sessions.length,1)
  await chunks(0,404)
  await append(1,chunk(),403)
  assert.equal(count(db,'replay_guard'),1)
  db.close()
  console.log('PASS marker outage, lost conditional write, retry without resurrection, no extra marker rows')
}


await ownerExercise()
await migration()
await access()
await transition()
await failureAndExpiry()
await metering()
await raceAndPages()
await roundTrip()
await pressure(await limits())
await restoreProtection()
await interruptedErasure()
