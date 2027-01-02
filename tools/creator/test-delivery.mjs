// Real registry + geographic starter. Only isolated, throwaway test stores.
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync as file} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {activityCell,cellPoint,recentBuild,recentWindow} from '../../src/creator/build-activity.js'
import {exactBuild,hudBuild,buildStatus} from '../../src/creator/build-path.js'
import {addSender} from '../../src/creator/delivery-kit.js'
import {conciergeKit} from '../../src/creator/concierge.js'
import {setup} from './env.mjs'
import {api} from '../../worker/api.js'
import {deliverySweep} from '../../worker/delivery.js'
import {guideIndex} from '../../src/creator/geo-data.js'
import {geographicPlan} from '../../src/creator/geo-plan.js'
import {nativePlan} from '../../src/creator/native-plan.js'
import {checkPackage} from '../../src/creator/contract.js'
import {replacementKey,signedReceipt,makeNavigation,returnBinding,readBuildUrl,buildUrl,acceptsBuild,fileStamp,reportLimit,binding,capability,decode,encode,proofInput,senderKeys,correctBasis,fingerprint,returnArea,returnDuration,receiverKeys,packetLimit,returnWindow,seal,unseal,utf8} from '../../src/creator/delivery-protocol.js'

// The request budget uses calendar minutes. An actual run may span several
// boundaries on a slow host, so exercise each boundary independently of CPU.
const clock=Date.now
let now=Date.UTC(2027,0,1,7,59,59,999)
Date.now=()=>now
const {db,env,atlas,send,state}=setup({asyncRun:true})
env.BR_PRIVATE_RETURN='on'
const basis={source:'a'.repeat(64),renderer:'b'.repeat(64),schema:'c'.repeat(64)}
state.atlas.kit={basis}
const g=guideIndex(JSON.parse(gunzipSync(file('src/creator/geographic-guides.gz'))))
const {choices}=geographicPlan(atlas,g,[],[12.992765,55.5947009])
const {site}=choices[0],{selection,pin}=site
assert.ok(choices.length>1)
assert.ok(choices.every(({site})=>returnArea(site)))
assert.ok(!returnArea({selection}))
assert.ok(!returnArea({...site,units:{...site.units,minutes:601}}))
assert.ok(!returnArea({...site,selection:{kind:'room'}}))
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
  const scope=j.scope||receipt.scope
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
assert.deepEqual(race.map(r=>r.code).sort(),[200,200])
const [first,other]=[A,B]
assert.deepEqual(await catalog(),[],'private progress is not public activity or a claim')
const lease=(await send('creator/reserve-area','another',{selection}))[1]
assert.ok(lease.ref)
assert.equal((await catalog()).length,1)
await post(other,'deliver',409)
await send('creator/release-area','another',lease)
assert.deepEqual(await catalog(),[])
const stamp=(await claim(first,'check')).updated
await post(first)
assert.equal((await claim(first,'check')).updated,stamp)
await post(first,'checking')
assert.equal((await claim(first,'check')).state,'checking')
await post(first,'deliver',413,' '.repeat(packetLimit+1))
await post(first,'deliver',422,'[invalid')
await post(first,'deliver',409,{...pkg,pin:'stale'})
await post(first,'deliver',409,{...pkg,update:{revision:1}})
await post(first,'deliver',409,{...pkg,selection:choices[1].site.selection})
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
assert.equal((await catalog()).length,0)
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
const E=await job()
await claim(E,'open',429) // Four grants in the same window, including quiet QA.
now++
await claim(E) // First millisecond of the new minute.
await claim(E,'revoke')
for(let i=0;i<10;i++)await claim(D,'check')
await claim(D,'check',429)
now+=60000
await claim(D,'check')
await claim(D,'revoke')
console.log('PASS delivery · grants 4/5 and reads 10/11, both reopen across a minute boundary')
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
  if(s==='SELECT count(*) n FROM creator_inbox WHERE state<3 OR packet IS NOT NULL'){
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
  if(i===12)now+=60000
  await claim(await job(),'open',200,{'x-visit':crypto.randomUUID()})
}
await claim(await job(),'open',429,{'x-visit':crypto.randomUUID()})
assert.equal(db.prepare('SELECT count(*) n FROM creator_inbox').get().n,24)
assert.equal((await catalog()).length,0)
assert.equal(db.prepare('SELECT count(*) n FROM creator_versions').get().n,0)
await deliverySweep(env.DB,Date.now()+returnWindow+1)
assert.equal(row(),undefined)
console.log('PASS delivery · expiry, backpressure, headroom, QA exclusion, failed write and retry, hard 24 ×',capacity.length,'byte envelope cap, no publication')

