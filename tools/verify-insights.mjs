// End to end through the guest API and the same SQLite migrations as Sites.
import {historical} from './replay/v59-fixture.mjs'
import assert from 'node:assert/strict'
import {setup} from './creator/env.mjs'
import {api} from '../worker/api.js'
import {validPacket,countLanding} from '../worker/insights.js'
import {newToken,productionTraffic} from '../src/first-play.js'
import {buildId} from '../src/moment-catalog.js'
import {campaign,journeyLog} from '../src/journey.js'
import {actionName,decode,encode,limits,mark,progress} from '../src/play-events.js'
import {observePlay} from '../src/play-observer.js'
import '../web/admin-insights.js'
const {db,env,state}=setup()
for(const city of ['stockholm','malmo']){
  for(const [name,verb] of Object.entries({pole:'slam',huang:'hug',trump:'punch',punch:'punch',keys:'keys',tesla:'boost'})){
    const id=city+'-'+name
    assert.equal(actionName(id),verb)
    assert(encode(1,1,'action',{verb}))
  }
}
const host='https://playbasereality.com',old='https://malmo-junction.claynoodle64.chatgpt.site'
const visitor=crypto.randomUUID(),id=newToken(),baseTime=Date.UTC(2026,11,28,12)
let now=baseTime,ms=0
Date.now=()=>now
async function request(path,data,status=200,{user,browser=visitor,origin=host,headers={}}={}){
  const h={origin,'x-junction':'16','content-type':'application/json','x-visit':browser,...headers}
  if(user){
    h['oai-authenticated-user-id']=user
    h['oai-authenticated-user-email']=user+'@fixture.invalid'
  }
  const r=await api(new Request(origin+'/api/'+path,{method:data?'POST':'GET',headers:h,
    body:!data?undefined:typeof data==='string'?data:JSON.stringify(data)}),env,state)
  assert.equal(r.status,status,path+' '+r.status+' should be '+status)
  assert.equal(r.headers.get('cache-control'),'private, no-store')
  return r.json()
}
const owner=path=>request(path,null,200,{user:'curator'})
const query=new URLSearchParams('utm_source=Meta&utm_campaign=launch_se&utm_content=drive_a&fbclid=ignoreme&email=private')
assert.deepEqual(campaign(query),{source:'meta',campaign:'launch_se',creative:'drive_a'})
assert.deepEqual(campaign(new URLSearchParams('utm_source=private&fbclid=123&utm_campaign=alice@example.org&utm_content=phone123456789')),{
  source:'other',campaign:'',creative:''})
assert.deepEqual(campaign(new URLSearchParams('via=friend&utm_source=meta&utm_campaign=friend')),{source:'friend',campaign:'',creative:''})
const load=new Request(host+'/?'+query)
await countLanding(load,env.DB)
await countLanding(load,env.DB)
for(const headers of [{'user-agent':'Googlebot'},{'sec-fetch-dest':'image'},{purpose:'prefetch'},{'sec-purpose':'prerender'}])
  await countLanding(new Request(load,{headers}),env.DB)
for(const extra of ['','?'+query+'&via=friend','?'+query+'&qa=1'])
  await countLanding(new Request(host+'/'+extra),env.DB)
assert.deepEqual((await owner('insights')).landings,[{source:'meta',campaign:'launch_se',creative:'drive_a',hits:2}])
const msg={id:newToken(),category:'feature',text:'  <img src=x onerror=ask()> ✓  ',source:'help'}
await request('feedback',msg)
await request('feedback',msg,200,{user:'builder'})
for(const change of [{text:'   '},{text:'a'.repeat(1201)},{text:0},{category:'name'},{source:'chat'},{user:'extra'}])
  await request('feedback',{...msg,...change},400)
