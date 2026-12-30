// Deterministic delivery and lifecycle tests. No browser or network.
import assert from 'node:assert/strict'
import {gzipSync,gunzipSync} from 'node:zlib'
import {setImmediate as tick} from 'node:timers/promises'
import {keepaliveFetch} from '../../src/keepalive.js'
import {startJourney} from '../../src/journey.js'
import {recorder} from '../../src/replay/recorder.js'
import {validateChunk} from '../../src/replay/wire.js'
import {aggregate,summarize} from '../../src/replay/evidence.js'

const check={flow:'import',scope:'block',file:'unknown',size:'unknown',version:'unknown'}
function fixture({pack=gzipSync,reply=()=>true}={}){
  let t=0
  const posts=[],tasks=[]
  const r=recorder({clock:()=>t,schedule:f=>tasks.push(f),pack,
    send(bytes,part,raw){
      posts.push({bytes:Buffer.from(bytes),part,raw})
      return reply(posts.length)
    }})
  const chunk=i=>{
    const {bytes,raw}=posts[i]
    assert(bytes.length>0&&bytes.length<=(raw?20:32)*1024)
    const c=JSON.parse(raw?bytes:gunzipSync(bytes))
    assert(validateChunk(c))
    return c
  }
  return {r,posts,tasks,chunk,next:()=>t+=100}
}
const kinds=c=>c.events.map(e=>e[2])

for(const fail of [false,true]){
  const packing=Promise.withResolvers(),ack=Promise.withResolvers()
  const {r,posts,chunk,next}=fixture({pack:()=>packing.promise,reply:n=>n===1?ack.promise:true})
  r.event('opt_in')
  r.capture(next(),()=>[1,2,6])
  r.event('map')
  const stale=r.flush()
  r.capture(next(),()=>[1,2,6])
  r.event('upload_open')
  r.event('hidden')
  const final=r.flush(true)
  assert.equal(posts.length,1,'Dispatch before compression or a later task can run')
  assert(posts[0].raw)
  assert.deepEqual(kinds(chunk(0)),['opt_in','map','upload_open','hidden'])
  assert.equal(chunk(0).frames.length,2)
  assert.equal(chunk(0).lost,0)
  if(fail)packing.reject(Error('stale compressor'))
  else packing.resolve(gzipSync('{}'))
  await stale
  r.event('leave')
  await r.flush(true)
  assert.equal(posts.length,1,'A stale callback cannot unlock or replace a sent part')
  ack.resolve(true)
  await final
  assert.deepEqual(posts.map(p=>[p.part,p.raw]),[[1,true],[2,true]])
  assert.deepEqual(kinds(chunk(1)),['leave'])
  assert.equal(r.stats().pending,0)
}
console.log('PASS synchronous final dispatch during suspended compression, late success/rejection, ordered ACK tail')

{
  const ack=Promise.withResolvers()
  const {r,posts,chunk,tasks,next}=fixture({reply:n=>n===2?ack.promise:true})
  r.event('opt_in')
  r.event('upload_open')
  assert.equal(tasks.length,1)
  tasks.shift()()
  await tick()
  assert.equal(r.stats().part,1)
  const prefix=Buffer.from(posts[0].bytes)
  next()
  r.event('check',{...check,step:'chooser.selected'})
  assert.equal(tasks.length,1)
  tasks.shift()()
  await tick()
  assert.equal(posts.length,2)
  next()
  r.event('check',{...check,step:'json.invalid'})
  r.event('hidden')
  await r.flush(true)
  assert.equal(posts.length,2,'Do not race the unacknowledged part')
  assert.equal(r.stats().part,1)
  // The last accepted state must stand alone if the process never resumes.
  const upload=aggregate([{summary:summarize(null,chunk(0))}]).rows.find(r=>r.key==='upload')
  assert.deepEqual([upload.attempted,upload.noOutcome,upload.failed,upload.exit],[1,1,0,0])
  r.stop()
  ack.resolve(true)
  await tick()
  assert.equal(posts.length,2,'Stopped recording cannot send its queued tail')
  assert.deepEqual(posts[0].bytes,prefix)
}
console.log('PASS milestone sent before close, interrupted ACK preserves prefix and unknown outcome, stop discards tail')