// Negotiated v2. Only a scoped writer can post an estimate, and only the
// issuing browser can read it. Work is never an exclusive claim.
db.exec('DELETE FROM creator_inbox_budget')
async function modern(reporting=true,area=site){
  const j=await job(),navigation=await makeNavigation([area],basis)
  Object.assign(j.payload,{selection:area.selection,pin:area.pin,navigation,reporting})
  j.scope=await returnBinding(area,basis,j.payload)
  return j
}
const v=await modern(),nav=v.payload.navigation
const manual=readBuildUrl(new URL(buildUrl(origin,nav)).hash)
assert.equal(manual.kind,'import')
const resume=readBuildUrl('#br-kit-'+nav)
assert.equal(resume.kind,'kit')
assert.equal(resume.navigation,manual.navigation)
assert.ok(!readBuildUrl('#br-kit-'+nav+'/'+'0'.repeat(64)))
assert.ok(await acceptsBuild(manual,pkg))
for(const wrong of [{update:{id:'b',revision:2}},{pin:'bad'},{selection:choices[1].site.selection},{basis:{...basis,source:'c'.repeat(64)}}])
  assert.ok(!await acceptsBuild(manual,{...pkg,...wrong}))
assert.notEqual(v.scope,scope)
await claim(v,{...v.payload,navigation:(await makeNavigation([choices[1].site],basis))},409)
const opened=await claim(v)
assert.equal(opened.scope,v.scope)
const value=(extra={})=>({stage:'progress',phase:'researching',percent:3,elapsedSeconds:0,minutes:25,
  at:now,confidence:'medium',...extra})
const say=(data,code=200)=>post(v,'progress',code,data)
for(const error of [{minutes:-1},{minutes:4000},{minutes:4.5},{percent:1.9},{percent:101},{percent:-1},
  {phase:'preview_ready'},{phase:'test\nprivate'},{confidence:'yes'},{elapsedSeconds:-23},{at:'time'},{extra:'private'}])
  await say(value(error),422)
await say('x'.repeat(257),413)
await say(value({at:now+60000}),409)
await say(value({at:now-600000}),409)
await say(value({elapsedSeconds:2500}),409)
assert.equal(row().retries,0)
const start=value()
await say(start)
await say(start)
assert.equal(row().reports,1)
assert.equal(row().active_until,0)
assert.deepEqual((await claim(v,'check')).report,start)
assert.deepEqual(await catalog(),[])
now+=1000
await say(value({percent:20,elapsedSeconds:1}),429)
now+=15000
const firstEstimate=value({phase:'modelling',percent:42,minutes:18,elapsedSeconds:16})
await say(firstEstimate)
await say(value({elapsedSeconds:1}),409)
await say(start,409)
now+=18000
await say(value({phase:'refining',percent:37,minutes:null,elapsedSeconds:34}))
now+=30000
await say(value({phase:'validating',percent:100,minutes:0,elapsedSeconds:64}))
const report=await claim(v,'take')
assert.equal(report.state,'checking')
assert.equal(report.report.percent,100)
assert.equal(report.started,start.at)
assert.equal(report.checking,now)
assert.equal(report.packet,null,'no fake local readiness at 100%')
await claim(v,'silence')
assert.equal((await claim(v,'check')).report,null)
await say(value(),403)
await post(v,'started',403)
// A new exterior checker can receive work begun before an upgrade. A
// newly issued pass would require the new basis, an existing pass must
// keep exactly the original one. This also covers the signed height path.
const older=state.atlas.kit
state.atlas.kit={basis:{...basis,schema:'e'.repeat(64)}}
const high=structuredClone(pkg)
high.street.panels=[{id:'spire',pattern:'vertical',material:'metal',grid:[3,22],tint:'#745336',
  net:[[[-3,7,-2],[3,7,-2]],[[-.5,330,0],[.5,330,0]]]}]