await request('feedback',{...msg,text:'changed'},409)
await request('feedback',msg,403,{headers:{origin:old}})
await request('feedback',msg,400,{browser:'bad',user:'curator'})
await request('feedback',msg,400,{headers:{'content-type':'text/plain'}})
await request('feedback','x'.repeat(8200),400)
const messages=(await owner('feedback')).messages
assert.equal(messages.length,1)
assert.equal(messages[0].body,msg.text.trim())
assert.deepEqual(Object.keys(messages[0]).sort(),['body','category','created','cursor','source'])
// The builder opens the same signed-out inbox. Existing server quota,
// idempotency, privacy boundary and owner-only view cover all three types.
for(const category of ['bug','feature','feedback']){
  const item={id:newToken(),category,source:'builder-help',text:'A builder test '+category}
  await request('feedback',item)
  await request('feedback',item)
  await request('feedback',{...item,text:'changed'},409)
  const stored=(await owner('feedback')).messages.filter(q=>q.body===item.text)
  assert.equal(stored.length,1)
  assert.equal(stored[0].source,'builder-help')
  assert.equal(stored[0].category,category)
}
for(const text of ['brr_'+'a'.repeat(32),'brw_'+'x'.repeat(130),'https://example.invalid/#br-preview-r','{"token":"x"}',
                   '{"format":"base-reality.build/1"}','?draft='+'2'.repeat(32),'x'.repeat(173),'%23br-import-fragment'])
  await request('feedback',{id:newToken(),source:'builder-help',category:'bug',text},400)
for(let i=4;i<=20;i++)await request('feedback',{id:newToken(),source:'knockout',category:'feedback',text:'message '+i},i===20?429:200)
await request('feedback',{id:newToken(),source:'builder-help',category:'feedback',text:'same quota'},429)
console.log('PASS guest builder feedback, bug and feature reports in same admin view, secret rejection, replay-safe retry and shared quota')
await request('feedback',msg)
for(const route of ['feedback','insights','replay?id='+id]){
  for(const user of [null,'normal'])await request(route,null,403,{user})
}
assert.equal((await owner('feedback')).messages.length,20)
console.log('PASS guest feedback and requests, retry idempotency, text limit, daily quota, origin and owner isolation')
const posts=[],tasks=[]
const log=journeyLog({run:id,previous:false,platform:'mobile',city:'malmo',query,clock:()=>ms,
  schedule:fn=>tasks.push(fn),send:body=>posts.push(body)})
const game=observePlay(log)
log('ready');ms=50;log('press',{x:2});log('move');log('action',{verb:'hug'})
const p={x:22,z:5,angle:0},car={driving:true,active:true,occupied:{kind:'patrol'},speed:11}
const motion=(dt,two=true)=>game.frame(dt,p,'malmo',car,null,false,false,{left:true,right:two},0,2,100,
  null,false,0,false,false,false,.15,two)
