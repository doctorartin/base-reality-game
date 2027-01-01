// Fixtures only, never a hosted visit. Node 22+.
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {setImmediate as tick} from 'node:timers/promises'
import {encodeEvent,decodeEvent,featureNames,validateChunk,maxTime} from '../../src/replay/wire.js'
import {observeInterface} from '../../src/replay/interface.js'
import {connectReplay} from '../../src/replay/sharing.js'
import {summarize,projection,projectedSummary,aggregate} from '../../src/replay/evidence.js'
import {report} from './report.mjs'

const release='01ae402c9309',run='0'.repeat(32),key='b'.repeat(32)
const week=604800000,tabKey='br.replay.tab.1',receiptKey='br.replay.erase.1'
const fake='no-copy-example-341537'
for(const kind of ['input','form','file','external','audio','url','__proto__','constructor','screenText','state','camera']){
  assert.equal(encodeEvent(1,0,kind,{secret:fake}),undefined)
  assert.equal(decodeEvent([1,0,kind,fake]),undefined)
}
assert.deepEqual(encodeEvent(1,20,'city',{city:2200030,playable:0,name:fake}),[1,20,'label',0])
assert.equal(decodeEvent([1,20,'label',0,fake]),undefined)
assert.equal(decodeEvent([1,20,'check',fake,'import','block','unknown','unknown','unknown']),undefined)
assert.equal(decodeEvent([1,20,'point',0,'up',1,2,'map']),undefined)
assert.equal(decodeEvent([1,20,'point',1,'up',3,1001,'map']),undefined)
assert.equal(decodeEvent([1,20,'feature','trailer','attempt',fake]),undefined)
assert.equal(decodeEvent([1,20,'key',fake,1]),undefined)
assert.equal(encodeEvent(1,20,'button',{ui:'profile',input:'touch',x:20,y:1}),undefined)
assert.equal(decodeEvent([1,20,'city',122,0]),undefined)
assert.equal(decodeEvent([1,maxTime+1,'move']),undefined)
console.log('PASS frozen event allowlist, no city identifiers, input text, form keys or arbitrary diagnostic strings')

function world(){
  const els=new Map(),listeners=new Map(),hooks=new Map(),timers=new Map()
  function bind(to){
    return (name,fn,opt)=>{
      to.set(name,fn)
      opt?.signal?.addEventListener('abort',()=>to.delete(name))
    }
  }
  const item=id=>({
    id,hidden:false,classList:{contains:x=>x==='shown'},disabled:false,isConnected:true,open:false,
    closest(){return null},setAttribute(k,v){this[k]=v},dataset:{},contains(){return false},
    get value(){throw Error('No form reads')},get href(){throw Error('No link reads')}
  })
  for(const id of ['traceInvite','traceToggle','traceNotice','traceYes','traceNo','traceErase','lookStick','moveStick',
    'touchGuides','help','primaryHint','trailer','creatorMap','builderInfo','feedbackDialog','findAddress','playerCard','buildBadge'])els.set(id,item(id))
  const get=id=>els.get(id)
  get('traceInvite').hidden=true
  get('touchGuides').dataset.mode='drive'
  const win={innerWidth:400,innerHeight:800,addEventListener:bind(hooks),
    setTimeout:fn=>timers.set(fn,fn),IntersectionObserver:class{
      constructor(cb){this.cb=cb}
      observe(target){this.cb([{target,isIntersecting:true,intersectionRatio:.8}])}
      disconnect(){}
    }}
  const doc={hidden:false,addEventListener:bind(listeners),getElementById:get,
    querySelector:s=>s.startsWith('meta')?{content:release}:null}
  const fire=(name,target,fields)=>listeners.get(name)?.({isTrusted:true,pointerType:'touch',timeStamp:222,
    clientX:200,clientY:400,pointerId:7,target,...fields})
  const runTimers=()=>{for(const [fn] of timers){timers.delete(fn);fn()}}
  return {els,get,win,doc,fire,runTimers,hooks}
}