const highBytes=JSON.stringify(high)
await post(v,'deliver',409,{...high,basis:state.atlas.kit.basis})
const over=structuredClone(high)
over.street.panels[0].net[1][0][1]=10001
await post(v,'deliver',422,over)
assert.equal((await claim(v,'take')).packet,null)
const accepted=await post(v,'deliver',200,highBytes)
state.atlas.kit=older
assert.equal(accepted.version,2)
assert.equal(accepted.status,'accepted')
assert.equal(accepted.published,false)
assert.equal(accepted.requiresOriginalBrowser,true)
assert.equal(accepted.checksum,await fingerprint(highBytes))
assert.equal(accepted.previewUrl,buildUrl(origin,nav,await fileStamp(nav,accepted.checksum)))
const url=new URL(accepted.previewUrl),route=readBuildUrl(url.hash)
assert.equal(url.search,'?create=area')
assert.equal(url.origin,'https://playbasereality.com')
for(const part of [pkg.name,pin,accepted.checksum,v.scope,v.reader,v.writer,v.payload.writer,v.sender])assert.ok(!url.href.includes(part))
assert.equal(route.navigation,nav)
assert.ok(await acceptsBuild(route,high,highBytes))
assert.ok(!await acceptsBuild(route,high,highBytes+' '))
assert.ok(!readBuildUrl(url.hash+'/more'))
assert.ok(!readBuildUrl('#br-preview-'+nav))
assert.ok(!readBuildUrl(url.hash.replace('preview','import')))
await claim({...v,reader:nav},'take',403)
await claim({...v,reader:route.stamp},'take',403)
assert.equal(new TextDecoder().decode(await unseal(await claim(v,'take'),{scope:v.scope,key})),highBytes)
await claim(v,'collected')
assert.equal((await claim(v,'take')).packet,null)
assert.deepEqual(await post(v,'deliver',200,highBytes),accepted,'lost receipt after collection must still return same link')
await post(v,'deliver',409,highBytes+' ')
console.log('PASS signed private return across checker upgrade, exact 330 m packet, stale binding and excessive height rejected')
// Exercise the actual exported Python helper as well as Web Crypto.
// Only disposable keys on stdin, no live requests, secrets or file output
// in the test log. A renewal must replace only the binary signing file.
async function exportedSender(expected){
  const {code,...ack}=accepted
  const destination=url.origin
  const pass={version:2,scope:v.scope,origin:destination,navigation:nav,token:v.writer,
    reporting:true,expires:clock()+returnWindow}
  const files=addSender({'site.json':JSON.stringify(site),'work.json':expected,'map.json':'{}'},pass)
  conciergeKit(files,{name:'Sender test',navigation:nav,pass,origin:destination})
  const m=JSON.parse(files['manifest.json'])
  const task={'manifest.json':files['manifest.json'],'delivery.json':files['delivery.json'],
    'deliver.py':files['deliver.py'],[m.output]:expected,'place.br.json':expected,'checked.sha256':ack.checksum}
  const renewal=await senderKeys()
  const run=spawnSync('python3',['-I','-B','-c',String.raw`
import base64,contextlib,io,json,os,runpy,sys,tempfile
from pathlib import Path
from unittest.mock import patch
args=json.load(sys.stdin)
proofs=[]
class Isolated:
    def open(self,req,timeout):
        assert req.full_url==args['destination']+'/api/creator/receive'
        assert req.data==args['files']['place.br.json'].encode()
        h={k.lower():v for k,v in req.header_items()}
        assert h['x-br-stage']=='deliver' and h['x-br-scope']==args['scope']
        assert h['x-br-completion'].startswith('100.')
        proofs.append([h['x-br-signature'],h['x-br-completion'][4:]])
        response=io.BytesIO(json.dumps(args['ack']).encode())
        response.status=200
        return response
with tempfile.TemporaryDirectory() as root:
    before=Path.cwd()
    os.chdir(root)
    try:
        for name,value in args['files'].items():Path(name).write_bytes(value.encode())
        def send(key):
            Path('return.key').write_bytes(base64.b64decode(key))
            out=io.StringIO()
            sys.argv=['deliver.py','deliver']
            with patch('urllib.request.build_opener',return_value=Isolated()),contextlib.redirect_stdout(out):
                runpy.run_path('deliver.py',run_name='__main__')
            assert out.getvalue().strip()=='[Open your Base Reality preview]('+args['ack']['previewUrl']+')'
            assert key not in out.getvalue()
        for key in args['keys']:send(key)
        # An otherwise checked large file must leave a correct import
        # link, keep both complete copies and never call the transport.
        import hashlib
        files=[Path(json.loads(Path('manifest.json').read_bytes())['output']),Path('place.br.json'),Path('checked.sha256')]
        backup=[p.read_bytes() for p in files]
        large=backup[0].ljust(262145)
        try:
            for p,b in zip(files,[large,large,hashlib.sha256(large).hexdigest().encode()]):p.write_bytes(b)
            capture=io.StringIO()
            with patch('urllib.request.build_opener') as http,contextlib.redirect_stdout(capture):
                try:runpy.run_path('deliver.py',run_name='__main__')
                except SystemExit as e:assert e.code==1
                else:raise AssertionError()
                http.assert_not_called()
            result=capture.getvalue()
            assert 'No file was sent' in result and '#br-import-' in result and '#br-preview-' not in result
            assert all(p.read_bytes()==large for p in files[:2])
        finally:
            for p,b in zip(files,backup):p.write_bytes(b)
        # A renewal cannot repair or conceal altered original metadata.
        p=Path('delivery.json')
        p.write_text(json.dumps({**json.loads(p.read_bytes()),'scope':'0'*64}))
        try:send(args['keys'][1])
        except SystemExit:pass
        else:raise AssertionError()
        assert len(proofs)==2
    finally:os.chdir(before)
print(json.dumps(proofs))
`],{encoding:'utf8',timeout:30000,input:JSON.stringify({ack,destination,files:task,scope:v.scope,
    keys:[encode(files['return.key']),encode(replacementKey({...pass,token:renewal.token}))]})})
  assert.equal(run.status,0,'The exported sender did not produce both checked receipts')
  const proofs=JSON.parse(run.stdout)
  for(const [index,sender] of [v.sender,renewal.sender].entries()){
    assert.ok(await signedReceipt(sender,proofs[index][0],destination,v.scope,'deliver',utf8(expected)))
    assert.ok(await signedReceipt(sender,proofs[index][1],destination,v.scope,'complete-100',utf8(expected)))
    assert.ok(!await signedReceipt(sender,proofs[index][1],destination,v.scope,'deliver',utf8(expected)))
    assert.ok(!await signedReceipt(sender,proofs[1-index][0],destination,v.scope,'deliver',utf8(expected)))
  }
  console.log('PASS real bundled sender, original and replacement keys, file checks and receipt validation')
}
await exportedSender(highBytes)
await claim(v,'revoke')
await post(v,'deliver',403)
assert.deepEqual(await catalog(),[])
const quiet=await modern(false)
await claim(quiet)
await post(quiet,'progress',403,value())
await post(quiet,'started',403)
await post(quiet,'checking',403)
assert.equal((await post(quiet,'deliver')).status,'accepted')
await claim(quiet,'revoke')
const many=await modern()
await claim(many)
for(let i=0;i<reportLimit;i++){
  now+=20000
  await post(many,'progress',200,value({elapsedSeconds:(i+1)*20}))
}
now+=20000
await post(many,'progress',429,value({elapsedSeconds:(reportLimit+1)*20}))
assert.equal(row().retries,0)
await post(many,'deliver')
await post(many,'progress',409,value())
assert.equal(db.prepare('SELECT count(*) n FROM creator_versions').get().n,0)
await claim(many,'revoke')

