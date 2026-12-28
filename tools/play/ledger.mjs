// Real route verifier + Worker + disposable SQLite. Only the simulator clock
// and player samples are synthetic. No network, accounts or live map writes.
import assert from 'node:assert/strict'
import {setup} from '../creator/env.mjs'
import {routes} from '../../src/play/routes.js'
import {beginRun,record,sample,separation} from '../../src/play/rules.js'
import {ACTIVITY} from '../../src/play/catalog.js'
import {playReport} from '../../worker/play.js'
import {advance} from '../../src/play/economy.js'
import {wallet} from '../../src/wallet.js'
import {progression} from '../../src/play/progress.js'
const {db,send,env}=setup()
const second='11111111-2222-3333-4444-555555555555'
const id=()=>crypto.randomUUID()
const ok=async p=>{const [status,v]=await p;assert.equal(status,200,JSON.stringify(v));return v}
const get=user=>ok(send('play/state',user))
const start=(user,route,retry=false)=>ok(send('play/start',user,{...route,retry}))
const post=(user,version,ops,receipt=id())=>send('play/commit',user,{revision:version,ops,receipt})
export function walk(route,speed=4.5){
  const run=beginRun(route)
  let t=0,last=route
  record(run,sample(0,route))
  for(const p of route.points.slice(1)){
    const steps=Math.ceil(separation(last,p)/(.35*speed))
    for(let i=1;i<=steps&&!run.result;i++){
      const point={x:last.x+(p.x-last.x)*i/steps,z:last.z+(p.z-last.z)*i/steps}
      assert(record(run,sample(t+=350,point)),run.fail)
    }
    last=p
  }
  assert(run.result)
  return run.events
}
const course=routes('malmo').find(r=>r.kind==='hunt')
const ref={city:course.city,version:course.version,route:course.id}
const attempt=async(user,speed=4.5,retry=false)=>{
  const {ticket}=await start(user,ref,retry)
  const events=walk(course,speed)
  db.prepare('UPDATE play_attempt SET started=started-? WHERE ticket=?').run(events.at(-1)[0],ticket)
  return {...ref,events,ticket}
}
assert.equal((await get()).state,null)
assert.equal((await post(null,0,[{type:'token'}]))[0],403)
assert.equal((await send('play/start',null,{...ref,version:42}))[0],404)
assert.equal((await send('play/start',null,{...ref,route:'mma.spurious'}))[0],404)
await ok(send('profile','a',{handle:'Nova',color:'mint'}))
const state=async()=> (await get('a')).state
assert.deepEqual((await state()).wallet,{cash:0,karma:0,big:null,small:null})
const credit={type:'claim',id:'coins',source:'shrub:-4600:400'}
const receipt=id()
await ok(post('a',0,[credit,credit,{type:'token'},{type:'claim',id:'bat'},{type:'social',delta:1}],receipt))
assert.equal((await ok(post('a',0,[credit],receipt))).replayed,true)
assert.deepEqual((await state()).wallet,{cash:16,karma:1,big:'bat',small:null})
for(const ops of [[{type:'reward',amount:999}],[{type:'spend',id:'minigun',price:1}],[{type:'claim',id:'__proto__'}],[{type:'enroll',ticket:id()}],[{type:'throw',id:'bat'}]])
  assert.equal((await post('a',1,ops))[0],400)
const compete=await Promise.all([post('a',1,[{type:'spend',id:'crowbar'}]),post('a',1,[{type:'spend',id:'crowbar'}])])
assert.deepEqual(compete.map(x=>x[0]).sort(),[200,409])
assert.equal((await state()).wallet.cash,1)
await ok(post('a',2,[credit,{type:'claim',id:'pop'},{type:'claim',id:'bat'},{type:'drop',id:'bat'}]))
assert.deepEqual((await state()).wallet,{cash:1,karma:1,small:'pop',big:null})
const old=await attempt('a'),run=await attempt('a')
assert.equal((await send('play/finish','a',old))[0],409)
for(const data of [{...run,score:999999},{...run,events:run.events.slice(0,3)},{...run,events:[run.events[0],run.events.at(-1)]}])
  assert.equal([400,422].includes((await send('play/finish','a',data))[0]),true)
