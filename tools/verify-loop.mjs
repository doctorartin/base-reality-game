// All requests are in-process fixtures. Never send test activity to the game.
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync as file} from 'node:fs'
import {createHash} from 'node:crypto'
import {api} from '../worker/api.js'
import {home,moments,makeInvite,landingPlan,buildId,productionOrigin as origin} from '../src/moment-catalog.js'
import {firstPlay,newToken,productionTraffic} from '../src/first-play.js'
import {sharing,handoff} from '../src/moments.js'

const device=crypto.randomUUID(),other=crypto.randomUUID()
const plan=params=>landingPlan(new URLSearchParams(params),null,device)
for(const [city,area] of Object.entries(home)){
  const url='?area='+area
  for(const suffix of ['gpu','print'])assert.equal(plan(url+'&moment='+city+'-'+suffix).arm,'fallback')
  assert.equal(plan(url).arm,'opening')
  assert.equal(plan(url+'&opening=classic').arm,'classic')
  assert.equal(plan(url+'&resume').arm,'other')
  assert.equal(plan(url+'&moment=retired').arm,'fallback')
  assert.equal(plan('?moment='+city+'-retired').city,city)
  assert.equal(landingPlan(new URLSearchParams(url),null,device,'#return/abc').arm,'other')
}
assert.equal(plan('?area=MMA-RUNDELEN').arm,'other')
assert.equal(plan('?moment=constructor').arm,'fallback')
for(const id in moments){
  const u=new URL(makeInvite(origin,'ebba','guide',newToken(),id))
  const p=plan(u.search+'&cash=888&lat=18&hp=999')
  assert.equal(p.moment,id);assert.equal(p.area,home[p.city]);assert.equal(p.arm,'friend')
  assert.deepEqual([...u.searchParams.keys()],['area','moment','via','from','ref'])
  assert(!u.toString().includes(device))
}
for(const [query,userAgent,site=origin,preview=false] of [['?opening=classic',''],['?benchmark',''],['?test',''],['?preview',''],['?lab',''],['','WhatsApp/2 bot'],['','facebookexternalhit/1.1'],['','HeadlessChrome'],['','','https://preview.invalid'],['','',origin,true]]){
  assert(!productionTraffic({origin:site},new URLSearchParams(query),{userAgent},preview))
}
assert(!productionTraffic({origin},new URLSearchParams(),{webdriver:true},false))
assert(productionTraffic({origin},new URLSearchParams('?area=core'),{userAgent:'Chrome'},false))
console.log('PASS stable links and guest setup in both cities, safe fallback, classic arm, test and crawler exclusions')

const session=new Map()
globalThis.sessionStorage={getItem:k=>session.get(k),setItem:(k,v)=>session.set(k,v)}
const fields=new Map()
const el=k=>{if(!fields.has(k))fields.set(k,{hidden:true,id:k}); return fields.get(k)}
const invites=[],shown=[]
const create=()=>sharing(el,{prompt:id=>shown.push(id)},(...args)=>{invites.push(args);return 'returned'},plan('?moment=malmo-keys'))
const loop=create()
loop.city('malmo');assert(el('momentCue').hidden)
loop.describe();assert.equal(el('guideMoment').textContent,'Tesla keys')
loop.payoff('malmo-huang')
assert(!el('momentCue').hidden)
loop.payoff('malmo-trump')
assert.equal(el('shareLabel').textContent,moments['malmo-huang'][1])
await el('shareRoof').onclick({currentTarget:el('shareRoof')})
assert.equal(invites[0][3],'malmo-huang')
assert(el('momentCue').hidden)
loop.payoff('malmo-keys')
await el('copyHere').onclick({currentTarget:el('copyHere')})
assert.deepEqual(invites[1].slice(2),['guide','malmo-keys',true])
loop.city('stockholm',true);assert.equal(loop.current(),'')
await el('copyHere').onclick({currentTarget:el('copyHere')})
assert.equal(invites.at(-1)[0],home.stockholm)
loop.city('stockholm',false)
await el('copyHere').onclick({currentTarget:el('copyHere')})
assert.equal(invites.at(-1)[0],null)
loop.payoff('stockholm-trump');create().payoff('malmo-huang')
assert.deepEqual(shown,['malmo-huang'])
session.clear()
const again=create();again.payoff('malmo-huang');el('dismissMoment').onclick()
again.payoff('malmo-trump');assert(el('momentCue').hidden)
for(const mode of ['native','cancel','denied','copy','clipboard','blocked','manual','nativeFallback']){
  let url,ready=false
  const events=[]
  const nav={
    canShare:()=>mode!=='blocked',
    share:data=>{
      assert(!ready,'native API must run in user activation')
      assert.equal(mode==='copy',false)
      assert.deepEqual(Object.keys(data),['title','text','url'])
      url=data.url
      if(mode==='cancel')throw new DOMException('cancelled','AbortError')
      if(['denied','nativeFallback'].includes(mode))throw new DOMException('blocked','NotAllowedError')
    },
    clipboard:{writeText:s=>{url=s}}
  }
  if(mode==='clipboard'||mode==='manual')delete nav.share
  if(mode==='manual')delete nav.clipboard
  const pending=handoff({origin,area:'core',moment:'malmo-huang',source:'interaction',nav,copy:mode==='copy',
    autoCopy:mode==='nativeFallback',manual:s=>{url=s},track:(...a)=>events.push(a)})
  ready=true
  const result=await pending
  assert.equal(result,({native:'returned',cancel:'cancelled',denied:'unavailable',manual:'manual'})[mode]||'copied')
  assert.deepEqual(events.map(a=>a[0]),['tap',...(['returned','copied'].includes(result)?[result]:[])])
  assert.equal(new URL(url).searchParams.get('ref'),events[0][1])
  assert(events.every(e=>e[1]===events[0][1]))
}
console.log('PASS once per tab, dismiss and reload, cue vs on-demand IDs, native resolve, cancel, denial, copy and manual fallback')