{
  const {get,win,doc,fire,runTimers}=world()
  const events=[]
  const ui=observeInterface((k,d)=>events.push([k,d]),{doc,win})
  ui.change('focus',{verb:'board'})
  runTimers()
  const shown=()=>events.filter(([k,d])=>k==='feature'&&d.stage==='shown').map(([,d])=>d.feature)
  assert(shown().includes('steer')&&shown().includes('drive')&&shown().includes('dual')&&!shown().includes('look'))
  assert(!shown().includes('preview'),'An ordinary place badge does not offer a draft preview')
  assert(!ui.hideScene())
  const trailer={matches:s=>s==='video#trailer[data-br-trailer]',get currentSrc(){throw Error()}}
  fire('play',{matches:()=>false})
  assert(!ui.hideScene())
  for(const k of ['play','playing'])fire(k,trailer)
  assert(ui.hideScene())
  fire('ended',trailer)
  assert(!ui.hideScene())
  assert.deepEqual(events.filter(([k,d])=>k==='feature'&&d.feature==='trailer')
    .map(([,d])=>d.stage),['eligible','shown','attempt','success','exit'])
  get('creatorMap').open=true;ui.change('map')
  ui.zoom(12)
  assert(ui.hideScene())
  fire('focusin',get('findAddress'))
  assert(events.some(([,e])=>e.feature==='search'&&e.stage==='attempt'))
  const map={closest:s=>s==='#atlasMap'}
  for(const id of [10,23,88])fire('pointerdown',map,{pointerId:id})
  fire('pointerdown',map,{pointerId:96})
  fire('pointermove',map,{pointerId:23,clientX:175})
  fire('pointerup',map,{pointerId:23})
  const points=()=>events.filter(([k])=>k==='point').map(([,d])=>d)
  assert.deepEqual(points().map(x=>x.id),[1,2,3,2,2])
  assert.deepEqual(points()[0],{role:'map',id:1,phase:'down',x:500,y:500})
  get('builderInfo').open=true
  ui.change('menu');fire('pointerdown',map,{pointerId:29})
  assert.equal(points().length,5)
  assert(events.some(([k,d])=>k==='screen'&&d.screen==='help'))
  get('feedbackDialog').open=true
  ui.change('menu');fire('pointerdown',map)
  get('feedbackDialog').open=false;get('builderInfo').open=false;get('playerCard').open=true;ui.change('menu')
  fire('pointermove',map,{pointerId:10})
  assert.equal(points().length,5)
  assert(!JSON.stringify(events).includes(fake))
  ui.close()
  const n=events.length
  fire('playing',trailer);runTimers()
  assert.equal(events.length,n)
  console.log('PASS actual control exposure, driving steering hints, protected dialogs, designated trailer and mobile map contacts')
}

function store(initial={}){
  const values=new Map(Object.entries(initial))
  return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)}
}
const interval=new Map()
const originalSetTimeout=globalThis.setTimeout
Object.assign(globalThis,{setInterval:fn=>{interval.set(fn,fn);return fn},clearInterval:fn=>interval.delete(fn),
  setTimeout:(fn,t)=>{if(t<1000)return originalSetTimeout(fn,t)},innerWidth:420,innerHeight:780})
async function settle(fn){
  for(let i=0;i<120&&!fn();i++)await tick()
  assert(fn())
}
function browser({prior='yes',privacy,testing=false,offline=false,storage=true,allowHook}={}){
  interval.clear()
  const {get,win,doc,hooks}=world()
  const session=store(),local=store({'br.play-traces.1':prior})
  if(!storage)local.setItem=()=>{throw Error('full')}
  const nav={onLine:!offline,...privacy}
  Object.defineProperty(globalThis,'navigator',{value:nav,configurable:true})
  Object.assign(globalThis,{window:win,document:doc,sessionStorage:session,localStorage:local})
  const posts=[],payloads=[]
  globalThis.fetch=async(url,options)=>{
    assert.equal(url,'/api/journey')
    assert.equal(options.headers['X-BR-Replay'],'1')
    assert.equal(options.referrerPolicy,'no-referrer')
    assert.equal(options.credentials,'same-origin')
    const body=options.body
    const part=options.headers['X-BR-Part']
    const data=part?JSON.parse(Buffer.from(options.headers['X-BR-Flush']?body:gunzipSync(body))):JSON.parse(body)
    if(part){assert(validateChunk(data));payloads.push(data)}
    posts.push(part?'part':data.op)
    if(data.op==='allow'&&allowHook)await allowHook()
    return Response.json({ok:true,part:Number(part),release})
  }
  const track=(k,d)=>track.replay?.event(k,d)
  track.flush=async()=>{}
  function open(){
    const app=connectReplay({track,run,headers:{},query:new URLSearchParams(),testing:{active:testing},testingOnly:testing})
    app.ready()
    return app
  }
  const press=id=>get(id).onclick?.({isTrusted:true})
  return {open,press,get,session,local,posts,payloads,track,nav,hooks}
}

