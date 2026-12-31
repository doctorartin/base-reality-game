import {builderReview,connectReplay} from './replay/sharing.js'
import {keepaliveFetch} from './keepalive.js'
import {schema,limits,scales,campaign,encode,progress,mark,milestones} from './play-events.js'

export {campaign} from './play-events.js'
const defer=fn=>typeof requestIdleCallback==='function'?requestIdleCallback(fn,{timeout:850}):setTimeout(fn,30)
const queueLimit=limits.rows*6
const sample=k=>k==='drag'||k==='state'||k==='pulse'||k==='sticks'||k==='focus'
// One ephemeral run per document. No network, serialization or layout work
// inside the game loop. Summaries are cumulative so missed flushes recover.
export function journeyLog({run,previous,platform,city,query,send,clock=()=>performance.now(),schedule=defer,consent=false,loadTime=0}){
  const meta={schema,run,previous,platform,city,...campaign(query)}
  const p=progress(),queue=[]
  const start=clock()-loadTime,time=()=>Math.min(86400000,Math.max(0,Math.round(clock()-start)))
  let detail=consent,dirty=false,queued=false,sequence=0,index=0,cleared=0,missed=0
  let flight=null,retry=null,againAt=0,delay=0,status='active'
  function soon(){
    if(queued||clock()<againAt||index>=limits.parts)return
    queued=true
    schedule(()=>{queued=false;flush()})
  }
  function track(kind,fields){
    track.replay?.event(kind,fields)
    if(index>=limits.parts)return
    if(!detail&&!milestones(kind))return
    const t=time()
    if(milestones(kind)){
      mark(p,kind,t)
      if(kind==='kit'&&scales(fields?.scale))p.kits[fields.scale]??=t
      if(kind==='share'&&fields?.source==='knockout')mark(p,'ko_share',t)
      dirty=true
    }
    if(!detail||sequence>=1e6)return
    const row=encode(sequence+1,t,kind,fields)
    if(!row)return
    if(queue.length>=queueLimit){
      // Drop samples before discrete actions on a prolonged outage.
      const i=sample(kind)?-1:queue.findIndex(e=>sample(e[2]))
      p.missing++;missed++
      if(i<0)return
      queue.splice(i,1)
    }
    sequence++
    dirty=true
    queue.push(row)
    if(queue.length>=limits.rows&&!flight)soon()
  }
  function packet(final){
    if(index>=limits.parts||(!dirty&&!queue.length))return
    // At page exit keep the latest actions and the full totals even if the
    // network was unavailable. Never flood the browser's keepalive budget.
    if(final&&queue.length>limits.rows){
      const lost=queue.length-limits.rows
      queue.splice(0,lost)
      p.missing+=lost
    }
    track.beforePacket?.()
    dirty=false
    const events=queue.splice(0,limits.rows)
    if(missed&&detail&&sequence<1e6){
      queue.push(encode(++sequence,time(),'gap',{count:missed}))
      missed=0
    }
    return JSON.stringify({...meta,part:++index,cleared,detail,elapsed:time(),status,progress:p,events})
  }
  function flush(final=false){
    if(!final&&(flight||clock()<againAt))return
    // Already submitted requests also use keepalive. Only an unsent retry
    // plus the current snapshot can be outstanding when the tab disappears.
    let payload=retry
    retry=null
    if(!payload)payload=packet(final)
    if(!payload)return
    const attempt={}
    if(!final)flight=attempt
    let response
    try{response=Promise.resolve(send(payload))}catch(e){response=Promise.reject(e)}
    if(final){
      response.catch(()=>{})
      if(dirty||queue.length)flush(true)
      return
    }
    return response.then(()=>{
      if(flight!==attempt)return
      flight=null
      delay=againAt=0
      if(queue.length>=limits.rows)soon()
    },()=>{
      if(flight!==attempt)return
      flight=null
      retry=payload
      delay=Math.min(30000,delay?delay*2:1000)
      againAt=clock()+delay
    })
  }
  function setConsent(allow){
    if(allow===detail)return
    detail=allow
    if(!allow){
      cleared=index
      flight=retry=null
      againAt=delay=missed=sequence=0
      queue.length=0
      p.places.length=0
      dirty=true
      flush()
    }else{
      track('opt_in')
      soon()
    }
  }
  function lifecycle(kind){
    status=kind==='resume'?'active':kind
    dirty=true
    track(kind)
    if(kind!=='resume')flush(true)
  }
  track('arrival',{city})
  if(consent)track('opt_in')
  return Object.assign(track,{enabled:()=>detail||!!track.replay?.enabled(),flush,setConsent,lifecycle,progress:p,
    changed(){dirty=true},pending:()=>queue.length})
}