assert.equal((await send('play/finish',null,run))[0],409)
const finish=(user,run)=>ok(send('play/finish',user,run))
const [a,b]=await Promise.all([finish('a',run),finish('a',run)])
assert.equal(a.share,b.share)
const R=ACTIVITY.hunt.reward
assert.equal(a.reward,R*3)
assert.equal(a.first,true)
assert.equal((await state()).wallet.cash,1+3*R)
const slower=await finish('a',await attempt('a',3.3,true))
assert.equal(slower.reward,R)
assert.equal(slower.best,a.score)
const faster=await finish('a',await attempt('a',6.4,true))
assert.equal(faster.reward,2*R)
assert.equal(faster.best,faster.score)
assert.equal((await state()).wallet.cash,1+6*R)
const friend=await ok(send('play/invite?id='+a.share,null,null,second))
assert.equal(friend.id,course.id)
assert.equal(friend.score,a.score)
assert.equal((await send('play/invite?id='+id()))[0],404)
const move=(amt,user=null)=>send('play/moved?id='+a.share,user,{distance:amt},second)
assert.equal((await move(0))[0],400)
await ok(move(8,'a'))
// Signing out on the sender's browser is not a second player.
await ok(send('play/moved?id='+a.share,null,{distance:6}))
assert.equal(db.prepare('SELECT count(*) n FROM play_arrival').get().n,0)
await ok(move(2.1));await ok(move(3.2))
assert.equal(db.prepare('SELECT count(*) n FROM play_arrival').get().n,1)
const guest=await finish(null,await attempt(null))
const again=await finish(null,await attempt(null))
assert(guest.first&&!again.first)
assert.equal((await get()).state,null)
assert.equal((await get()).scores[0].score,guest.score)
assert.equal(db.prepare('SELECT count(*) n FROM play_wallet').get().n,1)
assert.equal(db.prepare("SELECT sum(hits) n FROM activity WHERE kind='challenge_complete'").get().n,5)
const report=await playReport((s,...a)=>env.DB.prepare(s).bind(...a),'2026-01-01','2099-12-31',Date.now())
assert.equal(report.eligible,0)
const first=db.prepare('SELECT * FROM play_cohort').get(),hour=3600000
assert.equal(db.prepare('SELECT count(*) n FROM play_cohort').get().n,1)
const measure=t=>playReport((s,...a)=>env.DB.prepare(s).bind(...a),'2026-01-01','2099-12-31',first.first_finish+t*hour)
const ping=t=>db.prepare("INSERT INTO activity VALUES('sample',?,'playing','',1,?) ON CONFLICT(day,visitor,kind,area) DO UPDATE SET last=excluded.last").run(first.browser+':signed',first.first_finish+hour*t)
ping(23)
assert.equal((await measure(49)).returned,0)
ping(24);ping(46);ping(51)
assert.equal((await measure(47)).eligible,0)
const full=await measure(48)
assert.equal(full.eligible,1)
assert.equal(full.returned,1)
assert.equal(db.prepare('SELECT returned FROM play_cohort').get().returned,first.first_finish+24*hour)
// One enrolment batch may contain many signed-in, pre-profile results.
// Replaying all of them against a fresh revision must still pay only once.
const batch=[]
for(let i=0;i<10;i++){
  const run=await attempt('later')
  await finish('later',run)
  batch.push({type:'enroll',ticket:run.ticket})
}
await ok(send('profile','later',{handle:'EarlyPlayer',color:'mint'}))
db.prepare("UPDATE profiles SET created=created+1 WHERE handle='EarlyPlayer'").run()
// Reload right after enrolment, before the tab has sent its ticket batch.
const {state:before} = await get('later')
globalThis.window=new EventTarget()
let journal=JSON.stringify({tag:before.tag,revision:0,flight:{revision:0,ops:batch,receipt:id()},pending:[]})
globalThis.sessionStorage={getItem:()=>journal,setItem:(k,v)=>journal=v,removeItem:()=>journal=null}
const walletAfterReload=wallet(true)
const recovery=progression({api:(path,data)=>ok(send(path,'later',data)),balance:walletAfterReload,props:{},
  notify:msg=>assert.fail(msg),update(){},registered:()=>true})
await recovery.load()
assert.equal(walletAfterReload.cash,12*R)
assert.equal(journal,null)
await ok(post('later',1,batch))
assert.equal((await get('later')).state.wallet.cash,12*R)
await ok(send('profile','walker',{handle:'Walker',color:'mint'}))
await get('walker')
const walletDrop={type:'claim',id:'wallet',source:'owner:street:4123456789',taken:true}
await ok(post('walker',0,[walletDrop,walletDrop]))
assert.equal((await get('walker')).state.wallet.cash,5)
assert.equal((await post('walker',1,[{...walletDrop,source:'owner:street:invalid'}]))[0],400)
const w={cash:1000000,karma:0,small:'pop',big:'crowbar'}
assert.deepEqual(advance(w,[{type:'case'},{type:'case'}],['legacy-case']).wallet,w)
const horizon=Date.now()+3*86400000
const eligible=await measure(horizon)
const completed=db.prepare("SELECT sum(hits) AS n FROM activity WHERE kind='challenge_complete'").get().n
const personal=await finish('curator',await attempt('curator'))
assert(personal.verified&&personal.first)
assert.equal((await get('curator')).scores[0].score,personal.score)
assert.deepEqual(await measure(horizon),eligible)
assert.equal(db.prepare("SELECT sum(hits) AS n FROM activity WHERE kind='challenge_complete'").get().n,completed)
console.log('PASS owner challenge result saved, completion and return measurements unchanged')
console.log('PASS profile CAS, reload, guest isolation, slots, purchase, one-shot rewards, start and version, verifier, first / repeat / PB, shared score, movement and cohort maturity')