{
  const {r,posts,chunk,next}=fixture({reply:n=>n!==1})
  r.event('move')
  await r.flush()
  assert.equal(r.stats().part,0)
  next()
  r.event('drive',{vehicle:'car'})
  r.event('hidden')
  await r.flush(true)
  assert.deepEqual(posts.map(p=>[p.part,p.raw]),[[1,false],[1,false],[2,true]])
  assert.deepEqual(posts[0].bytes,posts[1].bytes)
  assert.deepEqual(kinds(chunk(2)),['drive','hidden'])
  assert.equal(r.stats().part,2)
  assert.equal(r.stats().delivered,100)
}
console.log('PASS retry after ambiguous delivery reuses identical bytes and part before the new tail')

{
  const {r,posts,chunk}=fixture()
  r.event('upload_open')
  for(let i=0;i<1800;i++)r.event('drag',{side:'right',input:'touch',mode:'walk',count:1,dual:0,x:500,y:500})
  r.event('check',{...check,step:'file.zip'})
  r.event('leave')
  await r.flush(true)
  assert.equal(posts.length,1)
  assert(posts[0].raw)
  const tail=chunk(0)
  assert.deepEqual(kinds(tail),['upload_open','check','leave'])
  assert.equal(tail.lost,1800)
}
console.log('PASS congested exit keeps milestones in 20 KiB, explicitly counts dropped samples')

{
  const requests=[]
  const host={fetch(url,init){
    const drain=Promise.withResolvers()
    requests.push({url,keepalive:init.keepalive,size:Buffer.byteLength(init.body),drain})
    return {arrayBuffer:()=>drain.promise}
  }}
  const post=(url,body,replay=false)=>keepaliveFetch('/api/'+url,
    {body,headers:replay?{'X-BR-Replay':'1'}:{}},undefined,host)
  const group=[
    ()=>post('journey',new Uint8Array(40000).subarray(10,32778),true),
    ()=>post('journey','å'.repeat(7680)),
    ()=>post('build-checks','x'.repeat(2048)),
    ()=>post('loop','x'.repeat(1024)),
    ...Array(4).fill(()=>post('journey','x'.repeat(512),true)),
    ()=>post('play/commit','x'.repeat(12288))
  ]
  for(const order of [group,group.toReversed()]){
    const pending=order.map(send=>send())
    await tick() // response headers have arrived, body consumption is pending
    assert(requests.every(r=>r.keepalive))
    pending.push(post('journey','x'),post('journey','x',true),post('play/commit','x'),post('loop','x'.repeat(65537)))
    assert(requests.slice(-4).every(r=>!r.keepalive))
    assert.equal(requests.reduce((total,r)=>total+(r.keepalive?r.size:0),0),65536)
    for(const r of requests.splice(0))r.drain.resolve()
    await Promise.all(pending)
  }
  const large={body:new Uint8Array(51200)}
  for(const fetch of [()=>{throw Error('sync')},async()=>{throw Error('network')},
    ()=>({arrayBuffer:async()=>{throw Error('aborted')}})]){
    await assert.rejects(keepaliveFetch('/api/journey',large,undefined,{fetch}))
  }
  const full=post('journey',large.body)
  assert(requests[0].keepalive)
  requests[0].drain.resolve()
  await full
}
console.log('PASS all five request paths, 65,536 simultaneous keepalive bytes, save and deletion reserves, rejection cleanup')

{
  const win=new EventTarget(),doc=new EventTarget(),posts=[]
  Object.assign(doc,{hidden:false,getElementById:()=>null})
  Object.assign(globalThis,{document:doc,window:win,addEventListener:win.addEventListener.bind(win),
    requestIdleCallback:()=>{},setInterval:()=>0,fetch:async (url,init)=>{
      posts.push({url,init,data:JSON.parse(init.body)})
      return Response.json({ok:true})
    }})
  const track=startJourney({active:true,run:'a'.repeat(32),platform:'mobile',city:'malmo',query:new URLSearchParams()})
  const visibility=hidden=>{doc.hidden=hidden;doc.dispatchEvent(new Event('visibilitychange'))}
  const pagehide=persisted=>win.dispatchEvent(Object.assign(new Event('pagehide'),{persisted}))
  assert(!track.enabled())
  visibility(true)
  pagehide(true)
  visibility(false)
  win.dispatchEvent(new Event('pageshow'))
  await track.flush()
  pagehide(false)
  visibility(true)
  pagehide(false)
  assert.deepEqual(posts.map(p=>p.data.status),['hidden','active','leave'])
  assert(posts.every(p=>p.url==='/api/journey'&&p.init.keepalive&&!p.init.headers['X-BR-Replay']&&
    p.data.detail===false&&p.data.events.length===0))
}
console.log('PASS persisted hide/restore, no duplicate hidden or downgraded leave, no replay without permission')