// A local control check is explicit, bounded and scoped to this page.
// The collector has no transport, browser ID, storage or report endpoint.
function testingOnly(testing){
  const el=id=>document.getElementById(id)
  el('journeyChoice').hidden=true
  el('testStatus').hidden=false
  const label=el('testLabel'),undo=el('testUndo')
  label.textContent=testing.owner?'Owner test · Your visits are excluded.':testing.remembered?
    'Test mode · Visits from this browser are excluded.':'Test mode · This visit is excluded. Storage is unavailable.'
  undo.hidden=testing.owner||!testing.remembered
  undo.onclick=()=>{
    label.textContent=testing.forget()?'Visits will count again from the next page load.':'Couldn’t change this browser’s setting.'
    undo.hidden=!testing.remembered
  }
  const check=el('localCheck'),report=el('localResult')
  let running=false,start=0,n=0
  const recent=[]
  function local(kind,fields){
    if(!running)return
    const row=encode(n+1,Math.round(performance.now()-start),kind,fields)
    if(!row)return
    if(recent.length===12)recent.shift()
    recent.push(row);n++
  }
  function review(){
    report.textContent=running?n+' events in this tab · '+recent.map(r=>r[2].replaceAll('_',' ')).join(' → '):''
  }
  check.onclick=()=>{
    running=!running
    n=recent.length=0;start=performance.now()
    check.textContent=running?'Stop and clear check':'Check events locally'
    review()
  }
  const ready=()=>{
    if(testing.explicit){
      const notice=el('testNotice')
      notice.hidden=false
      setTimeout(()=>{notice.hidden=true},5500)
    }
  }
  return Object.assign(local,{enabled:()=>running,changed(){},progress:progress(),review,ready})
}
export function startJourney({active,query,run,platform,city,previous,headers,testing}){
  if(testing?.active){
    const check=testingOnly(testing)
    const review=builderReview(query,testing)
    if(review){
      // This separate, owner-authenticated exercise has no journeyLog.
      // No normal counters, trace packets, build aliases or ad tags.
      const track=(kind,fields)=>track.replay?.event(kind,fields)
      Object.assign(track,{ownerReview:true,progress:progress(),changed(){},flush(){},
        enabled:()=>!!track.replay?.enabled(),lifecycle:track})
      const replay=connectReplay({track,run,query,testing,review,
        headers:{...headers,'X-BR-Test':'1','X-BR-Owner-Replay':platform}})
      bindJourney(track,replay)
      return track
    }
    // A login that returns to the plain owner page is still excluded.
    // The owner can reopen the explicit invitation without a second upload.
    const host=document.getElementById('testStatus')
    if(testing.owner&&host?.append&&document.createElement){
      const a=document.createElement('a')
      a.href='/?qa=builder-replay'
      a.textContent='Start a private builder test'
      host.append(a)
    }
    // The test preference never opts the owner into capture. If this browser
    // has old receipts, withdrawal is still available here.
    try{if(localStorage.getItem('br.replay.erase.1'))connectReplay({run,query,headers,testing,testingOnly:true})}catch{}
    return check
  }
  if(!active){
    const option=document.getElementById('journeyChoice')
    if(option)option.hidden=true
    return Object.assign(()=>{},{enabled:()=>false})
  }
  const track=journeyLog({query,run,platform,city,previous,loadTime:Math.round(performance.now()),
    send:body=>testing?.active?Promise.resolve():keepaliveFetch('/api/journey',{method:'POST',body,headers:{...headers,'Content-Type':'application/json'},
      referrerPolicy:'origin',redirect:'error',credentials:'same-origin',signal:AbortSignal.timeout(9000)})
      .then(res=>{if(!res.ok)throw Error('Report unavailable')})})
  const el=id=>document.getElementById(id)
  const replay=connectReplay({track,run,headers,query,testing})
  if(testing)testing.onBlock=()=>{
    headers['X-BR-Test']='1'
    replay.block()
    el('journeyChoice').hidden=true
    el('testStatus').hidden=false
    el('testLabel').textContent='Test mode · Your visits are excluded. Reload to check events locally.'
    el('testUndo').hidden=el('localCheck').hidden=true
  }
  bindJourney(track,replay)
  return track
}
function bindJourney(track,replay){
  const view=()=>{if(track.enabled())track('view',{ratio:Math.round(1000*innerWidth/innerHeight)})}
  if(globalThis.performance?.getEntriesByType?.('navigation')[0]?.type==='reload')track('refresh')
  addEventListener('resize',view)
  let paused='',loaded=false
  const suspend=kind=>{
    // Browsers can deliver pagehide and visibilitychange in either order.
    if(paused===kind||paused==='leave')return
    paused=kind
    track.lifecycle(kind)
  }
  const resume=()=>{if(paused==='hidden'&&!document.hidden){paused='';track.lifecycle('resume');view()}}
  document.addEventListener('visibilitychange',()=>document.hidden?suspend('hidden'):resume())
  addEventListener('pagehide',e=>suspend(e.persisted?'hidden':'leave'))
  addEventListener('pageshow',resume)
  setInterval(()=>{if(!paused)defer(()=>track.flush())},7000).unref?.()
  // A page that fails to finish loading must remain in the denominator.
  defer(()=>track.flush())
  track.ready=()=>{
    if(loaded)return
    loaded=true
    track('ready')
    defer(()=>track.flush())
    replay.ready()
  }
}
