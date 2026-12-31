// Synthetic identities and in-memory storage only. No account, production
// page, credentials, drafts, location, network or filesystem writes.
import assert from 'node:assert/strict'
import {setup} from './env.mjs'
import {api} from '../../worker/api.js'
import {createChecks} from '../../src/creator/checks.js'
import {linkedStage,linkedSteps,linkPermission,helpAnswer,validCheck} from '../../src/creator/check-codes.js'
import {perDay} from '../../src/creator/builder-evidence.js'
import {encodeEvent,decodeEvent} from '../../src/replay/wire.js'
import {evidenceReport} from './evidence-report.mjs'

const {db,env,state,req}=setup()
const minute=60000,day=1440*minute,actual=Date.now,today=new Date().toISOString().slice(0,10)
let now=Date.parse(today)+60*minute
Date.now=()=>now
state.atlas.kit={basis:{source:'a'.repeat(64)}}
const query=async (data,user='',headers={},url='build-checks')=>{
  const r=req(url,user,data)
  r.headers.set('content-type','application/json')
  r.headers.delete('x-visit')
  for(const [k,v] of Object.entries(headers))r.headers.set(k,v)
  const response=await api(r,env,state)
  assert.equal(response.headers.get('cache-control'),'private, no-store')
  return [response.status,await response.json()]
}
const owner=async()=>(await query(null,'curator'))[1]
const count=name=>db.prepare('SELECT count(*) n FROM '+name).get().n
const all=()=>db.prepare('SELECT * FROM builder_attempts').all()
const total=(rows,test=()=>true)=>rows.filter(test).reduce((n,r)=>n+r.hits,0)
const id=n=>n.toString(16).padStart(32,'0')
const primary=id(40),request=id(41),upload=id(42),publish=id(43),provisional=id(44)
const testContext={build:primary,attempt:request,flow:'import',scope:'block',resumed:false,
  version:'place3',file:'br_json',size:'to96k',latency:1222}
const check=(step,extra={})=>({...testContext,step,count:false,latency:'1to5s',...extra})
const packet=(steps,extra={})=>({mode:'linked',permission:linkPermission,platform:'mobile',browser:'chromium',
  checks:steps.map(step=>check(step,extra))})
const send=async(steps,extra={})=>assert.deepEqual(await query(packet(steps,extra)),[200,{ok:true}])
const privacyCanary='DONT_COPY_THE_PRIVATE_NAME'
const sample=packet(['chooser.open'])
for(const user of ['','guest'])assert.equal((await query(null,user))[0],403)
for(const [user,headers] of [['curator',{}],['',{'x-br-test':'1'}],['',{cookie:'__Host-br-no-stats=1'}],
    ['',{dnt:'1'}],['',{'sec-gpc':'1'}]]){
  assert.deepEqual(await query(sample,user,headers),[200,{excluded:true}])
  assert.deepEqual(await query({mode:'reason',step:'help.time'},user,headers),[200,{excluded:true}])
}
for(const bad of [
  {...sample,permission:'builder-old'},{...sample,permission:undefined},{...sample,browser:privacyCanary},
  {...sample,mode:'optin'},{...sample,step:'help.time'},packet(Array(13).fill('kit.requested')),
  {mode:'reason',step:'help.custom'},{mode:'reason',step:'help.time',attempt:request},
  {mode:'reason',step:'file.zip'},{mode:'reason',step:'help.no_file',text:privacyCanary},
  {mode:'optin',platform:'mobile',checks:[{step:'kit.help',flow:'import',scope:'block',file:'unknown',size:'unknown',version:'unknown'}]},
  ...[{name:privacyCanary},{file:privacyCanary},{browser:privacyCanary},{step:'kit.unknown'},{build:'bad'},{attempt:primary},
    {latency:124},{resumed:1},{id:'abc'},{address:'Gothenburg'},{scope:'cityname'},{flow:'renew'},
    {step:'kit.requested',count:true},{step:'publish.attempt',flow:'import'},{step:'help.time',count:true},
    {step:'publish.complete',flow:'import'},{step:'renew.started',flow:'renew'}].map(e=>packet(['chooser.open'],e))
])assert.equal((await query(bad))[0],400,JSON.stringify(bad))
for(const headers of [{'x-visit':id(77)},{referer:'https://test.invalid/'},{'content-type':'text/plain'}])
  assert.equal((await query(sample,'',headers))[0],400)
