// Real File bytes through the picker classifier, existing consent paths and
// the production handler with in-memory D1. No browser or user data needed.
import assert from 'node:assert/strict'
import {setup} from './env.mjs'
import {api} from '../../worker/api.js'
import {createChecks} from '../../src/creator/checks.js'
import {inputGrant} from '../../src/creator/check-codes.js'
import {inspectFile,suffixOf} from '../../src/creator/check-file.js'
import {archiveAttempt,archiveError} from '../../src/creator/archive-checks.js'
import {startAttempt} from '../../src/creator/build-path.js'
import {builderReport} from '../../src/creator/builder-evidence.js'
const {db,req,env,state}=setup()
const memory=()=>{
  const values=new Map()
  return {getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)}
}
const deliveries=[],traces=[],canary='private-artifact-7X'
const trace=Object.assign((k,v)=>traces.push([k,v]),{enabled:()=>true})
const nav={onLine:true,userAgent:'Chrome/139 TwitterAndroid'}
const win={localStorage:memory(),sessionStorage:memory(),fetch:async(url,init)=>{
  assert.equal(url,'/api/build-checks')
  assert(!init.body.includes(canary))
  assert.equal(init.referrerPolicy,'no-referrer')
  assert(Buffer.byteLength(init.body)<=4096)
  deliveries.push(JSON.parse(init.body))
  return Response.json({ok:true})
}}
const opts={win,nav,trace,platform:'mobile',active:true}
const checks=createChecks(opts)
const call=async(body,user='',headers={})=>{
  const r=req('build-checks',user,body)
  r.headers.set('content-type','application/json')
  r.headers.delete('x-visit')
  for(const [k,v] of Object.entries(headers))r.headers.set(k,v)
  const result=await api(r,env,state)
  return [result.status,await result.json()]
}
async function pick(ext,bytes,expected,rest=[],flow='import'){
  const ctx={...startAttempt({},flow),probe:checks.inspection()}
  const file=new File([bytes],canary+ext)
  const result=await inspectFile(file,ctx,(step,c)=>checks.record(step,c))
  if(result.step)checks.record(result.step,ctx)
  assert.equal(result.step,expected)
  for(const step of rest)checks.record(step,ctx)
  checks.flush()
  return ctx
}
assert.equal(suffixOf('St. View 1.0.br.JSON'),'br_json')
for(const x of ['.br.json.txt','.json.br.json','.json.json','.br.json.zip','.br.json (2).json','.zip.json','.json.exe'])
  assert.equal(suffixOf(canary+x),'double')
await pick('.zip','PK\u0003\u0004','file.zip')
assert(!deliveries.length)
checks.setLinked(true)
const key='br.builder-links.1',before=JSON.parse(win.localStorage.getItem(key))
delete before.inspection
win.localStorage.setItem(key,JSON.stringify(before))
await pick('.br.json.txt','PK\u0003\u0004','file.extension')
checks.record('assistant.codex',startAttempt())
checks.flush()
assert(!checks.inspection()&&checks.linked())
assert(deliveries.length&&deliveries.every(d=>!d.detail&&d.checks.every(r=>!r.input&&r.step!=='assistant.codex')))
deliveries.length=0
checks.setLinked(true)
const contents=JSON.stringify({name:canary,format:'base-reality.place/3',pin:'x',selection:{kind:'area'},detail:'',credit:canary,joins:[],meshes:[],objects:[]})
await pick('.BR.JSON','PK\u0003\u0004','file.zip')
await pick('.json.json','{','json.invalid')
await pick('.txt','%PDF-','file.extension')
await pick('.zip','<html>'+canary,'file.zip')
await pick('.br.json','','file.empty')
await pick('.br.json','{}','package.contract')
await pick('.br.json',new Uint8Array([0xff,216,255]),'json.invalid')
await pick('.json','{"format":"unexpected"}','package.version')
await pick('.br.json','{"format":"base-reality.place/3"}','package.missing')
const prefix=new File(['{}',' '.repeat(16*1024*1024)],canary+'.json')
prefix.arrayBuffer=()=>{throw Error('Do not read oversized body')}
const large={...startAttempt(),probe:true}
const inspected=await inspectFile(prefix,large,(step,c)=>checks.record(step,c))
checks.record(inspected.step,large)
assert.deepEqual([inspected.step,large.size,large.detected],['file.too_large','over16m','json_like'])
await pick('.br.json',contents,undefined,['registry.ready','package.valid','site.overlap'])
await pick('.br.json',contents,undefined,['registry.unavailable'])
await pick('.br.json',contents,undefined,['package.valid','storage.full'])
const resume=await pick('.json',contents,undefined,['package.valid','storage.saved'])
assert(checks.recorded(resume))
checks.record('input.playable',resume)
await pick('.BR.json',contents,undefined,['package.valid','storage.saved','preview.requested','preview.opened'])
await pick('.br.json',contents,undefined,['package.valid','storage.saved','preview.requested','preview.opened','preview.playable'])
await pick('.json',contents,undefined,['upload.interrupted'])
await pick('.zip','PK\u0003\u0004','file.zip',[],'renew')
checks.record('chooser.cancel',startAttempt())
// A validated private receipt has no filename, picker event or manual
// conversion. Stage bins measure the stamps, not when the app reopened.
const pilot={...startAttempt({scope:'block'}),clock:Date.now()+1}
for(const step of ['kit.requested','kit.prepared','transfer.x','kit.triggered','kit.confirmed','assistant.codex','delivery.enabled','delivery.started','delivery.report','delivery.checking'])
  checks.record(step,pilot)