motion(.03)
await log.flush()
assert(!log.enabled()&&validPacket(JSON.parse(posts[0])))
assert.deepEqual(JSON.parse(posts[0]).events,[])
await request('journey',posts[0])
const empty=(await owner('insights')).runs[0]
assert(!empty.player&&empty.progress.steps.play===5)
assert.deepEqual(empty.progress.places,[])
await request('replay?id='+empty.id,null,404,{user:'curator'})
ms=60
log.setConsent(true)
log('view',{ratio:524})
log('press',{x:1000,y:0,input:'touch',mode:'drive',side:'left',count:1,dual:0,email:'PRIVATE'})
log('press',{x:1001,y:0,input:'touch',mode:'drive',side:'left',count:1,dual:0})
log('press',{x:0,y:0,input:'password',mode:'drive',side:'left',count:1,dual:0})
log('unknown',{text:'PRIVATE'})
game.key({code:'KeyW',target:{tagName:'TEXTAREA'}},1)
game.key({code:'KeyD'},1);game.key({code:'KeyD'},0)
game.stat('cash',1000001,1000001)
game.stat('cash',-10,999991)
game.stat('karma',-1,-1)
game.contact('vehicle',18)
game.contact('drift',14)
game.contact('slide',15)
game.attempt({target:{limbs:[]}},'hug')
game.action('hug')
for(let i=0;i<60;i++){ms+=34;p.x+=.15;motion(.034,i<30)}
log('map');log('select',{scale:'centre'});log('resize',{scale:'centre',change:1})
log('kit_start',{scale:'centre'});log('kit',{scale:'centre'})
log('down');log('ko',{cause:'hit'});log('menu')
await log.flush()
ms+=120;log('share',{source:'knockout'});log('returned',{source:'knockout'})
log('feedback_sent',{category:'feature',source:'knockout'});log('respawn')
log.lifecycle('leave')
assert.equal(posts.length,3)
assert(!posts.join('').match(/ignoreme|PRIVATE|private|password|onerror=ask|x-visit/))
for(const row of posts)assert(validPacket(JSON.parse(row)))
// Late packets must not rewind the summary. Retry the last one twice.
await request('journey',posts[1],403)
assert.equal(db.prepare('SELECT COUNT(*) n FROM journey_packets').get().n,0)
for(const n of [2,2,1,0])await historical(db,posts[n],visitor)
const details=await owner('insights?from=2026-12-28&to=2026-12-28')
const run=details.runs[0],summary=run.progress
assert.equal(details.runs.length,1)
assert(!JSON.stringify(run).includes(visitor)&&!JSON.stringify(run).includes(id))
assert.equal(summary.earned,1000001)
assert.equal(summary.spent,10)
assert(summary.metres===9&&summary.driveMs===2070&&summary.dualMs===1050&&summary.soloMs===1020)
assert.deepEqual(summary.steps,{play:5,share:3,recovery:2,build:4})
assert.equal(summary.counts.crash,1)
assert.equal(summary.counts.slide,1)
assert.equal(summary.counts.drift,1)
assert.equal(summary.counts.ko_share,1)
assert.deepEqual(summary.places,['core'])
assert.equal(details.places.core,'Malmö Central')
assert.equal(summary.kits.centre,summary.marks.kit)
assert.equal(run.status,'leave')
assert(run.player&&run.id===empty.id)
const tape=async r=>(await owner('replay?id='+r.id)).events
const events=await tape(run)
assert.deepEqual(events,[...JSON.parse(posts[1]).events,...JSON.parse(posts[2]).events].map(decode))
assert.equal(events.filter(x=>x.kind==='press').length,1)
assert.equal(events.filter(x=>x.kind==='key').length,2)
assert(events.some(e=>e.kind==='state'&&e.speed===40&&e.wanted===2))
assert(events.some(e=>e.kind==='attempt'&&e.what==='person'))
assert(events.every((e,i)=>e.n===i+1))
const valid=JSON.parse(posts[1])
for(const patch of [{places:['private']},{places:['core','core']},{places:[['core']]},{kits:{private:1}},{kits:{centre:valid.elapsed+1}}])
  await request('journey',{...valid,progress:{...valid.progress,...patch}},400)
await request('journey',{...valid,detail:false,events:[]},400)
for(const patch of [{events:[[1,0,'button','private text',0,0,'mouse']]},{schema:2},{detail:false},{platform:'tablet'},
  {source:'address'},{campaign:'foo@example.com'},{events:[[1,0,'arrival','malmo','extra']]},{events:[[2,1,'move'],[1,2,'stop']]},
  {events:[[1,3,'move'],[2,1,'move']]},{events:Array(65).fill([1,1,'move'])},{part:0},{progress:{...valid.progress,personal:'foo'}},
  {events:[[1,0,'__proto__']]},{run:'a'.repeat(65)},{cleared:2},{browser:visitor},{events:[[1,1,'gap',9999999]]}])
  await request('journey',{...valid,...patch},400)
await request('journey','x'.repeat(limits.bytes+1),400)
await request('journey',posts[1],400,{browser:'bad',user:'curator'})
await request('insights?from=bad',null,400,{user:'curator'})
await request('replay?id='+run.id+'&after=-1',null,400,{user:'curator'})
console.log('PASS no trace before opt-in, ordered consented interactions, drive and money totals, strict allowlist, private owner replay')
const later={...valid,run:newToken(),previous:true,progress:progress(),part:1,events:[[1,0,'opt_in']]}
for(const k of ['arrival','upload','ready','preview','publish'])mark(later.progress,k,ls(k))
function ls(k){return ['arrival','upload','ready','preview','publish'].indexOf(k)}
now+=5000
await historical(db,later,visitor)
const other=(await owner('insights')).runs[0]
assert(other.player===run.player&&other.id!==run.id)
await historical(db,later,crypto.randomUUID())
const foreign=(await owner('insights')).runs[0]
assert(foreign.player!==run.player)
const report=globalThis.ownerInsights
assert.deepEqual(report.funnel([other,run],'build'),[1,1,1,1,1,1,1])
assert.deepEqual(report.funnel([foreign,run],'build'),[1,1,1,1,0,0,0])
assert.deepEqual(report.funnel([foreign,run],'play'),[2,2,1,1,1])
assert.equal(report.lastSeen([foreign,run],now).n,1)
assert.equal(report.lastSeen([foreign,run],now+91000).n,2)
assert.equal(report.groups([foreign,run]).length,1)
const day=86400000
const direct={...other,source:'direct',creative:'',campaign:'',started:run.started+day+1,
  progress:structuredClone(other.progress)}
