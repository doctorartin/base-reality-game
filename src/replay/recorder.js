import {encodeEvent,packFrame,maxTime,maxEvents,maxFrames,maxParts,version} from './wire.js'
import {validScene} from './scene-wire.js'
import {failure} from '../creator/check-codes.js'

const defer=fn=>typeof requestIdleCallback==='function'?requestIdleCallback(fn,{timeout:600}):setTimeout(fn,35)
export const compress=async text=>new Uint8Array(await new Response(
  new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer())
const encoder=new TextEncoder()
const empty=()=>({v:version,start:-1,end:0,frames:[],events:[],lost:0})
const count=c=>c.frames.length+c.events.length
const rawLimit=120*1024,partLimit=32*1024,exitLimit=20*1024
const milestones=new Set(['move','drive','crash','map','kit','upload_open','publish','share','feedback_sent'])
const checks=new Set(['chooser.selected','preview.playable','preview.first_chunk','publish.complete'])
function trim(c,n){
  c.lost=Math.min(1e6,c.lost+n)
  c.start=Math.min(c.events[0]?.[1]??Infinity,c.frames[0]?.[0]??Infinity)
}
function halve(c){
  let n
  if(c.frames.length>1){
    // Keep keyframes or throw away a whole GOP. Never keep dependent
    // deltas without their base.
    const i=c.frames.findIndex((r,j)=>j>=c.frames.length/2&&!r[1])
    n=i>0?i:c.frames.length
    c.frames.splice(0,n)
  }else{
    if(c.events.length<=1)return false
    n=Math.ceil(c.events.length/2)
    c.events.splice(0,n)
  }
  trim(c,n)
  return count(c)>0
}
// Page exit cannot rely on an asynchronous compression task completing.
// Keep the newest semantic events. Raw, bounded keepalive gets canonical
// validation and compression on the Worker just like a normal part.
function terminal(items){
  // A suspended compressor may still hold its input. Reassemble only
  // never-sent rows, in order, without editing any offered body.
  const c=empty()
  for(const {c:chunk} of items){
    c.end=chunk.end
    c.lost+=chunk.lost
    c.events.push(...chunk.events)
    // Each rotated part begins at a keyframe. Equal rounded timestamps
    // across parts cannot be joined as two frames in the same part.
    if(chunk.frames[0]?.[0]<=c.frames.at(-1)?.[0]){
      c.lost+=c.frames.length;c.frames.length=0
    }
    c.frames.push(...chunk.frames)
  }
  trim(c,0)
  while(c.frames.length>maxFrames)halve(c)
  if(c.events.length>maxEvents||JSON.stringify(c.events).length>exitLimit-256){
    // Prefer discrete actions over high-rate samples on a congested exit.
    const n=c.events.length
    c.events=c.events.filter(r=>r[2]!=='drag'&&r[2]!=='sticks'&&r[2]!=='focus'&&
      !(r[2]==='point'&&r[4]==='move'))
    if(!c.events.length&&!c.frames.length)c.events.push(items.at(-1).c.events.at(-1))
    if(c.events.length>maxEvents)c.events.splice(0,c.events.length-maxEvents)
    trim(c,n-c.events.length)
  }
  let text=JSON.stringify(c)
  while(text.length>exitLimit){
    if(!halve(c))return null
    text=JSON.stringify(c)
  }
  return {c,body:encoder.encode(text),raw:true}
}
export function recorder({clock=()=>performance.now(),schedule=defer,pack=compress,send,onStop=()=>{},online=()=>true}){
  // No synchronous I/O (including storage) and no serialization in frame().
  let current=empty(),previous,checkpoint=0,next=0,stamp=0,seq=0,estimate=0
  let queued=false,working=null,stopped=false,ending=false,first=-1,backoff=0,retryAt=0
  let part=0,bytes=0,delivered=0,last=0,interval=100,pressure=1,loss=0,sceneCost=0
  const queue=[],marked=new Set()
  const time=()=>stamp=Math.max(stamp,Math.min(maxTime,Math.round(clock())))
  function stop(reason='revoked'){
    if(stopped)return
    stopped=true
    queue.length=0;previous=null;current=empty()
    onStop(reason)
  }
  const stats=()=>({part,bytes,delivered,interval,sceneCost,loss,pending:queue.length,buffered:count(current),stopped})
  const size=()=>part<1?2600:stamp-first<120000?9000:stamp-first<360000?22000:56000
  function rotate(){
    if(!count(current))return
    // Never evict an in-flight part. No retries are persisted to disk.
    if(queue.length>=4){
      const dropped=queue.splice(1,1)[0].c
      current.lost=Math.min(1e6,current.lost+count(dropped)+dropped.lost)
      loss+=count(dropped)
    }
    queue.push({c:current})
    current=empty();previous=null;estimate=0
  }
  function lost(n=1){loss+=n;current.lost=Math.min(1e6,current.lost+n)}
  function tick(t){
    if(current.start===-1)current.start=t
    current.end=t
    if(first<0)first=t
    if(t-current.start>=size()||estimate>93000||current.events.length>=maxEvents-48||current.frames.length>=maxFrames-10)soon()
  }
  function event(kind,fields){
    if(stopped)return
    const t=time(),row=encodeEvent(seq+1,t,kind,fields)
    if(!row)return
    if(current.events.length>=maxEvents||estimate>119000)rotate()
    if(kind==='leave'||kind==='hidden')ending=true
    if(kind==='resume')ending=false
    current.events.push(row);seq++
    estimate+=120
    tick(t)
    // A process kill may never dispatch a final page event. Checkpoint the
    // first key outcomes promptly without flushing every repeated action.
    const key=kind==='check'?(checks.has(row[3])?row[3]:failure(row[3])?'failure':''):milestones.has(kind)?kind:''
    if(key&&(!marked.has(key)||checks.has(key)&&t-current.start>1200)){
      marked.add(key)
      soon()
    }
  }
  function capture(now,sample){
    if(stopped||ending||now<next||typeof sample!=='function')return
    const t=time()
    if(t>=maxTime){soon();return}
    const late=t-first>=120000
    // Recover gently from frame pressure. rAF timestamps track visible
    // cadence, not device class. Safety caps also apply to fast desktops.
    const delay=now-last
    if(last&&delay>interval+55)pressure=Math.min(2.5,pressure+.22)
    else pressure=Math.max(1,pressure-.1)
    last=now
    const rate=late?(t-first>=360000?1000:500):100
    interval=Math.round(rate*Math.max(pressure,bytes>405000?3:bytes>225000?1.55:1,sceneCost>.9?2:1))
    next=now+interval-4
    const before=clock()
    try{
      const scene=sample()
      if(!scene)return
      if(!validScene(scene))return lost()
      if(current.frames.length>=maxFrames||estimate>116000)rotate()
      if(t<=current.frames.at(-1)?.[0])return
      const row=packFrame(t,scene,previous,checkpoint)
      if(!row[1])checkpoint=t
      current.frames.push(row);previous=scene
      estimate+=row.length*10+4
      tick(t)
    }catch{lost()}
    sceneCost=sceneCost*.9+.1*Math.max(0,clock()-before)
  }
  function soon(){
    if(queued||stopped)return
    queued=true
    schedule(()=>{queued=false;flush()})
  }
  async function pump(){
    if(working||stopped||!online()||clock()<retryAt)return
    const task=working={}
    try{
      while(queue.length&&!stopped){
        const item=queue[0],c=item.c
        if(!item.body){
          let text=JSON.stringify(c)
          while(text.length>rawLimit){if(!halve(c))return stop('limits');text=JSON.stringify(c)}
          let body=await pack(text)
          if(stopped||working!==task)return
          // Split at an existing checkpoint when practical; exceptional
          // high entropy/loss is marked, never silently reinterpreted.
          while(body.length>partLimit){
            if(!halve(c))return stop('limits')
            body=await pack(JSON.stringify(c))
            if(stopped||working!==task)return
          }
          item.body=body
        }
        if(part>=maxParts||bytes+item.body.length>506000)return stop('limits')
        item.offered=true
        const result=await send(item.body,part+1,!!item.raw)
        if(stopped)return
        if(result==='stop')return stop('unavailable')
        if(result!==true)throw Error()
        part++;bytes+=item.body.length;delivered=c.end
        queue.shift();backoff=retryAt=0
        if(part>=maxParts||bytes>=502000)return stop('limits')
      }
    }catch{
      if(!stopped&&working===task){
        backoff=Math.min(30000,backoff?backoff*2:1000)
        retryAt=clock()+backoff
      }
    }finally{if(working===task)working=null}
  }
  function flush(final=false,force=true){
    if(stopped)return
    if(count(current)&&(force||time()-current.start>=size()))rotate()
    if(final&&queue.length){
      // Supersede a compressor before its first fetch. An in-flight or
      // ambiguously acknowledged part keeps its exact bytes and sequence.
      // Prepare its tail synchronously so the ACK can send it immediately.
      const locked=queue[0].offered?1:0
      if(!locked)working=null
      if(queue.length>locked){
        const tail=terminal(queue.splice(locked))
        if(!tail)return stop('limits')
        queue.push(tail)
      }
      retryAt=0
    }
    return pump()
  }
  return {event,capture,flush,stop,stats}
}
