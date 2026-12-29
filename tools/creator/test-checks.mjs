// No player database, credentials, network service, clock or external model.
import assert from 'node:assert/strict'
import {api} from '../../worker/api.js'
import {createChecks} from '../../src/creator/checks.js'
import {outcomes,validCheck} from '../../src/creator/check-codes.js'
import {inspectFile,checkContext,storageStep,publicationStep} from '../../src/creator/check-file.js'
import {setup} from './env.mjs'
const {db,env,state,req}=setup()
state.atlas.kit={basis:{source:'a'.repeat(64)}}
const sample={scope:'block',step:'package.missing',flow:'import',file:'br_json',size:'to96k',version:'place3'}
const body={checks:[sample],mode:'optin',platform:'mobile'}
const query=async (data=body,user='',extra={},url='build-checks',origin='https://playtest.invalid')=>{
  const r=req(url,user,data)
  r.headers.set('origin',origin)
  r.headers.set('content-type','application/json')
  r.headers.delete('x-visit')
  for(const [key,value] of Object.entries(extra))r.headers.set(key,value)
  const response=await api(r,env,state)
  return [response.status,await response.json()]
}
const read=async()=> (await query(null,'curator'))[1]
assert.equal((await query(null))[0],403)
assert.equal((await query(null,'guest'))[0],403)
assert.equal((await query(null,'curator',{},'build-checks?from=2026-02-31'))[0],400)
for(const [user,headers] of [['curator',{}],['',{'x-br-test':'1'}],['',{cookie:'__Host-br-no-stats=1'}]]){
  assert.deepEqual(await query(body,user,headers),[200,{excluded:true}])
}
assert.equal((await read()).rows.length,0)
assert.equal((await query(body,'',{},'build-checks','https://different.invalid'))[0],403)
assert.equal((await query(body,'',{'x-junction':'0'}))[0],403)
assert.equal((await query(body,'',{'content-type':'text/plain'}))[0],400)
assert.equal((await query(body,'',{},'build-checks?site=here'))[0],400)
for(const invalid of [
  {...body,mode:'default'},{...body,platform:'iPhone 17'}, {...body,run:'x'}, {...body,checks:[]},
  {...body,checks:Array(17).fill(sample)}, {...body,checks:[sample,sample],mode:'once'},
  {...body,checks:[{...sample,step:'preview.playable'}],mode:'once'},
  ...[{file:'test.json'}, {step:'__proto__'}, {step:'package.error'}, {scope:'Helsinki'},
       {lat:55}, {version:'place4'}, {message:'draft data'}, {package:{}}, {flow:'renew',step:'publish.complete'},
       {step:'renew.complete'}, {flow:'author'}, {size:15999}, {name:'x'.repeat(5000)}].map(extra=>({...body,checks:[sample,{...sample,...extra}]}))
]){
  assert.equal((await query(invalid))[0],400)
}
assert.equal((await read()).rows.length,0)
const concurrent=await Promise.all(Array.from({length:15},()=>query()))
assert(concurrent.every(([status])=>status===200))
assert.deepEqual((await read()).rows,[{...sample,release:'aaaaaaaaaaaa',platform:'mobile',mode:'optin',hits:15}])
assert.equal((await query({...body,mode:'once'}))[0],200)
assert.equal((await read()).rows.length,2)
assert.equal(db.prepare('SELECT count(*) n FROM activity').get().n,0)
assert.equal(db.prepare('SELECT count(*) n FROM journey_runs').get().n,0)
assert.deepEqual(db.prepare('PRAGMA table_info(builder_checks)').all().map(c=>c.name),
  ['day','release','platform','mode','flow','scope','step','file','size','version','hits'])
db.exec("UPDATE builder_checks SET day='2000-01-01'")
assert.deepEqual((await read()).rows,[])
assert.equal(db.prepare('SELECT count(*) n FROM builder_checks').get().n,0)
for(const step of Object.keys(outcomes)){
  assert(validCheck({...sample,step,flow:step.startsWith('renew.')?'renew':/^(publish|signin)\./.test(step)?'publish':'import'}))
}
console.log('PASS bounded reports, fixed schema, bad-data rejection, owner-only counts, QA exclusions, concurrent increments, 30-day purge')