for(const choice of [{privacy:{doNotTrack:'1'}},{privacy:{globalPrivacyControl:true}},{testing:true}]){
  const b=browser(choice);b.open();b.press('traceYes')
  assert(b.get('traceInvite').hidden&&!b.track.replay.enabled())
  assert(!b.posts.length&&!b.track.capture)
}
{
  const b=browser({prior:'no'});b.open()
  assert(b.get('traceInvite').hidden&&!b.track.replay.enabled())
}
{
  const b=browser({storage:false});b.open();b.press('traceYes')
  assert(!b.track.replay.enabled()&&!b.posts.length&&!b.track.capture)
}
{
  const b=browser()
  b.local.setItem(receiptKey,JSON.stringify([{run,key,until:Date.now()+week}]))
  b.open()
  assert(!b.get('traceInvite').hidden)
  b.get('traceYes').onclick({isTrusted:false})
  assert(!b.track.capture&&!b.track.replay.enabled())
  b.press('traceNo')
  assert(!b.track.replay.enabled()&&b.local.getItem(receiptKey)&&!b.posts.length)
  assert(!b.get('traceErase').hidden)
  b.press('traceErase')
  await settle(()=>!b.local.getItem(receiptKey))
  assert.deepEqual(b.posts,['delete'])
}
{
  const b=browser();b.open()
  assert(!b.track.replay.enabled()&&!b.posts.length)
  b.press('traceYes')
  await settle(()=>b.get('traceNotice').textContent.startsWith('Sharing'))
  assert(b.track.capture&&b.track.replay.enabled())
  b.track('feedback_sent',{category:'feature',source:'help',text:fake})
  b.track('file',{name:fake,contents:fake});b.track('leave')
  await settle(()=>b.posts.includes('part'))
  assert(!JSON.stringify(b.payloads).includes(fake))
  assert(b.payloads[0].events.some(e=>e[2]==='feedback_sent'))
  b.nav.onLine=false
  b.press('traceToggle')
  assert(!b.track.capture&&!b.track.replay.enabled()&&!b.session.getItem(tabKey))
  assert(JSON.parse(b.local.getItem(receiptKey))[0].pending)
  b.nav.onLine=true;b.hooks.get('online')()
  await settle(()=>!b.local.getItem(receiptKey))
  assert.deepEqual(b.posts,['allow','part','delete'])
}
{
  let resume
  const b=browser({allowHook:()=>new Promise(r=>resume=r)});b.open();b.press('traceYes')
  await settle(()=>!!resume)
  b.hooks.get('storage')({key:'br.replay.refusal.1',newValue:'1'})
  resume()
  await settle(()=>b.posts.includes('delete'))
  assert(!b.track.capture&&!b.track.replay.enabled()&&!b.posts.includes('part'))
}
{
  const b=browser({offline:true});b.open();b.press('traceYes')
  assert(b.track.replay.enabled())
  const previous=Date.now
  try{
    const later=Date.now()+maxTime+1
    Date.now=()=>later
    for(const [timer] of interval)timer()
    assert(!b.track.capture&&!b.session.getItem(tabKey)&&!b.posts.length)
  }finally{Date.now=previous}
}
console.log('PASS no historic consent upgrade, equal decline without erasing unrelated visits, blocked storage, GPC/DNT, owner exclusion, expiry, offline and racing withdrawal')