mark(direct.progress,'move',42)
const earlier=report.followup([foreign,direct,run],run.started+day*1.5)
assert.equal(earlier.length,1)
assert.equal(earlier[0].day,0)
assert.equal(earlier[0].week,0)
const mature=report.followup([direct,foreign,run],run.started+8*day)[0]
assert.equal(mature.first.source,'meta')
for(const k of ['n','day','returned','kits','week','uploaded','previewed','published'])assert.equal(mature[k],1,k)
const noReturn=report.followup([foreign,run,{...direct,started:run.started+9*day}],run.started+12*day)[0]
assert.equal(noReturn.returned+noReturn.uploaded+noReturn.published,0)
assert.equal(report.followup([{...run,player:''},direct],run.started+9*day).length,0)
const pages=[]
let n=1
for(;n<=21;n++)await historical(db,{...later,part:n+1,events:[[n+1,n,'ready']]},visitor)
const first=await owner('replay?id='+other.id)
assert.equal(first.after,20)
const second=await owner('replay?id='+other.id+'&after='+first.after)
assert.deepEqual([...first.events,...second.events].map(e=>e.n),Array.from({length:22},(_,i)=>i+1))
log.setConsent(false)
assert.deepEqual(JSON.parse(posts[3]).progress.places,[])
await request('journey',posts[3])
await historical(db,posts[1],visitor)
await request('replay?id='+run.id,null,404,{user:'curator'})
assert.equal(db.prepare('SELECT count(*) n FROM journey_packets WHERE session=?').get(run.id).n,0)
log.setConsent(true)
log('ready')
await log.flush()
await historical(db,posts[4],visitor)
await historical(db,posts[2],visitor)
assert.deepEqual((await tape(run)).map(e=>e.kind),['opt_in','ready'])
assert.equal((await tape(other)).length,first.events.length)
console.log('PASS page refresh and browser boundaries, cross-visit builds, last steps, packet pagination, revocation racing older requests')
let sent=0,stamp=0,fail=true
const packets=[]
const queued=journeyLog({run:newToken(),previous:false,platform:'desktop',city:'malmo',query,consent:true,
  clock:()=>stamp,schedule:fn=>pages.push(fn),send:async payload=>{
    packets.push(payload)
    if(fail)throw Error('offline')
    sent++
  }})
