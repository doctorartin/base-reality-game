// Real registry + geographic starter. Only isolated, throwaway test stores.
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync as file} from 'node:fs'
import {setup} from './env.mjs'
import {api} from '../../worker/api.js'
import {deliverySweep} from '../../worker/delivery.js'
import {guideIndex} from '../../src/creator/geo-data.js'
import {geographicPlan} from '../../src/creator/geo-plan.js'
import {nativePlan} from '../../src/creator/native-plan.js'
import {checkPackage} from '../../src/creator/contract.js'
import {binding,capability,decode,encode,proofInput,senderKeys,correctBasis,fingerprint,pilot,receiverKeys,packetLimit,returnWindow,seal,unseal,utf8} from '../../src/creator/delivery-protocol.js'

const {db,env,atlas,send,state}=setup({asyncRun:true})
env.BR_PRIVATE_RETURN='on'
const basis={source:'a'.repeat(64),renderer:'b'.repeat(64),schema:'c'.repeat(64)}
state.atlas.kit={basis}
const g=guideIndex(JSON.parse(gunzipSync(file('src/creator/geographic-guides.gz'))))
const {choices}=geographicPlan(atlas,g,[],[12.992765,55.5947009])
const {site}=choices[0],{selection,pin}=site
assert.ok(pilot(site))
assert.ok(!pilot(choices[1].site))
const pkg={...nativePlan(site,{lookup:'unavailable',vectors:[]},'Test loc'),play:{version:1,autoActivities:false},basis}
checkPackage(pkg,site,false)
const {key,publicKey}=await receiverKeys()
assert.equal(key.extractable,false)
const scope=await binding(site,basis)
const expected=JSON.stringify(pkg)
const receipt={key,scope}
const origin='https://playtest.invalid',ua='10000000-0000-4000-8000-000000000001'
async function job(){
  const reader=capability('brr'),{token:writer,sender}=await senderKeys()
  const payload={action:'open',publicKey,basis,selection,pin,writer:await fingerprint(sender)}
  return {reader,writer,sender,payload}
}
async function request(path,bearer,body,extra={},method='POST',code=null){
  const headers={'content-type':'application/json',authorization:'Bearer '+bearer,...extra}
  for(const [k,v] of Object.entries(extra))if(v===null)delete headers[k]
  const req=new Request(origin+'/api/creator/'+path,{method,headers,body:method==='GET'?undefined:typeof body==='string'?body:JSON.stringify(body)})
  const resp=await api(req,env,state)
  const data=await resp.json()
  if(code)assert.equal(resp.status,code,path.split('?')[0]+' '+(data.error||Object.keys(data).join(',')))
  const out=JSON.stringify(data)
  assert.ok(!out.includes(bearer)&&!out.includes(pkg.name))
  if(resp.status===200)assert.match(resp.headers.get('cache-control')||'',/no-store/)
  return {code:resp.status,...data}
}
const claim=(j,action='open',code=200,extra={})=>request('delivery',j.reader,typeof action==='object'?action:
  action==='open'?j.payload:{action},{origin,'x-junction':'16','x-visit':ua,...extra},'POST',code)
async function sign(j,stage,raw,url=origin){
  const key=await crypto.subtle.importKey('pkcs8',decode(j.writer.slice(4)),
    {name:'ECDSA',namedCurve:'P-256'},false,['sign'])
  const proof=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,await proofInput(url,scope,stage,raw))
  return {'x-br-scope':scope,'x-br-stage':stage,'x-br-sender':j.sender,'x-br-signature':encode(proof)}
}
async function post(j,stage='started',code=200,body,extra={}){
  const data=body??(stage==='deliver'?expected:{stage})
  const raw=typeof data==='string'?data:JSON.stringify(data)
  return request('receive','absent',raw,{authorization:null,...await sign(j,stage,raw),...extra},'POST',code)
}
const catalog=async()=>(await send('creator/catalog'))[1].reservations
const row=()=>db.prepare('SELECT * FROM creator_inbox LIMIT 1').get()
const A=await job(),B=await job()
delete env.BR_PRIVATE_RETURN
await claim(A,'open',403)
assert.equal(row(),undefined)
env.BR_PRIVATE_RETURN='on'
const a=await claim(A)
assert.equal(a.scope,scope)
assert.equal(a.expires-a.now,returnWindow)
assert.equal((await claim(A,'check')).state,'ready')
assert.equal((await claim(A,'take')).packet,null)
assert.equal((await catalog()).length,0)
assert.ok(!JSON.stringify(row()).includes(A.reader)&&!JSON.stringify(row()).includes(A.writer))
await claim(B)
await claim({...A,reader:B.writer},'take',403)
await post({...A,writer:B.writer},'started',403)
const naked=JSON.stringify({stage:'started'})
for (const [headers,body] of [
  [await sign(A,'started',naked,'https://other.invalid'),naked],
  [{...await sign(A,'checking',naked),'x-br-stage':'started'},naked],
  [await sign(A,'started',naked),naked+' ']
])await request('receive','absent',body,{authorization:null,...headers},'POST',403)
assert.equal(row().retries,0,'incorrect signature, body or host cannot exhaust real delivery')

for(const extra of [{origin},{'x-junction':'16'},{'x-visit':ua},{cookie:'session=example'},
    {'x-br-edit':'1'},{'x-br-rights':'confirmed'},{'oai-authenticated-user-id':'member'},
    {'x-br-scope':'b'.repeat(64)},{'content-type':'text/plain'},{authorization:'Bearer invalid'},{'x-br-signature':null},{'x-br-sender':null}])
  await post(A,'started',403,undefined,extra)