// Prevent projection truncation, a voluntary cancellation, another visit's
// outcome, or a successful retry from producing a false blocker.
function summarizeRun(id,events){
  const c={v:1,start:0,end:events.length*100,frames:[],lost:0,events:events.map(([kind,d],i)=>encodeEvent(i+1,100*i,kind,d))}
  assert(validateChunk(c))
  const s=summarize(null,c)
  return {id:id.toString(16).padStart(32,'0'),v:1,started:Date.now()-10000,part:1,release,platform:'mobile',source:'x',
    summary:s,...projection(s)}
}
const check=(step,flow='import')=>['check',{step,flow,scope:'block',file:'unknown',size:'unknown',version:'unknown'}]
const attempt=['upload_open'],show=['feature',{feature:'upload',stage:'shown',reason:'none'}]
const share=['share',{source:'map'}]
const runs=[
  summarizeRun(1,[show,attempt,check('file.zip'),['leave']]),
  summarizeRun(2,[attempt,check('json.invalid'),show,attempt,check('storage.saved','retry'),check('preview.requested','retry'),['leave']]),
  summarizeRun(3,[show,attempt,check('chooser.cancel'),share,['cancelled',{source:'map'}]]),
  summarizeRun(4,[show,attempt,['leave']]),
  summarizeRun(5,[show,check('preview.opened'),check('preview.playable'),check('signin.required','publish'),share,['returned',{source:'map'}]]),
  summarizeRun(6,[check('package.missing_chunk','renew'),check('renew.valid','renew'),['leave']])
]
const full=aggregate(runs)
const row=(a,k)=>a.rows.find(r=>r.key===k)
// Closing before an acknowledgement leaves the outcome unknown. Neither
// a missing tail nor a hidden tab is proof the player abandoned an action.
const interrupted=[summarizeRun(7,[show,attempt]),summarizeRun(8,[show,attempt,['hidden']]),
  {...summarizeRun(9,[show,attempt,['leave']]),lost:1},{...summarizeRun(10,[show]),part:0}]
for(const input of [interrupted,interrupted.map(r=>({...r,summary:null}))]){
  const result=report(input,{examples:4})
  assert.equal(result.grants,4)
  assert.equal(result.emptyGrants,1)
  assert.equal(result.visits,3)
  assert.deepEqual(result.capture,{exit:1,hidden:1,open:1,unknown:0,gaps:1,partial:3})
  assert.deepEqual(result.cohorts[0].capture,result.capture)
  assert.equal(row(result,'upload').exit,1)
  assert.equal(row(result,'upload').noOutcome,3)
  assert.equal(row(result,'upload').failedAfterAttempt,0)
  assert(result.sample.every(r=>r.partial))
  assert.equal(result.bottlenecks.length,0)
}
const older=report([{...interrupted[0],summary:null,outline:'{"steps":[]}'}])
assert.equal(older.capture.unknown,1)
assert.equal(older.capture.partial,1)
const stalled=report([summarizeRun(11,[attempt,['error',{stage:'game',reason:'failed'}]])])
assert.equal(stalled.totals.gameIssues,1)
assert.equal(row(stalled,'interact').failed,0)
assert.equal(row(stalled,'upload').noOutcome,1)
assert.equal(stalled.bottlenecks.length,0)
const up=row(full,'upload')
assert.equal(up.attempted,4)
assert.equal(up.shown,5)
assert.equal(up.attemptedAfterShown,4)
assert.equal(up.cancelledAfterAttempt,1)
assert.equal(up.succeededAfterAttempt,1)
assert.equal(up.noOutcome,1)
assert.equal(up.repeat,1)
assert.equal(up.failedAfterAttempt,1)
assert.equal(up.exit,1)
assert.equal(up.waitMs,400)
assert.deepEqual(up.unresolvedReasons,{'file.zip':1})
assert.equal(full.bottlenecks.length,1)
assert.equal(row(full,'preview').succeededAfterAttempt,1)
assert.equal(row(full,'preview').attempted,1)
assert.equal(row(full,'share').succeededAfterAttempt,0)
assert.equal(row(full,'share').cancelledAfterAttempt,1)
assert.equal(row(full,'share').noOutcome,1)
assert.equal(full.totals.signInRequired,1)
assert.equal(full.totals.renewEvents,2)
const projectionRows=runs.map(r=>({...r,summary:'{"v":1,"features":{' }))
const short=report([{table_name:'replay_sessions',rows:[...projectionRows,...projectionRows,
  {...runs[0],started:Date.now()-week-1}],offset:0,has_more:true}],{examples:3})
