import assert from 'node:assert/strict'
import {testBrowser,testRequest} from '../src/test-traffic.js'
import {api} from '../worker/api.js'
import {setup} from './creator/env.mjs'
import {startJourney,journeyLog} from '../src/journey.js'

function browser(blocked=false){
  const values=new Map(), listeners=[]
  const store={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)}
  const doc={body:{dataset:{}},cookie:''}
  const win={localStorage:store,location:new URL('https://playbasereality.com/?qa=owner&area=core'),
    history:{replaceState(s,t,url){win.location=new URL(url)}},addEventListener(k,f){listeners.push(f)}}
  if(blocked){
    Object.defineProperty(doc,'cookie',{get(){throw Error()},set(){throw Error()}})
    Object.defineProperty(win,'localStorage',{get(){throw Error()}})
  }
  return {doc,win,listeners,values,open:()=>testBrowser(win.location.searchParams,doc,win)}
}
const first=browser(),marked=first.open()
assert(marked.active&&marked.explicit&&marked.remembered&&!marked.owner)
assert.equal(first.win.location.search,'?area=core')
const cookie=first.doc.cookie.split(';')[0]
assert.match(first.doc.cookie,/Secure; SameSite=Lax/)
assert.equal(first.open().active,true)
first.doc.cookie=''
assert(first.open().active)
first.values.clear()
assert(first.open().active)
const offline=browser(true).open()
assert(offline.active&&!offline.remembered)
const second=browser()
second.win.location.search=''
assert(!second.open().active)
const signed=browser()
signed.win.location.search=''
signed.doc.body.dataset.testMode='owner'
const owner=signed.open()
assert(owner.active&&owner.owner&&owner.remembered&&!owner.forget())
delete signed.doc.body.dataset.testMode
assert(signed.open().active)
const blocked=first.open()
assert(blocked.forget()&&!first.open().active)
const tab=second.open()
let stopped=0
tab.onBlock=()=>stopped++
second.listeners.at(-1)({key:'br.skip-reports.1',newValue:'1'})
assert(stopped===1&&tab.active)
const origin='https://playbasereality.com'
const sameNetwork={'X-Forwarded-For':'192.0.2.17'}
const requester=headers=>new Request(origin,{headers:{...sameNetwork,...headers}})
assert.equal(testRequest(requester({}),true),'owner')
assert.equal(testRequest(requester({cookie:'other=1; '+cookie})),'browser')
assert.equal(testRequest(requester({cookie:'other='+cookie})),'')
assert.equal(testRequest(requester({})),'')
console.log('PASS signed-in owner, guest test link, persistent browser preference, clean copied address, undo, blocked storage and other tabs')

const {db,env,state}=setup()
const account='curator',local=crypto.randomUUID(),friend=crypto.randomUUID(),query=new URLSearchParams()
const headers={...sameNetwork,'X-Junction':'16','content-type':'application/json',origin}
const signedHeaders={'oai-authenticated-user-id':account,'oai-authenticated-user-email':account+'@fixture.invalid'}
const request=async(path,data,opt={},visitor=local,expected=200)=>{
  const response=await api(new Request(origin+'/api/'+path,{method:data?'POST':'GET',headers:{...headers,'x-visit':visitor,...opt},
    body:data?JSON.stringify(data):undefined}),env,state)
  assert.equal(response.status,expected,path+' '+response.status)
  return response.json()
}
let packet
const log=journeyLog({run:'f'.repeat(32),platform:'mobile',city:'malmo',query,previous:false,consent:true,send:s=>{packet=JSON.parse(s)}})
log('ready');log('move')
await log.flush()
const step={run:'f'.repeat(32),city:'malmo',arm:'opening',step:'arrival',build:'creator-journeys-v1',platform:'mobile',previous:false,ms:0,seq:1}
const notice={selection:{kind:'area',lat:55.5602497,lon:12.9229224,size:60}}
const n=table=>db.prepare('SELECT count(*) n FROM '+table).get().n
for(const opt of [signedHeaders,{cookie},{'x-br-test':'1'}]){
  await request('event',{kind:'presence'},opt)
  await request('event',{kind:'ready'},opt)
  await request('loop',step,opt)
  await request('journey',packet,opt)
  await request('creator/notice',notice,opt)
  await request('creator/upload',{category:'area'},opt)
}
assert.equal(n('rewards'),1)
assert.equal(n('activity')+n('loop_steps')+n('journey_runs')+n('journey_packets'),0)
const report=()=>request('admin',null,signedHeaders)
const before=await report()
assert.equal(before.live.browsers,0)
assert.equal(before.creator.groups[0].downloads,0)
assert.equal((await request('creator/catalog',null,{},friend)).notices.length,0)
await request('feedback',{id:'3'.repeat(32),source:'help',category:'feature',text:'Deliberately sent'},signedHeaders)
assert.equal(n('feedback_inbox'),1)
await request('insights',null,{cookie},friend,403)
await request('journey',packet,{},friend,403)
await request('journey',{...packet,detail:false,events:[]},{},friend)
await request('event',{kind:'presence'},{},friend)
await request('loop',step,{},friend)
await request('creator/notice',notice,{},friend)
const after=await report()
assert.equal(after.live.browsers,1)
assert.equal(after.creator.groups[0].downloads,1)
assert.equal(n('activity'),1)
assert.equal(n('loop_steps'),1)
assert.equal(n('journey_runs'),1)
assert.equal(n('journey_packets'),0)
db.close()
console.log('PASS owner and marked guests excluded from presence, kit, invitation, trace and summary reports, rewards and deliberate feedback intact, second visitor sharing a network counted')

const dom=new Map(),node=id=>{if(!dom.has(id))dom.set(id,{hidden:true});return dom.get(id)}
globalThis.document={getElementById:node}
globalThis.fetch=()=>assert.fail('local checks must not reach the network')
const check=startJourney({active:true,testing:owner})
assert.equal(check.enabled(),false)
check('move')
assert(node('testUndo').hidden&&!node('testStatus').hidden&&node('journeyChoice').hidden)
node('localCheck').onclick()
for(let i=0;i<20;i++)check('move')
check('action',{verb:'hug'})
check('unknown',{text:'private'})
check.review()
assert.match(node('localResult').textContent,/21 events in this tab/)
assert.equal(node('localResult').textContent.split(' → ').length,12)
assert(!node('localResult').textContent.includes('private'))
node('localCheck').onclick()
assert(!check.enabled()&&!node('localResult').textContent)
console.log('PASS voluntary test check stays in this tab, retains only twelve recent actions and clears on stop')