// Blågransgatan: the owner's exact order of cells, also exercise the
// adjacent area with ten hours of work and sparse open water. No private
// export is needed. Validate every expansion and send real signed packets.
for(const [point,marker] of [
  [[12.9196328,55.5552697],'owner'],[[12.92125,55.55526],'limit'],[[-120,15],'ocean']
]){
  const plan=geographicPlan(atlas,g,[],point)
  for(let n=1;n<plan.choices.length;n++)plan.show(n)
  assert.ok(plan.choices.every(({site})=>returnArea(site)&&returnDuration(site,false)===returnWindow))
  const start=plan.choices[0].site,whole=plan.choices.at(-1).site
  assert.ok(whole.units.ids.length>2)
  if(marker==='limit')assert.equal(whole.units.minutes,600)
  if(marker==='ocean')assert.ok(whole.units.ids.length>10)
  const selected=marker==='owner'?plan.choices[1].site:whole
  if(marker==='owner'){
    assert.deepEqual(selected.units.ids,['malmo.803_1kjqnon','malmo.799_1w7kuxj'])
    assert.equal(selected.units.minutes,99)
  }
  const job=await modern(true,selected)
  now+=86400000
  if(marker==='ocean'){
    // The real map pins each survey before download. Even an approximate
    // area needs an authoritative record of the missing regional data.
    await claim(job,'open',409)
    const {patchKey}=await import('../../src/creator/geo-patch.js')
    const original=globalThis.fetch
    globalThis.fetch=async()=>{throw Error('No external tiles in this test')}
    try{
      for(const id of selected.units.ids){
        const [,x,y]=id.split('_')[0].split('.')
        const key=patchKey(+x,+y)
        if(!g.patch(key))continue
        const [status,data]=await send('creator/survey',null,{key})
        assert.equal(status,200)
        assert.equal(data.guide,null)
      }
    }finally{globalThis.fetch=original}
  }
  const opened=await claim(job)
  assert.equal(opened.scope,job.scope)
  assert.equal(opened.expires-opened.now,(marker==='owner'?120:selected.units.minutes+60)*60000)
  assert.ok(opened.expires<=opened.now+11*3600000)
  const build=s=>({...nativePlan(s,{lookup:'unavailable',vectors:[]},'Combined area'),
    play:{version:1,autoActivities:false},basis})
  const result=build(selected),bytes=JSON.stringify(result)
  checkPackage(result,selected,false)
  await post(job,'progress',200,value())
  assert.equal((await claim(job,'check')).report.percent,3)
  await post(job,'deliver',409,build(start))
  assert.deepEqual(await catalog(),[])
  now=opened.now+selected.units.minutes*60000
  const accepted=await post(job,'deliver',200,bytes)
  assert.equal(accepted.published,false)
  assert.equal(readBuildUrl(new URL(accepted.previewUrl).hash).navigation,job.payload.navigation)
  assert.equal(accepted.checksum,await fingerprint(bytes))
  assert.equal((await post(job,'deliver',200,bytes)).previewUrl,accepted.previewUrl)
  assert.equal(new TextDecoder().decode(await unseal(await claim(job,'take'),{key,scope:job.scope})),bytes)
  assert.equal((await claim(job,'check')).expires,opened.expires)
  now=opened.expires
  await post(job,'deliver',403,bytes)
  await claim(job,'take',403)
  await deliverySweep(env.DB,now+1)
  assert.equal(row(),undefined)
  console.log('PASS scoped return',marker,selected.units.ids.length,'units',selected.units.minutes,'minutes, fixed expiration, no claims')
}
// A public hammer describes recent, explicitly disclosed activity. No
// private material, owner, counts, progress, reservations or map revisions.
{
  const visible=async(expected=[])=>{
    const got=await request('activity','absent',null,{authorization:null,'content-type':null},'GET',200)
    assert.deepEqual(got,{code:200,cells:expected})
    assert.deepEqual(await catalog(),[])
  }
  const cell=activityCell(site.mark)
  assert.notDeepEqual(cellPoint(cell),site.mark)
  assert.deepEqual(activityCell(cellPoint(cell)),cell)
  assert.deepEqual(activityCell([180,0]),activityCell([-180,0]))
  for(const p of [[-180,90],[180,-90],[0,0],[179.998,-84],[13,55]]){
    const bin=activityCell(p)
    assert.deepEqual(activityCell(cellPoint(bin)),bin)
  }
  for(const v of [null,[],[1.5,5],[0,-1],[0,180000],['3',1],[360000,90000]])assert.equal(cellPoint(v),null)
  const local={returnStage:'started',returnTime:now,returnEnd:now+recentWindow*2}
  // The in-game shortcut follows a single authenticated return. The map
  // can be closed, the clock advanced and a newer ZIP saved in another tab.
  const issued={id:'original',build:'a',kit:true,navigation:'same',returnStage:'ready'}
  const newKit={...issued,build:'b',id:'newer',navigation:'annewKit'}
  const working={...issued,...local,report:{percent:48}}
  const delivered={id:'draft',build:'a',navigation:'same',status:'matched',mapPin:'atlas'}
  const summary=(...rows)=>({rows,choices:rows,newest:rows[0]})
  assert.equal(buildStatus(issued,now).label,'Resume build')
  assert.deepEqual(buildStatus({...issued,...local},now),{state:'building',label:'Building'})
  assert.equal(buildStatus(working,now).label,'Building 48%')
  assert.equal(buildStatus(working,now+recentWindow).label,'Last 48%')
  assert.equal(buildStatus(working,now,true).label,'Check return')
  for(const [patch,label] of [[{report:{percent:0}},'Building 0%'],[{report:{percent:100}},'Awaiting file'],
    [{returnStage:'received'},'Checking file'],[{returnStage:'saved'},'Saved ZIP'],[{reporting:false},'Reports off'],
    [{returnStage:'expired'},'Pass expired'],[{returnStage:'revoked'},'Return off'],[{returnBlocked:true},'Area taken']]){
    assert.equal(buildStatus({...working,...patch},now).label,label)
  }
  assert.equal(hudBuild(summary(newKit,working),null,now),working)
  assert.equal(hudBuild(summary(newKit,working),issued,now+recentWindow),working)
  assert.equal(hudBuild(summary(newKit,delivered),issued,now),delivered)
  assert.equal(buildStatus(delivered,now).state,'ready')
  for(const k of ['shared','missingPart','trial','stale','offline','error','conflict','pending','progress','legacy','playable']){
    assert.notEqual(buildStatus({...delivered,[k]:true},now).state,'ready')
  }
  for(const patch of [{build:'b'},{navigation:'newKit'},{revisionOf:'old'},{edit:true},{shared:true},{error:true}]){
    assert.equal(exactBuild([newKit,{...delivered,...patch}],issued),undefined)
  }
  console.log('PASS HUD start, latest percentage, stall, failure, muted, expiry, no premature preview, exact committed target')
  assert.ok(recentBuild(local,now))
  assert.ok(!recentBuild(local,now+recentWindow))
  for(const patch of [{returnEnd:now},{returnTime:now+60000},{reporting:false},{shared:true},{stale:true},
    ...['ready','received','saved','revoked','expired'].map(returnStage=>({returnStage}))])
    assert.ok(!recentBuild({...local,...patch},now))
  await visible()
  await request('activity?x=3','absent',null,{authorization:null},'GET',400)
  const openCell=async(test=false)=>{
    const j=await modern()
    j.payload.signal=true
    const a=await claim(j,'open',200,test?{'x-br-test':'1'}:{})
    assert.equal(!!a.signal,!test)
    assert.equal(a.scope,j.scope)
    return j
  }
  now+=60000
  const legacy=await modern(),quiet=await openCell(true)
  await claim(legacy)
  await post(legacy)
  await post(quiet)
  await visible()
  await claim(legacy,'revoke')
  await claim(quiet,'revoke')
  const j=await openCell()
  await visible()
  await post(j,'started',403,undefined,{'x-br-signature':'invalid'})
  await visible()
  await post(j)
  await post(j)
  assert.equal((await claim(j,'check')).report,null)
  await visible([cell])
  const other=await openCell()
  await post(other,'progress',200,value({percent:54}))
  await visible([cell])
  await claim({...j,reader:capability('brr')},'hide',403)
  await claim(other,'revoke')
  await visible([cell])
  now+=recentWindow-1
  await visible([cell])
  now+=1
  await visible()
  await post(j,'progress',200,value({percent:64}))
  await visible([cell])
  await claim(j,'hide')
  await claim(j,'hide')
  assert.equal((await claim(j,'check')).signal,0)
  await visible()
  now+=20000
  await post(j,'progress',200,value({percent:79}))
  assert.equal((await claim(j,'check')).report.percent,79)
  await visible()
  const terminal=async(job,bytes=expected)=>({'x-br-completion':'100.'+(await sign(job,'complete-100',bytes))['x-br-signature']})
  const proof=await terminal(j)
  await post(j,'deliver',403,expected+' ',proof)
  await post(j,'deliver',403,expected,{'x-br-completion':'100.invalid'})
  await post(j,'started',403,undefined,proof)
  await post(j,'deliver',403,expected,await terminal(other))
  const damaged=JSON.stringify({...pkg,format:'invalid'})
  await post(j,'deliver',422,damaged,await terminal(j,damaged))
  assert.equal((await claim(j,'check')).report.percent,79)
  assert.equal((await claim(j,'take')).packet,null)
  const receipt=await post(j,'deliver',200,expected,proof)
  const done=await claim(j,'take')
  assert.equal(done.state,'received')
  assert.equal(done.report.percent,100)
  assert.equal(done.report.phase,'delivering')
  assert.equal(done.report.minutes,0)
  assert.equal(done.report.at,now)
  assert.equal(done.report.elapsedSeconds,(now-done.started)/1000)
  assert.ok(done.packet)
  assert.deepEqual(await post(j,'deliver',200,expected,proof),receipt)
  now+=60000
  const muted=await openCell()
  await post(muted)
  await claim(muted,'silence')
  await post(muted,'deliver',200,expected,await terminal(muted))
  const hidden=await claim(muted,'take')
  assert.ok(hidden.packet)
  assert.equal(hidden.report,null)
  await claim(muted,'revoke')
  console.log('PASS checked file and final signed 100 commit together, invalid or muted completions, private idempotent retry')
  await claim(j,'revoke')
  for(const action of ['silence','revoke','deliver','expiry']){
    now+=60000
    const a=await openCell()
    await post(a,'progress',200,value({percent:100,phase:'validating'}))
    await visible([cell])
    if(action==='deliver')await post(a,'deliver')
    else if(action==='expiry')now=(await claim(a,'check')).expires
    else await claim(a,action)
    await visible()
    await claim(a,'revoke')
  }
  now+=60000
  const forged=await modern()
  for(const signal of [false,cell,'true'])await claim(forged,{...forged.payload,signal},403)
  await claim(forged,{...forged.payload,signal:true,reporting:false},403)
  await visible()
  console.log('PASS authenticated activity, start without estimate, private default for old/QA, shared cell, silence, hide, revoke, delivery and expiry')
}
Date.now=clock
console.log('PASS delivery v2 · exact non-authorizing routes, stale/invalid estimates, independent opt-out, 60-report cap, receipt after collect, no land claim')