checks.record('delivery.available',{...pilot,latency:16*60000})
checks.record('delivery.received',{...pilot,latency:305000})
checks.record('delivery.playable',{...startAttempt(pilot),scope:'block'})
checks.record('channel.'+canary,pilot)
checks.flush()
const sample=deliveries.find(p=>p.checks.some(c=>c.input))
assert(sample?.detail===inputGrant)
for(const [user,h] of [['curator',{}],['',{'x-br-test':'1'}],['',{dnt:'1'}],['',{'sec-gpc':'1'}]])
  assert.deepEqual(await call(sample,user,h),[200,{excluded:true}])
for(const b of [{...sample,detail:undefined},{...sample,detail:canary}])
  assert.equal((await call(b))[0],400)
const first=sample.checks.find(c=>c.input)
for(const v of [['json',canary],['other','text',canary],[canary,'text'],{name:canary},null])
  assert.equal((await call({...sample,checks:[{...first,input:v}]}))[0],400)
assert.equal((await call({...sample,checks:[{...first,filename:canary}]}))[0],400)
for(const p of [...deliveries].reverse()){
  for(let i=0;i<2;i++)assert.equal((await call(p))[0],200,JSON.stringify(p.checks.map(r=>r.step)))
}
const rows=db.prepare('select * from builder_attempts order by slot desc').all()
const data=builderReport(rows)
assert(!data.partial)
const {files}=data
const paths=data.returns
assert.equal(paths.length,1)
assert.ok(paths[0].confirmed&&paths[0].assistant&&paths[0].opted&&paths[0].started&&paths[0].reported&&paths[0].checking&&
  paths[0].available&&paths[0].retrieved&&paths[0].privateFrame&&paths[0].playable&&paths[0].fromLink)
assert.equal(paths[0].channel,'x')
assert.equal(paths[0].manual,false)
assert.equal(paths[0].buildTime,'15to30m')
assert.equal(paths[0].pickupDelay,'5to15m')
assert.ok(!data.kits[0].chooser&&!data.kits[0].playable)
const count=(f=()=>true)=>files.filter(f).reduce((a,r)=>a+r.hits,0)
assert.equal(count(),18)
assert.equal(count(r=>r.validation==='accepted'),4)
assert.equal(count(r=>r.playable==='observed'),2)
assert.equal(count(r=>r.code==='site.overlap'&&r.validation==='rejected'),1)
assert.equal(count(r=>r.suffix==='br_json'&&r.detected==='zip'&&r.code==='file.zip'),1)
assert.equal(count(r=>r.suffix==='double'&&r.detected==='json_like'&&r.code==='json.invalid'),1)
assert.equal(count(r=>r.validation==='interrupted'),1)
assert.equal(count(r=>r.later==='storage.full'),1)
assert.equal(count(r=>r.playable==='not_applicable'&&r.flow==='renew'),1)
assert.equal(count(r=>r.code==='registry.unavailable'&&r.validation==='unverified'),1)
const sql=db.prepare('select * from builder_file_counts').all()
assert.equal(sql.reduce((n,r)=>n+r.attempts,0),18)
assert.equal(sql.filter(r=>r.playable==='observed').reduce((n,r)=>n+r.attempts,0),2)
assert.deepEqual((await call(null,'curator'))[1].evidence.files,files)
assert.equal(db.prepare('select count(*) n from builder_checks').get().n,0)
assert(!JSON.stringify({sql,rows,data,traces}).includes(canary))
assert(!traces.some(([,v])=>v.input||v.detected||v.suffix))
assert(!JSON.stringify(data).includes(first.attempt))
// The older exterior, room and ZIP recovery pickers never add imports
// to the .br.json funnel. A valid room only counts after its draw.
const offset=deliveries.length
const original=new File([new Uint8Array([80,75,3,4]),canary],canary+'.zip')
let drew=0
for(const [kind,result] of [['room','accepted'],['original','restored'],['exterior','placement'],['room',Error('This package belongs to a different entrance.')]]){
  const done=archiveAttempt(checks,original,kind,kind==='room'?'interior':'block',f=>{f();drew++})
  done(result)
  done('accepted') // repeated callback must not change the first outcome
}
await new Promise(r=>setImmediate(r))
checks.flush()
assert.equal(drew,1)
assert.equal(archiveError(Error(canary)),'schema')
for(const p of deliveries.slice(offset).reverse())assert.equal((await call(p))[0],200)
const combined=builderReport(db.prepare('select * from builder_attempts order by slot desc').all())
const legacy=combined.files.filter(r=>r.archive)
assert.equal(legacy.length,4)
assert(legacy.every(r=>r.detected==='zip'&&r.suffix==='zip'&&r.hits===1))
assert(legacy.some(r=>r.archive==='archive.original'&&r.playable==='not_applicable'&&r.code==='archive.restored'))
assert(legacy.some(r=>r.archive==='archive.room'&&r.playable==='observed'&&r.code==='archive.accepted'))
assert(legacy.some(r=>r.archive==='archive.room'&&r.code==='archive.mismatch'))
assert.deepEqual(combined.returns,paths)
const counted=db.prepare('select * from builder_file_counts').all()
assert.equal(counted.reduce((n,r)=>n+r.attempts,0),22)
assert.equal(counted.filter(r=>r.playable==='observed').reduce((n,r)=>n+r.attempts,0),3)
assert(!JSON.stringify({counted,combined}).includes(canary))
checks.setLinked(false)
assert.equal(archiveAttempt(checks,original,'room','interior'),undefined)
assert(!checks.recorded(resume))
checks.setLinked(true)
assert(!checks.recorded(resume))
db.close()
console.log('PASS 18 current and 4 legacy picker attempts, 2 current and 1 legacy playable, no double count, unknown exits, no raw names or contents, historical and withdrawn consent, owner privacy')
