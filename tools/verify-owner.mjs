// A DOM and transport fixture for the actual owner UI, no network or private data.
import assert from 'node:assert/strict'
import {readFileSync as file} from 'node:fs'
import {progress,mark} from '../src/play-events.js'
import {outcomes} from '../src/creator/check-codes.js'
import '../web/admin-insights.js'
const html=file('web/admin.html','utf8'),ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
assert.equal(new Set(ids).size,ids.length)
assert(html.indexOf('src="/admin-insights.js"')<html.indexOf('src="/admin.js"'))
const nodes=new Map(),outputs=new Map()
let drawings=0
const drawing=new Proxy({},{get:()=>()=>drawings++})
class Node{
  children=[]
  attributes={}
  textContent=''
  value=''
  hidden=false
  constructor(tag){this.tag=tag}
  append(n){if(n.tag==='option'&&!this.children.length)this.value=n.value;this.children.push(n)}
  click(){this.onclick?.()}
  replaceChildren(...children){this.children=children;this.value=''}
  setAttribute(k,v){this.attributes[k]=v}
  getContext(){return drawing}
  set innerHTML(_){assert.fail('never render player input as markup')}
}
globalThis.document={createElement:n=>new Node(n)}
function el(id){
  assert(ids.includes(id),'missing #'+id)
  if(!nodes.has(id))nodes.set(id,new Node(id))
  return nodes.get(id)
}
function add(parent,tag,text){
  const n=new Node(tag)
  n.textContent=text==null?'':String(text)
  parent.append(n)
  return n
}
const table=(id,header,rows)=>outputs.set(id,rows)
const activity=progress()
for(const k of ['arrival','ready','move','action','map','select','kit_start','kit','share','copied'])mark(activity,k,80)
const sample={started:1000,updated:2000,progress:activity,status:'leave',player:'1'.repeat(32),id:'a'.repeat(32),city:'malmo',source:'meta',campaign:'campaign_a',creative:'car',platform:'mobile',previous:0}
const repeat={...sample,id:'b'.repeat(32),started:5000,previous:1}
const stranger={...repeat,source:'direct',platform:'desktop',player:'',id:'c'.repeat(32),campaign:'',creative:''}
const unsafe='<img onerror=ask() src=x>'
let calls=0
const events=['opt_in','view','state','press','drag','drag','tap','release','map','select','kit','leave']
  .map((kind,i)=>({n:i+1,t:10*i,kind,x:i*20,y:700,side:'left',ratio:463,city:'malmo',mode:'walk',gx:0,gz:230,metres:0,hp:100,wanted:0,speed:0}))