for(let i=0;i<64;i++){stamp+=13;queued('move')}
assert(!packets.length&&pages.length===1)
await queued.flush()
assert(!sent&&packets.length===1)
for(let i=0;i<900;i++){
  stamp+=85
  queued('drag',{mode:'walk',input:'touch',side:'left',count:1,dual:0,x:3,y:i})
}
queued('ko',{cause:'hit'})
assert(queued.progress.missing>500&&queued.pending()<=limits.rows*6&&pages.length===1)
fail=false
await queued.flush()
assert.equal(packets[0],packets[1])
while(queued.pending())await queued.flush()
assert(packets.every(x=>x.length<limits.bytes&&validPacket(JSON.parse(x))))
assert(packets.some(x=>x.includes('"ko","hit"')))
assert.equal(sent,8)
const active=observePlay(queued)
for(let i=0;i<3600;i++){
  stamp+=16.666
  active.frame(1/60,p,'malmo',car,null,false,false,{left:true},0,0,100,null,false,0,false,false,false,.2,false)
}
assert(queued.pending()<90,'bounded sampling even at 60 FPS')
assert.equal(sent,8,'no network in frame callback')
console.log('PASS bounded offline queue, gap signal, byte-identical retry, no frame-triggered network, bounded state sampling')
const ref=newToken(),base={step:'arrival',previous:false,run:newToken(),city:'malmo',platform:'mobile',build:buildId,arm:'opening',ms:0,seq:1}
const friend=crypto.randomUUID()
for(const origin of [host,old]){
  assert(productionTraffic({origin},query,{userAgent:'test'},false))
  const recipient={...base,run:newToken(),link:ref}
  await request('loop',recipient,200,{origin,browser:friend})
}
await request('loop',base)
await request('loop',{...base,seq:2,step:'ready'})
const outbound={...base,seq:3,step:'tap',source:'knockout',link:ref,channel:campaign(query)}
await request('loop',outbound)
await request('loop',outbound)
await request('loop',{...outbound,channel:{...outbound.channel,source:'evil'}},400)
assert.equal((await owner('insights')).invites[0].opened,1)
assert.equal((await owner('insights')).invites[0].played,0)
const recipient={...base,run:newToken(),link:ref}
for(const browser of [friend,visitor]){
  await request('loop',recipient,200,{browser})
  for(const [seq,step] of [[2,'ready'],[3,'move']])await request('loop',{...recipient,seq,step,link:''},200,{browser})
}
const inv=(await owner('insights')).invites[0]
assert.deepEqual(inv,{source:'meta',campaign:'launch_se',creative:'drive_a',placement:'knockout',tapped:1,opened:1,loaded:1,played:1,fresh:1,shared:0})
await request('loop',{...recipient,seq:4,step:'tap',source:'guide',link:newToken()},200,{browser:friend})
assert.equal((await owner('insights')).invites[0].shared,1)
const secondLink=newToken(),laterRecipient={...recipient,run:newToken(),previous:true,link:secondLink}
await request('loop',{...outbound,seq:4,link:secondLink,source:'guide'})
await request('loop',laterRecipient,200,{browser:friend})
for(const [seq,step] of [[2,'ready'],[3,'action']])await request('loop',{...laterRecipient,seq,step,link:'',verb:seq===3?'hug':''},200,{browser:friend})
const quality=await owner('insights')
assert.equal(quality.invites.reduce((n,r)=>n+r.played,0),2)
assert.equal(quality.reach[0].played,1)
assert.equal(quality.reach[0].tapped,2)
assert.equal(quality.reach[0].fresh,1)
console.log('PASS cross-button referral attribution, 48 h returns and 7 day follow-through for paid to direct visits')
console.log('PASS paid links on both hostnames, new-browser invite activation, reload and self-open deduplication, re-share')
now+=31*86400000
await request('replay?id='+other.id,null,404,{user:'curator'})
assert.deepEqual((await owner('insights')).runs,[])
assert.deepEqual((await owner('insights')).invites,[])
assert.deepEqual((await owner('insights')).landings,[])
assert.equal(db.prepare('SELECT count(*) n FROM journey_packets').get().n,0)
assert.equal((await owner('feedback')).messages.length,20)
now+=60*86400000
assert.deepEqual((await owner('feedback')).messages,[])
// The planned campaign size. This checks distinct IDs, aggregation and
// pagination against local SQLite, not hosted load or real player traffic.
const ids=new Set(),campaignRuns=[]
for(let i=0;i<1000;i++){
  const browser=crypto.randomUUID(),detail=i%4===0
  const data={...valid,run:newToken(),creative:i%2?'car':'walking',detail,part:1,events:detail?[[1,0,'opt_in']]:[],
    progress:progress(),previous:false}
  for(const name of ['arrival','ready','move','action','drive'].slice(0,1+i%5))mark(data.progress,name,1)
  await (detail?historical(db,data,browser):request('journey',data,200,{browser}))
  if(i%10===0)await (detail?historical(db,data,browser):request('journey',data,200,{browser}))
}
let cursor
do{
  const page=await owner(cursor?'insights?before='+cursor:'insights')
  assert(page.runs.length<=200)
  for(const row of page.runs)ids.add(row.id)
  campaignRuns.push(...page.runs)
  cursor=page.before
}while(cursor)
assert.equal(ids.size,1000)
assert.equal(campaignRuns.length,1000)
assert.equal(new Set(campaignRuns.filter(r=>r.player).map(r=>r.player)).size,250)
assert.deepEqual(report.funnel(campaignRuns,'play'),[1000,800,600,400,200])
assert.deepEqual(report.groups(campaignRuns).map(g=>g.length),[500,500])
console.log('PASS 1,000 synthetic visits across two creatives, 100 duplicate requests and 250 distinct consenting browsers')
db.close()
console.log('PASS retention and isolated deletion for visits, event packets, campaign tags and guest messages')