assert.equal((await query(sample,'',{origin:'https://other.invalid'}))[0],403)
assert.equal((await query(sample,'',{},'build-checks?user=A'))[0],400)
assert.equal(count('builder_attempts')+count('builder_checks'),0)
console.log('PASS explicit permission version, allowlists, origin, no visit headers, owner, DNT/GPC and trial exclusions')

const memory=()=>{
  const map=new Map()
  return {getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k),map}
}
const events={},requests=[],traceRows=[],nav={userAgent:'Mozilla/5.0 Chrome/123.0 '+privacyCanary,onLine:true}
const win={localStorage:memory(),sessionStorage:memory(),addEventListener:(k,fn)=>events[k]=fn,
  fetch:async(path,init)=>{
    assert.equal(path,'/api/build-checks')
    assert.equal(init.referrerPolicy,'no-referrer')
    assert.equal(init.keepalive,true)
    assert.deepEqual(Object.keys(init.headers).sort(),['Content-Type','X-Junction'])
    assert(Buffer.byteLength(init.body)<4096)
    for(const text of [primary,request,privacyCanary])assert(!init.body.includes(text))
    requests.push(JSON.parse(init.body))
    return Response.json({ok:true})
  }}
const trace=Object.assign((...args)=>traceRows.push(args),{enabled:()=>true})
const config={active:true,platform:'mobile',win,nav,trace,testing:{active:false}}
const local={...testContext,private:privacyCanary,filename:privacyCanary,error:privacyCanary,url:privacyCanary,lat:123}
const checks=createChecks(config)
assert(!checks.linked())
checks.record('kit.requested',local)
checks.flush()
assert(!requests.length&&!traceRows.length&&!win.localStorage.map.size)
assert(await checks.reason('help.download',local))
assert.deepEqual(requests.pop(),{mode:'reason',step:'help.download'})
assert(!await checks.reason('help.custom',local))
assert(!await checks.reason('help.time',{...local,trial:true}))
checks.set(true)
assert(!checks.linked()&&!createChecks(config).linked())
checks.record('kit.requested',local)
checks.record('file.zip',local)
checks.flush()
assert.equal(requests.pop().mode,'optin')
assert.equal(traceRows.length,1)
assert.equal(traceRows.pop()[0],'check')
checks.set(false)
assert(checks.setLinked(true))
assert(!checks.enabled()&&createChecks(config).linked())
// The previous link choice did not describe the new draft and street
// navigation. It may keep its old scope without opting in to new steps.
{
  const k='br.builder-links.1',before=win.localStorage.getItem(k)
  const old=JSON.parse(before)
  delete old.navigation
  win.localStorage.setItem(k,JSON.stringify(old))
  const prior=createChecks({...config,win:{...win,addEventListener(){}}})
  assert(prior.linked()&&!prior.navigation())
  const n=traceRows.length,packets=requests.length
  for(const step of ['street.shown','ghost.enter','draft.open'])
    prior.record(step,{...local,flow:'navigation',scope:'unknown',resumed:false,file:'unknown',size:'unknown',version:'unknown'})
  prior.flush()
  assert.equal(traceRows.length,n)
  assert.equal(requests.length,packets)
  assert.deepEqual(JSON.parse(win.localStorage.getItem(k)),old)
  win.localStorage.setItem(k,before)
  assert(checks.navigation())
}