await request('receive?simulate=true',A.writer,{stage:'started'},{'x-br-stage':'started','x-br-scope':scope},'POST',403)
await claim(A,'check',403,{origin:null})
await claim(A,'revoke',403,{origin:'https://other.invalid'})
await request('publish',A.writer,{package:pkg},{},'POST',403)
assert.equal((await catalog()).length,0)
const race=await Promise.all([post(A,'started',null),post(B,'started',null)])
assert.deepEqual(race.map(r=>r.code).sort(),[200,409])
const [first,other]=race[0].code===200?[A,B]:[B,A]
const live=await catalog()
assert.equal(live.length,1)
assert.ok(live[0].building&&live[0].reserved)
assert.ok(!/reader|writer|secret|checksum|scope|public_key|packet|started|uid|visitor/.test(JSON.stringify(live)))
assert.equal((await send('creator/reserve-area','another',{selection}))[0],409)
const stamp=(await claim(first,'check')).updated
await post(first)
assert.equal((await claim(first,'check')).updated,stamp)
await post(first,'checking')
assert.equal((await claim(first,'check')).state,'checking')
await post(first,'deliver',413,' '.repeat(packetLimit+1))
await post(first,'deliver',422,'[invalid')
await post(first,'deliver',409,{...pkg,pin:'stale'})
await post(first,'deliver',409,{...pkg,update:{revision:1}})
await post(first,'deliver',409,{...pkg,selection:choices[1].selection})
await post(first,'deliver',422,{...pkg,street:{}})
assert.equal((await claim(first,'take')).packet,null)
await post(first,'deliver')
await post(first,'deliver') // lost ack, identical bytes
await post(first,'deliver',409,{...pkg,name:'A replacement'})
assert.equal((await catalog()).length,0)
assert.equal((await claim(other,'take')).packet,null)
delete env.BR_PRIVATE_RETURN
const saved=await claim(first,'take')
env.BR_PRIVATE_RETURN='on'
assert.equal(saved.state,'received')
assert.ok(!JSON.stringify(saved).includes(selection.block))
assert.ok(saved.started<=saved.updated)
assert.equal(new TextDecoder().decode(await unseal(saved,receipt)),expected)
await assert.rejects(unseal(saved,{key,scope:'wrong-binding'}))
await assert.rejects(unseal(saved,{scope,key:(await receiverKeys()).key}))
await assert.rejects(unseal({...saved,checksum:'bad'},receipt))
await claim(first,'revoke')
await claim(first,'revoke')
await claim(first,'check',403)
await post(first,'deliver',403)
await post(other,'started')
assert.equal((await catalog()).length,1)
await claim(other,'revoke')
assert.equal((await catalog()).length,0)
console.log('PASS delivery · encrypted exact bytes, scope, auth, invalid/oversize, concurrent active grants, idempotency, revocation')

const C=await job()
await claim(C)
await post(C)
db.exec('UPDATE creator_inbox SET active_until=1')
assert.equal((await catalog()).length,0)
await post(C)
assert.equal((await catalog()).length,0,'retry of previous stage cannot extend countdown')
db.exec('UPDATE creator_inbox SET expires=1')
await post(C,'deliver',403)
await claim(C,'take',403)
await deliverySweep(env.DB,Date.now())
assert.equal(row(),undefined)
const D=await job()
await claim(D,'open',200,{'x-br-test':'1'})
await post(D)
assert.equal((await catalog()).length,0,'quiet QA never marks the public map')
await claim(await job(),'open',429)
for(let i=0;i<10;i++)await claim(D,'check')
await claim(D,'check',429)
await claim(D,'revoke')
db.exec('DELETE FROM creator_inbox_budget')
const stale=await job()
await claim(stale)
const hold=(await send('creator/reserve-area','local',{selection}))[1]
assert.ok(hold.ref)
await post(stale,'deliver',409)
assert.equal((await claim(stale,'check')).state,'ready')
await send('creator/release-area','local',hold)
const capacity=await seal(new Uint8Array(packetLimit),publicKey,scope)
assert.ok(capacity.length<351000)
await claim(stale,'revoke')
const tiny=await job()
const real=env.DB.prepare
env.DB.prepare=s=>{
  const stmt=real(s)
  if(s==='SELECT count(*) n FROM creator_inbox'){
    const orig=stmt.all;stmt.all=async()=>({...await orig(),meta:{size_after:320000001}})
  }
  return stmt
}
await claim(tiny,'open',429)
env.DB.prepare=real
await claim(tiny)
env.DB.prepare=s=>{if(s.includes('SET state='))throw Error('sensitive storage error');return real(s)}
const fault=await post(tiny,'deliver',503)
assert.ok(!fault.error.includes('sensitive'))
env.DB.prepare=real
assert.equal((await claim(tiny,'check')).state,'ready')
await post(tiny,'deliver')
assert.equal((await claim(tiny,'check')).state,'received')
await claim(tiny,'revoke')
for(let i=0;i<24;i++){
  if(i===12)db.exec('UPDATE creator_inbox_budget SET minute=minute-1')
  await claim(await job(),'open',200,{'x-visit':crypto.randomUUID()})
}
await claim(await job(),'open',429,{'x-visit':crypto.randomUUID()})
assert.equal(db.prepare('SELECT count(*) n FROM creator_inbox').get().n,24)
assert.equal((await catalog()).length,0)
assert.equal(db.prepare('SELECT count(*) n FROM creator_versions').get().n,0)
await deliverySweep(env.DB,Date.now()+returnWindow+1)
assert.equal(row(),undefined)
console.log('PASS delivery · expiry, backpressure, headroom, QA exclusion, failed write and retry, hard 24 ×',capacity.length,'byte envelope cap, no publication')