const db=new DatabaseSync(':memory:')
for(const {tag} of JSON.parse(file('drizzle/meta/_journal.json','utf8')).entries)db.exec(file('drizzle/'+tag+'.sql','utf8'))
function prepare(sql,args=[]){
  const stmt=db.prepare(sql)
  return {bind:(...params)=>prepare(sql,params),first:()=>stmt.get(...args)||null,
    all:()=>({results:stmt.all(...args)}),run:()=>({meta:stmt.run(...args)})}
}
const env={DB:{prepare,batch:ss=>ss.map(s=>s.run())}}
const digest=s=>createHash('sha256').update(s).digest('hex')
const state={owner:digest('demo@example.invalid'),areas:{}}
const owner={'oai-authenticated-user-id':'fixture','oai-authenticated-user-email':'demo@example.invalid'}
const today='2026-12-19',next='2026-12-20',time=Date.parse(today+'T23:59:00Z')
let now=time
const realNow=Date.now
Date.now=()=>now
async function request(path,browser,body,expected=200,extra={},site=origin){
  const headers={origin:site,'x-junction':'16','x-visit':browser,...extra}
  const req=new Request(site+'/api/'+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined})
  const res=await api(req,env,state)
  assert.equal(res.status,expected)
  return res.json()
}
const report=async (from=today,to=next)=>(await request('admin?from='+from+'&to='+to,device,null,200,owner)).loop
assert.deepEqual(await report(),[])
await request('admin',device,null,401)
await request('admin',device,null,403,{'oai-authenticated-user-id':'guest'})
const entry={city:'malmo',arm:'opening',build:buildId,platform:'desktop',step:'arrival',seq:1,previous:false,ms:0,run:newToken()}
for(const bad of [{link:'bad'},{moment:'malmo-huang'},{seq:19},{city:'any'},{arm:'test'},{platform:'abc'},
  {step:'action',seq:3,verb:'private text'},{arm:'friend',moment:'stockholm-trump'},
  {step:'tap',seq:3,link:newToken(),source:'interaction'},{step:'ready',seq:2,source:'abc'}]){
  await request('loop',device,{...entry,...bad},400)
}
await request('loop','',entry,400,owner)
await request('loop',device,entry,400,{},'https://preview.invalid')
await request('loop',device,entry,400,{'user-agent':'Googlebot'})
await request('loop',device,entry,403,{origin:'https://other.invalid'})
assert.deepEqual(await report(),[])
const senderLink=newToken(),reply=newToken()
const m='malmo-huang',query='?moment='+m+'&via=friend&ref='+senderLink
function visit(browser,params='',previous=false,platform='mobile'){
  let ms=0
  const records=[]
  const flow=firstPlay({query:new URLSearchParams(params),plan:plan(params),previous,platform,clock:()=>ms,send:r=>records.push(r)})
  flow.action('attack');flow.move()
  flow.begin();flow.begin()
  return {flow,records,set:t=>ms=t,async save(){
    // Retry every step signed in after sending signed out. Write out of order.
    for(const r of records.slice().reverse()){
      await request('loop',browser,r)
      await request('loop',browser,r,200,owner)
    }
  }}
}
const a=visit(device,'',false,'desktop')
a.flow.ready();a.flow.ready();a.set(720);a.flow.action(m);a.flow.action(m);a.flow.prompt(m);a.flow.prompt(m)
a.flow.link('tap',senderLink,'interaction',m)
a.flow.link('copied',senderLink,'interaction',m)
a.set(141000);a.flow.action('malmo-trump');a.set(180000);a.flow.action('malmo-keys');a.flow.action('hug')
assert.equal(a.records.length,8)
await a.save()
assert.equal((await report())[0].mature,0)
now+=65000
const b=visit(other,query)
b.flow.ready();b.set(2400);b.flow.move();b.flow.move()
b.flow.link('tap',reply,'guide',m);b.flow.link('returned',reply,'guide',m)
await b.save()
const c=visit(crypto.randomUUID(),query)
c.flow.ready();c.set(1900);c.flow.action(m);c.set(179890);c.flow.action('pet');c.set(180001);c.flow.action('hug')
await c.save()
const old=visit(crypto.randomUUID(),query,true);old.flow.ready();old.flow.move();await old.save()
const repeat=visit(other,query,false);repeat.flow.ready();repeat.flow.move();await repeat.save()
const self=visit(device,query,true);self.flow.ready();self.flow.move();await self.save()
const unknown=visit(crypto.randomUUID(),query.replace(senderLink,newToken()))
unknown.flow.ready();unknown.flow.move();await unknown.save()
const stale=visit(crypto.randomUUID(),query.replace(m,'malmo-lost'))
stale.flow.ready();stale.flow.move();await stale.save()
const noReady=visit(crypto.randomUUID(),query);await noReady.save()
const classic=visit(crypto.randomUUID(),'?area=STO-SERGELS-TORG',false,'desktop')
classic.flow.ready();classic.flow.move();classic.flow.link('tap',newToken(),'guide','')
classic.records.forEach(r=>r.arm='classic')
await classic.save()
now+=181000
const data=await report()
assert(![device,other,senderLink,digest(device),reply].some(key=>JSON.stringify(data).includes(key)))
const [all]=data,opening=data.find(v=>v.bucket==='malmo/desktop/'+buildId+'/opening')
assert.equal(all.bucket,'')
assert.equal(all.visits,10);assert.equal(all.ready,9);assert.equal(all.active,9);assert.equal(all.browsers,7)
assert.equal(all.taps,3);assert.equal(all.copies,1);assert.equal(all.sheetReturns,1);assert.equal(all.linked,1)
assert.equal(all.medianMs,1310);assert.equal(all.triple,1);assert.equal(all.mature,9)
assert.equal(all.arrivals,5);assert.equal(all.friendReady,4);assert.equal(all.friendActive,4);assert.equal(all.friendReshare,1)
assert.equal(all.newcomers,2)
assert.equal(opening.newcomers,2)
for(const k of ['visits','browsers','triple','prompted','tapped','completed','opened','played','activated','reshared'])assert.equal(opening[k],1,k)
const fromYesterday=(await report(today,today))[0],arrivedToday=(await report(next,next))[0]
assert.equal(fromYesterday.newcomers,2);assert.equal(fromYesterday.arrivals,0);assert.equal(fromYesterday.medianMs,720)
assert.equal(arrivedToday.newcomers,0);assert.equal(arrivedToday.arrivals,5)
assert.equal(data.find(v=>v.bucket==='stockholm/desktop/'+buildId+'/classic').taps,1)
assert.equal(db.prepare('SELECT count(*) AS n FROM rewards').get().n,0)
if(process.argv.includes('--fixture'))console.log('FIXTURE '+JSON.stringify(data))
Date.now=realNow
db.close()
console.log('PASS isolated Worker and SQLite, ordered funnel, distinct 180s window, median, deduplication, same browser, stale and cross-day attribution')