assert(!await checks.reason('help.other',local))
assert(!await checks.once('file.zip',local))
for(const [i,step] of Object.keys(linkedSteps).entries()){
  // Real actions are on different turns. Keep the 48-entry offline cap.
  if(i&&i%24===0)checks.flush()
  const context=linkedStage(step,'navigation','unknown')?{...local,flow:'navigation',scope:'unknown',resumed:false,file:'unknown',size:'unknown',version:'unknown'}:step==='publish.attempt'?{...local,flow:'publish'}:local
  checks.record(step,context)
  const stage={step,flow:context.flow,scope:context.scope}
  assert(!validCheck({...stage,file:'unknown',size:'unknown',version:'unknown'}))
  assert(!encodeEvent(1,1,'check',{...stage,file:'unknown',size:'unknown',version:'unknown'}))
  assert(!encodeEvent(1,1,'builder',stage))
  const row=encodeEvent(1,1,'builder',{...local,...stage,permission:linkPermission})
  if(helpAnswer(step))assert(!row)
  else{
    assert.deepEqual(row,[1,1,'builder',linkPermission,step,stage.flow,stage.scope])
    assert.equal(decodeEvent(row).step,step)
    assert(!decodeEvent([...row,privacyCanary]))
  }
}
checks.record('file.zip',local)
checks.record('file.zip',{...local,trial:true})
checks.flush()
const sent=requests.flatMap(r=>r.checks)
assert.equal(sent.length,Object.keys(linkedSteps).length+1)
assert(requests.every(r=>r.mode==='linked'&&r.permission===linkPermission&&r.browser==='chromium'&&r.checks.length<=12))
assert(sent.every(c=>!c.count&&c.latency==='1to5s'&&c.build===sent[0].build&&c.attempt===sent[0].attempt))
assert(!JSON.stringify(traceRows).includes(privacyCanary))
assert(!traceRows.some(([,v])=>helpAnswer(v.step)||v.attempt||v.build||v.latency||v.file==='br_json'))
assert.equal(traceRows.filter(([k])=>k==='builder').length,Object.keys(linkedSteps).length-5)
requests.length=0
nav.onLine=false
for(let i=0;i<60;i++)checks.record(i<12?'kit.again':'kit.handoff',local)
checks.flush()
assert(!requests.length)
nav.onLine=true
checks.flush()
const retained=requests.flatMap(r=>r.checks)
assert.equal(retained.length,48)
assert(retained.every(c=>c.step==='kit.handoff'))
requests.length=0
const reopened=createChecks(config)
reopened.set(true)
reopened.record('chooser.selected',local)
reopened.flush()
assert.equal(requests.length,1)
const linked=requests.pop().checks[0]
assert(linked.count&&linked.attempt===sent[0].attempt&&linked.build===sent[0].build)
reopened.set(false)
nav.onLine=false
reopened.record('kit.resumed',local)
assert(!reopened.setLinked(false))
assert(!checks.linked()&&!win.localStorage.map.size)
nav.onLine=true
reopened.flush()
assert.equal(requests.length,0)
checks.setLinked(true)
checks.record('kit.resumed',local)
checks.flush()
const fresh=requests.pop().checks[0]
assert.notEqual(fresh.build,linked.build)
assert.notEqual(fresh.attempt,linked.attempt)
for(const overrides of [{testing:{active:true}},{active:false},{nav:{globalPrivacyControl:true}},{nav:{doNotTrack:'1'}}]){
  const other=createChecks({...config,...overrides})
  assert(!other.linked())
  assert(!await other.reason('help.other',local))
  other.record('kit.resumed',local)
  other.flush()
}
assert(!requests.length)
now+=7*day
checks.record('kit.resumed',local)
checks.flush()
assert(!checks.linked()&&!requests.length&&!win.localStorage.map.size)
now-=7*day
console.log('PASS no upgrade, one-off help, opaque aliases, safe joint replay stages, separate switches, withdrawal, regrant and expiry')

const original=state.atlas.kit.basis.source
await send(['build.open','area.selected','area.resized','kit.requested','kit.prepared','kit.saved','kit.triggered','kit.instructions'])
now+=70*minute
await send(['kit.resumed','kit.help','help.download'],{attempt:id(50),resumed:true})
const picker={build:provisional,attempt:upload,count:true,resumed:true,scope:'unknown'}
await Promise.all(Array.from({length:5},()=>send(['chooser.open','chooser.selected','json.parsed'],picker)))
assert.equal(count('builder_attempts'),3)
assert.equal(total((await owner()).rows),3)
await send(['package.valid','package.matched','storage.saved','preview.requested'],{attempt:upload,resumed:true})
// An old pre-match packet arriving late must never restore the temporary alias.
await send(['registry.ready'],picker)
now+=2*minute
await send(['preview.opened','preview.playable'],{attempt:upload,resumed:true,file:'unknown',size:'unknown'})
await send(['publish.attempt','signin.required','signin.opened','signin.returned','publish.started','publish.complete'],
  {attempt:publish,flow:'publish',resumed:true})