const more=Array.from({length:145},(_,i)=>({...events[3],n:events.length+i+1,t:120+i}))
async function call(path){
  calls++
  const url=new URL('https://fixture.invalid/api/'+path)
  if(path==='feedback')return {messages:[{created:4000,body:unsafe,category:'feature',source:'help'}],before:12}
  if(path==='feedback?before=12')return {messages:[{created:3000,body:'two',category:'feedback',source:'knockout'}]}
  if(url.pathname==='/api/replay')return path.endsWith('after=0')?{events,after:20}:{events:more,after:null}
  if(url.pathname==='/api/build-checks'){
    assert.equal(url.search,'?from=2026-12-27&to=2026-12-28')
    const base={platform:'mobile',scope:'district',flow:'import',mode:'optin',release:'a'.repeat(12),
      file:'br_json',version:'city1',size:'to16m',hits:2}
    return {outcomes,rows:[{...base,step:'package.chunk'},{...base,step:'renew.complete',flow:'renew'},
       {...base,step:'preview.first_chunk'},{...base,mode:'once',step:'file.zip',file:'zip'}]}
  }
  if(url.pathname==='/api/insights'){
    if(url.searchParams.get('before'))return {runs:[stranger]}
    return {runs:[repeat,sample],before:1,landings:[{...sample,hits:3}],places:{core:'Malmö Central'},
      reach:[{...sample,fresh:1,shared:0}],invites:[{...sample,placement:'knockout',tapped:2,opened:1,played:1}],now:5000}
  }
  assert.fail('unexpected route '+path)
}
const reports=globalThis.ownerInsights({el,add,call,table})
await reports.load('2026-12-27','2026-12-28')
assert.match(el('runStatus').textContent,/3 visits · 2 with traces · 1 opted-in/)
assert.equal(outputs.get('checkRows').length,2)
assert.equal(outputs.get('checkRows')[0][0],'Chunk failed checks')
assert.match(el('checkProblems').children[1].children[1].textContent,/kit checker/)
el('checkFlow').value='renew';el('checkFlow').onchange()
assert.equal(outputs.get('checkRows')[0][0],'Reservation renewed')
el('checkFlow').value='once';el('checkFlow').onchange()
assert.equal(outputs.get('checkRows').length,1)
assert.equal(outputs.get('checkRows')[0][0],'ZIP selected')
el('checkExample').click()
assert.match(el('checkStatus').textContent,/Sample only/)
el('checkExample').click()
assert.equal(outputs.get('checkRows').length,1)
el('checkFlow').value='import';el('checkFlow').onchange()
assert.equal(outputs.get('channels').length,2)
assert.deepEqual(outputs.get('adLoads')[0].slice(1,4),[3,2,2])
assert.equal(outputs.get('inviteQuality')[0][1],'Knockout')
assert.equal(outputs.get('referrals')[0][3],'50.0')
assert.equal(outputs.get('returnActivity')[0][1],1)
assert.equal(outputs.get('exploration')[0][0],'Malmö · Malmö Central')
assert.equal(outputs.get('recoveryActivity')[0][0],0)
assert.equal(el('inbox').children[0].children.at(-1).textContent,unsafe)
assert(!el('moreInbox').hidden)
await el('moreInbox').onclick()
assert(el('moreInbox').hidden&&el('inbox').children.length===2)
el('cohort').value='meta|campaign_a|car'
el('cohort').onchange()
assert.match(el('runStatus').textContent,/2 visits/)
el('visitType').value='new';el('visitType').onchange()
assert.match(el('runStatus').textContent,/1 visit ·/)
el('pathPicker').children[1].onclick()
assert(el('pathNote').textContent.includes('ZIP'))
assert(!el('reviewRun').disabled)
await el('reviewRun').onclick()
assert(!el('review').hidden&&!el('exportTrace').disabled)
assert.equal(el('reviewTime').max,264)
assert(el('eventRows').children.length<=10)
el('kindFilter').value='build';el('kindFilter').onchange()
assert.equal(el('eventRows').children.length,3)
el('reviewNext').onclick()
assert.equal(el('reviewTime').value,80)
el('reviewTime').oninput({target:{value:250}})
el('reviewPrev').onclick()
assert.equal(el('reviewTime').value,100)
el('reviewPlay').onclick()
assert.equal(el('reviewPlay').textContent,'Pause')
el('reviewPlay').onclick()
assert.equal(el('reviewPlay').textContent,'Play')
assert(drawings>10)
el('segment').value='desktop';el('segment').onchange()
assert(el('review').hidden&&el('exportTrace').disabled&&el('reviewRun').disabled)
assert.equal(outputs.get('channels').length,0)
el('sampleTrace').click()
assert(!el('review').hidden&&el('exportTrace').disabled)
assert.match(el('reviewNote').textContent,/Sample only/)
assert.equal(el('reviewPlay').textContent,'Pause')
el('reviewTime').oninput({target:{value:2500}})
assert.equal(el('reviewPlay').textContent,'Play')
assert.equal(outputs.get('channels').length,0)
assert.equal(calls,7)
assert.equal(outputs.get('checkRows').length,0)
console.log('PASS owner UI IDs, dated pagination, inert message contents, filters, cross-page event scrubbing, controls and route drawing, review reset')
