import {portable} from './portable.mjs'
// Compile first with BR_CREATOR_PREVIEW=1 npm run build. In-memory database,
// no requests to a hosted site, no changes to any shared project.
import {readFileSync as file,existsSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {Worker as CheckThread} from 'node:worker_threads'
import {once} from 'node:events'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {setup} from './env.mjs'
import {siteFor} from '../../src/creator/site.js'
import {checkPackage} from '../../src/creator/contract.js'
import worker from '../../dist/server/index.js'
import {journeyLog} from '../../src/journey.js'

// Only an explicitly requested private performance archive may have the
// extra migration, test UI and write route. All three must agree.
const phoneTest=process.env.BR_PILOT_FRAMES==='1'
// An upgraded owner site keeps the old table even with every pilot
// route switched off. Verify retained schema and runtime independently.
const pilotSchema=phoneTest||process.env.BR_KEEP_PILOT_MIGRATION==='1'
const journal='drizzle/meta/_journal.json'
const actual=JSON.parse(file('dist/'+journal))
const marker=phoneTest?' data-pilot':''
const pilotTag='0011_pilot_frames'
assert.equal(actual.entries.some(e=>e.tag===pilotTag),pilotSchema)
if(pilotSchema){
  assert.equal(actual.entries[4]?.tag,'0004_drive_trials')
  assert.equal(actual.entries[11]?.tag,pilotTag)
  assert.equal(actual.entries[12]?.tag,'0012_guest_areas')
  assert.deepEqual(file('dist/drizzle/'+pilotTag+'.sql'),file('tools/drive-lab/'+pilotTag+'.sql'))
}

// npm run test:creator:preview -- path/to/guest.tar checks the immutable
// artifact too. Sites reads the root journal, never the copy under dist/.
if(process.argv[2]){
  // Bound each extraction by the checked local file, including the
  // Worker that now carries the compressed regional street catalogue.
  const fromTar=(entry,maxBuffer=1024*1024)=>execFileSync('tar',['-xOf',process.argv[2],entry],{maxBuffer})
  const config=JSON.parse(fromTar('.openai/hosting.json'))
  assert.equal(config.d1,'DB')
  assert.deepEqual(config,JSON.parse(fromTar('dist/.openai/hosting.json')))
  const expected=JSON.parse(file(journal))
  if(actual.entries[4]?.tag==='0004_drive_trials'){
    expected.entries.splice(4,0,{idx:4,version:'6',when:1798333200001,tag:'0004_drive_trials',breakpoints:true})
    expected.entries.forEach((e,i)=>e.idx=i)
  }
  if(pilotSchema){
    expected.entries.splice(11,0,{idx:11,version:'6',when:1798711200000,tag:pilotTag,breakpoints:true})
    expected.entries.forEach((e,i)=>e.idx=i)
  }
  for(const prefix of ['','dist/']){
    assert.deepEqual(JSON.parse(fromTar(prefix+journal)),expected)
    for(const {tag} of expected.entries){
      const path='drizzle/'+tag+'.sql'
      assert.deepEqual(fromTar(prefix+path),file(['0004_drive_trials',pilotTag].includes(tag)?'tools/drive-lab/'+tag+'.sql':path))
    }
  }
  for(const path of ['dist/server/index.js','dist/index.html','dist/game.js','dist/check-street.js','dist/style.css','dist/admin.html','dist/admin.js','dist/admin-insights.js','dist/admin.css']){
    const expected=file(path)
    assert(fromTar(path,expected.length+1).equals(expected),'Changed artifact '+path)
  }
  console.log('PASS hosted archive includes root migration journal, SQL, binding and identical Worker and client')
}
const schema=new DatabaseSync(':memory:')
for(const {tag} of actual.entries){
  if(tag==='0012_guest_areas'){
    schema.exec(`INSERT INTO creator_versions (id,rev,uid,created,category,meta,body)
      VALUES('older',1,'signed-test',1,'area','{}','{"existing":true}')`)
    assert.equal(schema.prepare('SELECT seq FROM map_revision').get().seq,1)
  }
  const sql=file('dist/drizzle/'+tag+'.sql','utf8')
  for(const stmt of sql.split('--> statement-breakpoint'))if(stmt.trim())schema.prepare(stmt).run()
}
assert.equal(schema.prepare('SELECT count(*) n FROM creator_current').get().n,1)
assert.equal(schema.prepare('SELECT body FROM playable_versions WHERE uid=?').get('signed-test').body,'{"existing":true}')
assert.equal(schema.prepare('SELECT seq FROM map_revision').get().seq,1)
console.log('PASS guest migration preserves existing signed edition and does not advance its revision')
assert.equal(!!schema.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='pilot_frames'").get(),pilotSchema)
schema.close()
const {db,env,atlas,req}=setup({asyncRun:true})
if(phoneTest)db.exec(file('dist/drizzle/'+pilotTag+'.sql','utf8'))
// The Worker embeds static JS containing the path. Exercise routing itself.
assert.equal((await worker.fetch(new Request('https://playtest.invalid/drive-summary'),env)).status,phoneTest?403:404)
// Reproduce the exact pre-fix failure independently of a tile service.
const guest=new DatabaseSync(':memory:'),logs=[],priorError=console.error
try{
  console.error=(...a)=>logs.push(a.join(' '))
  const cold=path=>worker.fetch(req('creator/'+path),{DB:guest})
  assert.equal((await cold('registry')).status,200)
  const failure=await cold('catalog')
  assert.equal(failure.status,503)
  assert.equal((await failure.json()).error,'Service unavailable. Try again.')
  assert(logs.some(line=>line.includes('/api/creator/catalog')&&line.includes('no such table: map_revision')))
}finally{console.error=priorError;guest.close()}
console.log('PASS reproduced catalog 503 without migrations, independent of registry and tiles')
const kitCore=await (await worker.fetch(req('creator/core'),env)).json()
assert.equal(kitCore.source,portable,'Rebuild Worker and client together. Offline kit validation differs from import.')
console.log('PASS kit ships the exact current import checker')
const issue=r=>worker.fetch(r,env), page=path=>issue(new Request('https://playtest.invalid/'+path))
const html=await page('?create=1')
assert.match(html.headers.get('x-robots-tag')||'',/noindex/)
assert((await html.text()).includes('<body data-creator-preview'+marker+'>'))
assert.match(await (await page('robots.txt')).text(),/^User-agent: \*\nDisallow: \/\n?$/)
assert.match(await (await page('session-active')).text(),/^\d+\.\d+\.\d+$/)
const compiled=file('dist/server/index.js','utf8')
if(existsSync('worker/owner.sha256')){
  const owner=file('worker/owner.sha256','utf8').trim()
  if(owner)assert(!compiled.includes(owner),'Production identifier leaked into the preview')
}
assert(!compiled.includes(JSON.parse(file('.openai/hosting.json','utf8')).project_id))
assert.equal((await issue(req('admin',null))).status,401)
assert.equal((await issue(req('admin','builder'))).status,403)
assert.equal((await issue(req('event',null,{kind:'health_gap',area:'v34.0.0.tall.interior'}))).status,200)
console.log('PASS isolated preview Worker, schema migrations, anonymous access, protected admin and health format')
{
  const query=new URLSearchParams('utm_source=meta&utm_campaign=trial&utm_content=drive')
  const jobs=[]
  const result=await worker.fetch(new Request('https://playtest.invalid/?'+query),env,{waitUntil:p=>jobs.push(p)})
  const entry=await result.text()
  assert(!entry.includes('data-test-mode='))
  for(const [suffix,headers] of [['&qa=owner',{}],['',{cookie:'b=1; __Host-br-no-stats=1'}]]){
    const r=await worker.fetch(new Request('https://playtest.invalid/?'+query+suffix,
      {headers:{...headers,'if-none-match':result.headers.get('etag')}}),env,{waitUntil:p=>jobs.push(p)})
    assert.equal(r.status,200)
    assert.match(r.headers.get('cache-control'),/no-store/)
    const body=await r.text()
    assert(body.includes('<body data-test-mode="browser" data-creator-preview'+marker+'>'))
    assert(body.includes('Check events locally'))
  }
  assert(!(await (await page('')).text()).includes('data-test-mode='))
  for(const id of ['guideFeedback','guideFeature','knockoutShare','knockoutRespawn','knockoutCity','traceToggle'])
    assert(entry.includes('id="'+id+'"'))
  await Promise.all(jobs)
  assert.equal(db.prepare("SELECT hits FROM campaign_landings WHERE source='meta'").get().hits,1)
  for(const route of ['admin-insights.js','admin-replay.js','admin-player.css','admin-stage','admin-replay-example.json'])
    assert.equal((await page(route)).status,403)
  const post=async(path,payload)=>{
    const task=req(path,null,payload)
    task.headers.set('content-type','application/json')
    const response=await issue(task)
    assert.equal(response.status,200)
    assert.equal((await response.json()).ok,true)
  }
  const msg={id:'a'.repeat(32),category:'feature',source:'knockout',text:'Guest fixture'}
  await post('feedback',msg);await post('feedback',msg)
  assert.equal(db.prepare('SELECT count(*) n FROM feedback_inbox').get().n,1)
  const log=journeyLog({run:'b'.repeat(32),previous:false,platform:'mobile',city:'malmo',query,consent:false,
    send:s=>post('journey',JSON.parse(s))})
  log('ready')
  log('move')
  await log.flush()
  assert.equal(db.prepare('SELECT count(*) n FROM journey_packets').get().n,0)
  assert.equal(db.prepare('SELECT count(*) n FROM journey_runs').get().n,1)
  assert.equal(db.prepare('SELECT count(*) n FROM replay_sessions').get().n,0)
  const run='b'.repeat(32),key='1'.repeat(32)
  const grant=req('journey',null,{op:'allow',v:1,run,key})
  grant.headers.set('content-type','application/json')
  grant.headers.set('X-BR-Replay','1')
  const ok=await issue(grant)
  assert.equal(ok.status,200)
  const {release}=await ok.json()
  assert(entry.includes('name="br-replay-release" content="'+release+'"'))
  const part=new Request(grant.url,{headers:{...Object.fromEntries(grant.headers),'content-type':'application/octet-stream',
    'x-br-run':run,'x-br-key':key,'x-br-part':'1','x-br-release':release,'x-br-flush':'1'},method:'POST',
    body:JSON.stringify({v:1,start:50,end:120,frames:[],events:[[1,50,'opt_in'],[2,120,'move']],lost:0})})
  assert.equal((await issue(part)).status,200)
  assert.equal(db.prepare('SELECT count(*) n FROM replay_chunks').get().n,1)
  const del=req('journey',null,{op:'delete',v:1,run,key})
  del.headers.set('content-type','application/json')
  del.headers.set('X-BR-Replay','1')
  assert.equal((await issue(del)).status,200)
  assert.equal(db.prepare('SELECT count(*) n FROM replay_chunks').get().n,0)
  assert.equal(db.prepare('SELECT count(*) n FROM journey_runs').get().n,1)
  for(const route of ['feedback','insights','replay'])assert.equal((await issue(req(route,'builder'))).status,403)
  console.log('PASS compiled guest entry, ad landing, KO actions, feedback retry, visit upload and owner restrictions')
}
const profile=await issue(req('profile','builder',{handle:'NewMaker',color:'mint'}))
assert.equal(profile.status,200)
const ids=['garden-radio','posthuset','pildammsvagen','tantolunden','husavik']
const drives=phoneTest?['emporia-entrance','349a4d15-34eb-41a1-a09d-a9a20621a309']:[]
ids.push(...drives)
const listings=await (await issue(req('creator/catalog',null))).json()
assert.deepEqual(listings.places.filter(d=>d.sample).map(p=>p.id).sort(),ids.slice().sort())
for(const id of ids){
  const {place,package:pkg}=await (await issue(req('creator/play?id='+id,null))).json()
  assert(place.sample&&!place.own)
  if(drives.includes(id)){
    assert.equal(place.rev,1)
    assert.equal(place.kind,'area')
    assert.equal(pkg.street.version,3)
    assert.equal(place.name,id==='emporia-entrance'?'Emporia Entrance':'Övägen · Dragörkajen')
    assert(!place.owner&&!place.email&&!place.identity)
    assert.deepEqual(place.ring,listings.places.find(p=>p.id===id).ring)
  }else assert(place.by.includes('Example'))
  assert.equal(place.id,id)
  const site=siteFor(atlas,pkg.selection),result=checkPackage(pkg,site,false)
  assert.equal(result.package.name,place.name)
  const duplicate=await issue(req('creator/publish','builder',{package:pkg}))
  assert.equal(duplicate.status,409)
  assert.equal((await issue(req('creator/publish?id='+id,'builder',{package:pkg,revision:place.rev}))).status,403)
  console.log('PASS signed-out demo',id,place.rev,site.kind,pkg.detail)
}
const study=await (await issue(req('creator/play?id=kastanjeallen',null))).json()
assert(study.place.sample&&study.place.study&&!study.place.own)
assert.equal(study.package.detail,'approximate')
assert.equal(study.package.street.version,1)
assert.deepEqual(study.package.selection,{kind:'area',lat:55.5602497,lon:12.9229224,size:60})
assert(!listings.places.some(p=>p.id===study.place.id))
assert.equal(checkPackage(study.package,siteFor(atlas,study.package.selection),false).stats.actions,3)
{
  const release=kitCore.basis.source.slice(0,12)
  const response=await page('check-street.js?v='+release)
  assert.equal(response.status,200)
  assert.match(response.headers.get('content-type'),/javascript/)
  assert.equal(await response.text(),file('dist/check-street.js','utf8'))
  // Emulate only the Browser Worker transport. Run the exact built file.
  const test=new CheckThread(`
    const {parentPort}=require('node:worker_threads')
    globalThis.self={postMessage:event=>parentPort.postMessage(event)}
    parentPort.on('message',data=>self.onmessage({data}))
    import(${JSON.stringify(new URL('../../dist/check-street.js',import.meta.url).href)})
      .then(()=>parentPort.postMessage('ready'))
  `,{eval:true})
  const run=async(body,v=release)=>{
    test.postMessage({id:3,release:v,body,site:siteFor(atlas,study.package.selection)})
    return (await once(test,'message'))[0]
  }
  try{
    assert.equal((await once(test,'message'))[0],'ready')
    assert.deepEqual(await run(study.package,'another-game'),{id:3,stale:true})
    assert.deepEqual(await run({...study.package,pin:'stale'}),{id:3,invalid:true})
    assert.deepEqual((await run(study.package)).checked,checkPackage(study.package,siteFor(atlas,study.package.selection),false))
    console.log('PASS lazily served validator, wrong release, stale pin and matching local checks')
  }finally{await test.terminate()}
}
const unsupported=structuredClone(study.package)
unsupported.street.houses[0].url='https://example.invalid/image.png'
assert.equal((await issue(req('creator/publish','builder',{package:unsupported}))).status,400)
console.log('PASS read-only standalone study has no listing, no owner, no claim and no executable content path')
assert.equal(db.prepare('SELECT count(*) n FROM creator_current').get().n,0)
assert.equal(db.prepare('SELECT count(*) n FROM creator_kits').get().n,0)
console.log('PASS demos protected. Preview examples add zero kits or publications to the dashboard.')
// These writes exist only in this process's temporary SQLite. The signed-out
// Frihamnsallén study must use the same validator as a normal creator upload.
const native=await (await issue(req('creator/play?id=frihamnsallen',null))).json()
const pkg=native.package
assert.equal(pkg.format,'base-reality.place/2')
assert(!listings.places.some(p=>p.id===native.place.id))
assert.equal((await issue(req('creator/publish',null,{package:pkg}))).status,401)
const injected=structuredClone(pkg)
injected.street.houses[0].script='execute()'
assert.equal((await issue(req('creator/publish','builder',{package:injected}))).status,400)
const posted=await issue(req('creator/publish','builder',{package:pkg}))
assert.equal(posted.status,200)
const first=await posted.json(),route='creator/play?id='+first.id
assert.equal((await issue(req('creator/publish','builder',{package:pkg}))).status,409)
assert.deepEqual((await (await issue(req(route,null))).json()).package,pkg)
const update=structuredClone(pkg)
update.name='Technical revision'
update.update={id:first.id,revision:1}
const revised=await issue(req('creator/publish?id='+first.id,'builder',{package:update,revision:1}))
assert.equal(revised.status,200)
assert.equal((await revised.json()).href,first.href)
assert.equal((await (await issue(req(route,null))).json()).package.name,update.name)
assert.equal((await issue(req('creator/rollback?id='+first.id,'builder',{revision:2,to:1}))).status,200)
assert.deepEqual((await (await issue(req(route,null))).json()).package,pkg)
console.log('PASS format 2 auth, content, conflict, ownership revision, same signed-out link and rollback in local D1 emulation')
db.close()