const originalRows=all()
assert.equal(originalRows.length,4)
const matched=originalRows.find(r=>r.attempt===upload)
assert.equal(matched.build,primary)
assert.equal(matched.scope,'block')
assert.equal(matched.file,'br_json')
assert.equal(Object.keys(JSON.parse(matched.steps)).length,10)
assert.equal(count('builder_evidence_counts'),27)
assert.equal(total((await owner()).rows),4)
assert.equal((await query({mode:'reason',step:'help.time'}))[0],200)
const read=await owner()
assert.deepEqual(read.reasons,[{step:'help.time',release:original.slice(0,12),hits:1}])
for(const text of [primary,upload,request,publish,provisional,privacyCanary])assert(!JSON.stringify(read).includes(text))
assert.equal(read.evidence.kits.length,1)
const first=read.evidence.kits[0]
assert(first.matched&&first.chooser&&first.playable&&first.chosen&&first.resumedLater&&first.published)
assert.equal(first.toFile,'1to24h')
assert.equal(first.toPlayable,'1to24h')
const pages=[{table_name:'builder_attempts',offset:0,has_more:true,model_projection:{next_offset:2},rows:originalRows.slice(0,2)},
  {table_name:'builder_attempts',offset:2,has_more:false,model_projection:{next_offset:null},rows:originalRows.slice(2)}]
const dot=evidenceReport(pages)
assert(!dot.partial)
assert.deepEqual(dot.kits,read.evidence.kits)
assert.deepEqual(dot.summary.kits.playable,{count:1,of:1,percent:100})
assert.equal(evidenceReport(pages.slice(0,1)).summary.kits.playable.percent,null)
assert.throws(()=>evidenceReport([{table_name:'other',rows:[]}]))
const privateInput=evidenceReport([...originalRows,{...originalRows[0],steps:JSON.stringify({[privacyCanary]:Math.floor(now/minute)})}])
assert(privateInput.partial&&privateInput.skipped===1)
assert(!JSON.stringify(privateInput).includes(privacyCanary))
console.log('PASS cross-visit exact match, one provisional picker attempt, deduplication, separate V60 counts, owner and reader totals')

let next=60
for(const steps of [
  ['chooser.open'],['chooser.open','chooser.cancel'],['chooser.open','upload.interrupted'],
  ['chooser.open','build.abandoned'],['chooser.open','chooser.selected','file.zip'],
  ['chooser.selected','json.invalid'],['chooser.selected','package.missing'],['chooser.selected','file.too_large'],
  ['chooser.selected','package.selection'],['chooser.selected','registry.unavailable'],
  ['chooser.selected','package.combined','storage.batch_failed'],['chooser.selected','package.valid','storage.full'],
  ['chooser.selected','package.valid','site.overlap'],['preview.requested','preview.startup'],
  ['kit.requested','kit.storage_failed','kit.triggered'],['kit.requested','kit.prepare_failed'],
  ['kit.requested','kit.download_failed'],['kit.requested','kit.interrupted'],
  ['chooser.selected','package.unmatched','package.combined','storage.batch','preview.requested','preview.opened','preview.first_chunk'],
  ['draft.recovered','preview.requested','preview.opened','preview.playable'],
  ['publish.attempt','signin.required'],['publish.attempt','publish.started','publish.network'],
  ['publish.attempt','publish.started','publish.validation']
]){
  const flow=steps[0]==='publish.attempt'?'publish':steps[0]==='draft.recovered'?'retry':'import'
  const city=steps.includes('package.combined')
  await send(steps,{build:id(next++),attempt:id(next++),flow,scope:city?'district':'block',version:city?'city1':'place3'})
}
const {summary}=evidenceReport(all())
const b=summary.breakdown
assert.deepEqual(['unknown','interrupted','abandoned','canceled'].map(k=>b.picker[k].count),[1,1,1,1])
assert.equal(b.kit.success.count,2)
assert.equal(b.kit.failed.count,2)
assert.equal(b.kit.interrupted.count,1)
assert.equal(b.save.failed.count,3)
assert.equal(b.preview.success.count,3)
assert.equal(b.preview.failed.count,1)
assert.equal(b.publish.unknown.count,2)
assert.equal(b.publish.failed.count,1)
assert.equal(b.recovery.success.count,1)
assert.equal(summary.kits.playable.count,1)
for(const table of ['activity','journey_runs','journey_packets','replay_sessions','replay_chunks','creator_current'])
  assert.equal(count(table),0)