assert.equal(short.partial,true);assert.equal(short.skipped,1);assert.equal(short.duplicates,6)
assert.equal(short.sample.length,3);assert.equal(short.short,6)
assert.equal(short.rows.length,featureNames.length)
for(const key of featureNames){
  const fullRow=row(full,key),shortRow=row(short,key)
  assert.equal(shortRow.firstMs,null)
  for(const name of ['attempted','shown','attemptedAfterShown','eligible','success','failed','repeat','exit','cancelledAfterAttempt','succeededAfterAttempt','failedAfterAttempt','noOutcome'])
    assert.equal(fullRow[name],shortRow[name],key+' '+name)
}
const typed=report(runs,{source:'x',examples:3})
const ownerFixture={...runs[0],source:'owner_qa'}
assert.deepEqual(report([ownerFixture,...runs],{source:'x',examples:3}),typed)
assert.deepEqual(report([ownerFixture,...runs]),report(runs))
assert.equal(report([ownerFixture,...runs],{source:'owner_qa'}).visits,1)
assert.equal(report(runs,{source:'owner_qa'}).visits,0)
assert.equal(typed.rows.find(f=>f.key==='upload').waitMs,400)
assert.equal(typed.short,0)
assert.equal(typed.sample.length,3)
assert.equal(report(runs,{platform:'desktop'}).visits,0)
assert(!JSON.stringify(typed).includes(runs[0].id))
assert.throws(()=>report({table_name:'replay_chunks',rows:[]}))
assert(!projectedSummary('bad'))
const jump={...runs[4],source:'direct',via:'preview',prior:runs[1].id,started:runs[1].started+1000}
const posted={...summarizeRun(14,[['publish_start',{scale:'block'}],check('publish.complete','publish')]),
  via:'signin',prior:jump.id,source:'direct',started:jump.started+1000}
const trace=[runs[1],jump,posted]
for(const input of [trace,trace.map(x=>({...x,summary:null}))]){
  const path=report(input,{source:'x'})
  assert.equal(path.visits,1)
  assert.deepEqual(path.builder,{requested:1,linked:1,opened:1,playable:1,failed:0,unknown:0,publishTried:1,published:1})
  assert(!JSON.stringify(path).includes(jump.id))
}
assert.equal(report([runs[1],runs[4]]).builder.unknown,1)
assert.equal(report([runs[1],{...jump,release:'b'.repeat(12)}]).builder.linked,0)
console.log('PASS linked builder coverage, same release, clipped and full rows, no guesses for missing links')
const perf=summarizeRun(15,[['pulse',{active:10000,fps:36,slow:2}],['pulse',{active:20000,fps:44,slow:1}]])
const group=report([perf,runs[0]]).cohorts[0]
assert.deepEqual(group.performance,{visitsWithPulse:1,avgActiveAtLastPulseMs:20000,fpsSamples:2,meanSampledFps:40})
assert.equal(report([runs[0]]).cohorts[0].performance.meanSampledFps,null)
console.log('PASS sampled performance separates missing pulses from measured sessions')
const many=summarizeRun(11,Array.from({length:230},(_,i)=>check(i%2?'json.invalid':'registry.unavailable')))
assert(many.outline.length<=456&&JSON.parse(many.outline).omitted>0&&many.summary.steps.length===36)
assert.deepEqual(JSON.parse(many.outline).steps.at(-1),many.summary.steps.at(-1))
console.log('PASS failure vs cancellation, unresolved vs retry, renewal, sign-in, shown controls, redacted owner digest, clipped reader rows and TTL')