const events={},requests=[],nav={onLine:true},prefs=new Map()
const win={sessionStorage:{setItem:(k,v)=>prefs.set(k,v),removeItem:k=>prefs.delete(k),getItem:k=>prefs.get(k)},
  addEventListener:(type,fn)=>events[type]=fn,
  fetch:async (path,init)=>{
    assert.equal(path,'/api/build-checks')
    assert.equal(init.referrerPolicy,'no-referrer')
    assert.deepEqual(Object.keys(init.headers).sort(),['Content-Type','X-Junction'])
    requests.push(JSON.parse(init.body))
    return Response.json({ok:true})
  }}
const testing={active:false},options={active:true,platform:'desktop',win,nav,testing}
const checks=createChecks(options)
checks.record('file.zip')
checks.flush()
assert.equal(requests.length,0)
assert.equal(checks.enabled(),false)
assert.equal(await checks.once('file.zip',{...sample,name:'private',trial:false}),true)
assert.deepEqual(requests.pop(),{mode:'once',checks:[{...sample,step:'file.zip'}],platform:'desktop'})
assert.equal(checks.enabled(),false)
checks.set(true)
assert.equal(createChecks(options).enabled(),true)
checks.record('package.missing',{...sample,secret:'ignore',url:'private',site:'unknown',raw:'personal'})
checks.record('unknown')
checks.record('preview.playable',{trial:true})
checks.flush()
assert.deepEqual(requests.pop(),{...body,platform:'desktop'})
nav.onLine=false
for(let i=0;i<60;i++)checks.record('registry.unavailable',sample)
checks.flush()
assert.equal(requests.length,0)
nav.onLine=true
checks.flush()
assert.equal(requests.length,3)
assert(requests.every(packet=>packet.checks.length===16))
requests.length=0
nav.onLine=false
checks.record('json.invalid',sample)
checks.set(false)
nav.onLine=true
checks.flush()
assert.equal(requests.length,0)
assert.equal(prefs.size,0)
for(const overrides of [{testing:{active:true}},{active:false},{nav:{globalPrivacyControl:true}},{nav:{doNotTrack:'1'}}]){
  const no=createChecks({...options,...overrides})
  no.set(true)
  no.record('file.zip',sample)
  no.flush()
  assert.equal(await no.once('file.zip',sample),false)
  assert.equal(no.enabled(),false)
}
checks.set(true);testing.active=true;testing.onBlock()
assert.equal(checks.enabled(),false)
assert.equal(requests.length,0)
console.log('PASS off by default, explicit one-off, revocation, offline cap and recovery, no visit headers, trials, exclusions and privacy signals')

const test=async (data,expected,name='private.br.json',known)=>{
  const ctx=checkContext(known),sent=[]
  const result=await inspectFile(new File([data],name),ctx,step=>sent.push(step))
  assert.equal(result.step,expected)
  assert(sent[0]==='chooser.selected')
  assert(!JSON.stringify(ctx).includes('private'))
  if(result.raw!=null)assert.deepEqual(Buffer.from(result.raw),Buffer.from(data))
}
await test('','file.empty')
await test('bad','file.extension','model.obj')
await test('PK\x03\x04','file.zip')
await test('a','file.zip','kit.zip')
await test('{"x"','json.invalid')
await test(Buffer.from([255,255,1]),'json.invalid')
await test('\uFEFF{ }','package.contract')
await test('null','package.contract')
await test('{"format":"base-reality.place/96"}','package.version')
await test('{"format":"base-reality.place/3"}','package.missing')
await test('{"format":"base-reality.city/1","chunks":[]}','package.missing_chunk')
await test('{"format":"base-reality.place/3"}','package.selection','private.json',{renewCity:'123'})
await test('{"format":"base-reality.place/3"}'+' '.repeat(1048576),'file.place_limit')
assert.equal((await inspectFile({size:16777217,name:'a.json'},checkContext(),()=>{})).step,'file.too_large')
assert.equal((await inspectFile({size:1024,name:'a.json',arrayBuffer:()=>Promise.reject(Error())},checkContext(),()=>{})).step,'file.read')
assert.equal(storageStep({name:'QuotaExceededError'},true),'storage.batch_full')
assert.equal(storageStep({name:'SecurityError'}),'storage.unavailable')
for(const [status,key] of [[401,'auth'],[403,'auth'],[409,'conflict'],[429,'limited'],[400,'validation'],[500,'network'],[0,'network']])
  assert.equal(publicationStep({status}),'publish.'+key)
console.log('PASS format and size triage, exact byte preservation, scope mismatch and storage/publication categories')
db.close()