console.log('PASS failures, cancellation, interruption, explicit abandonment and unknown follow-up remain distinct from success and recovery')

// An unrelated standalone package can arrive through a resumed receipt's
// picker. Its file metadata wins even when the selection packet arrives late.
const navigation={attempt:id(901),build:id(902),flow:'navigation',scope:'unknown',
  resumed:false,file:'unknown',size:'unknown',version:'unknown'}
const trials=evidenceReport(all()).summary
for(const bad of [{flow:'import'},{file:'br_json'},{scope:'centre'},{resumed:true},{count:true}]){
  assert.equal((await query(packet(['draft.open'],{...navigation,...bad})))[0],400)
}
await send(['draft.open','draft.cancel','street.tap','street.found','ghost.failed','interior.kit'],navigation)
const afterNav=evidenceReport(all())
assert.deepEqual(afterNav.summary.breakdown,trials.breakdown)
assert.deepEqual(afterNav.summary.kits,trials.kits)
assert.deepEqual(afterNav.summary.failures,trials.failures)
assert.equal(afterNav.summary.navigation['ghost.failed'],1)
assert.equal(afterNav.summary.navigation['draft.open'],1)
assert(!afterNav.attempts.some(r=>r.flow==='navigation'))
const navSteps=afterNav.stages.filter(r=>r.flow==='navigation')
assert.equal(navSteps.length,6)
assert(navSteps.find(r=>r.step==='ghost.failed')?.error)
console.log('PASS linked navigation stages stay redacted and out of established conversion denominators')

const swapped=id(89)
await send(['chooser.open'],{attempt:swapped,build:primary,resumed:true,scope:'unknown'})
await send(['package.valid','package.unmatched'],{attempt:swapped,build:provisional,resumed:false})
await send(['chooser.selected'],{attempt:swapped,build:primary,resumed:true,scope:'unknown'})
assert.equal(all().find(r=>r.attempt===swapped).resumed,0)
assert.equal(all().find(r=>r.attempt===swapped).build,provisional)
const startBytes=db.prepare('PRAGMA page_count').get().page_count*4096
for(let d=0;d<7;d++){
  if(d)now+=day
  for(let i=0;i<perDay;i+=12){
    const checks=Array.from({length:Math.min(perDay-i,12)},(_,j)=>check('chooser.open',{attempt:id(1000+d*perDay+i+j)}))
    assert.equal((await query({...sample,checks}))[0],200)
  }
  assert.equal(count('builder_attempts'),perDay*(d+1))
  const last=all().at(-1)
  await send(['chooser.cancel'],{attempt:last.attempt})
  assert(Object.hasOwn(JSON.parse(all().at(-1).steps),'chooser.cancel'))
}
const bytes=db.prepare('PRAGMA page_count').get().page_count*4096-startBytes
assert((await owner()).evidence.partial)
assert.equal(evidenceReport(all()).fullDays.length,7)
now+=day
const limited=await owner()
assert(!all().some(r=>r.day===today))
assert.equal(count('builder_attempts'),6*perDay)
assert.equal(total(limited.rows),4)
assert.equal(limited.reasons[0].hits,1)
assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
db.exec('DROP VIEW builder_evidence_counts; DROP TABLE builder_attempts')
assert.equal((await query(sample))[0],503)
assert.equal(total((await owner()).rows),4)
assert.equal((await owner()).evidence,null)
assert.equal(count('activity')+count('journey_runs'),0)
Date.now=actual
db.close()
console.log('PASS seven UTC days ×',perDay,'admissions, updates at cap, partial reader, expiry, rollback and old reports. Fixture page growth:',bytes,'bytes')
