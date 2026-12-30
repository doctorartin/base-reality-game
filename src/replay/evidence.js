// Redacted, bounded evidence for owner queries. All time fields are absolute
// page milliseconds, not a user's local clock. Never guess motivation.
import {decodeEvent,expandFrames,featureNames} from './wire.js'
import {sceneSummary,flags} from './scene-wire.js'
import {failure} from '../creator/check-codes.js'

const meanings={
  move:'Walk',look:'Turn camera',dual:'Two thumbs',steer:'Steer',interact:'Use action',drive:'Enter vehicle',
  aim:'Aim',shoot:'Fire',damage:'Damage surface',map:'Open map',select:'Choose area',kit:'Get kit',upload:'Import file',
  preview:'Play draft',publish:'Publish',share:'Share',feedback:'Send feedback',help:'Help',trailer:'Trailer',
  search:'Search',reserve:'Reserve'
}
export const featureLabel=key=>meanings[key]||key
const fresh=()=>({v:1,features:{},signals:{},steps:[],loss:0,coverageMs:0,privateFrames:0,limitedFrames:0})
const observed=x=>Number.isFinite(x)
const count=(obj,key,amount=1)=>obj[key]=Math.min(10000000,(obj[key]||0)+amount)
const seen=(f,k)=>observed(f?.[k])
function record(s,t,name,detail){
  const log=s.steps
  const row=log.at(-1)
  if(row&&row[1]===name&&row[2]===detail&&t-row[0]<1200)return
  if(log.length>=36){log.splice(12,1);count(s,'omitted')}
  log.push([t,name,detail])
}
const advance={move:'move',look:'look',dual:'dual',drive:'drive',select:'select',kit:'kit',map:'map',help:'help',
  publish:'publish',feedback_sent:'feedback',reserve:'reserve',copied:'share'}
const controls={primary:'interact',secondary:'interact',help:'help',map:'map',block:'select',district:'select',
  centre:'select',search:'search',reserve:'reserve',change_city:'map'}
const flows={kit_start:'kit',upload_open:'upload',share:'share',feedback_open:'feedback',label:'select'}
const staged={kit:'kit',claim:'reserve',publish:'publish',map:'map',select:'select',
  preview:'preview',share:'share',upload:'upload'}
function mark(s,t,key,stage,why='none'){
  if(!featureNames.includes(key))return
  const f=s.features[key]??={}
  const first=!seen(f,stage)
  if(first)f[stage]=t
  if(stage==='attempt'){
    count(f,'tries')
    f.lastTry=t
    if(seen(f,'shown')&&t>=f.shown)f.afterShown??=t
  }else if(stage==='success'){
    // Only pair a completion with an attempt observed in this session.
    if(seen(f,'attempt')&&t>=f.attempt)f.completed??=t
    if(seen(f,'lastTry')&&t>=f.lastTry)delete f.lastTry
  }else if(stage==='cancel'){
    if(seen(f,'lastTry')&&t>=f.lastTry){f.cancelled??=t;delete f.lastTry}
  }else if(stage==='failure'){
    count(f,'fails');f.why??=why
    if(seen(f,'attempt')&&t>=f.attempt){
      f.failed??=t
      if(!f.error||why.includes('.'))f.error=why
    }
    if(seen(f,'lastTry')&&t>=f.lastTry)delete f.lastTry
  }
  if(stage!=='eligible'&&stage!=='shown'&&(first||stage==='failure'))record(s,t,key,stage==='failure'?why:stage)
}
function step(s,e){
  const {kind:k,t}=e,signals=s.signals
  const act=(key,stage,why)=>mark(s,t,key,stage,why)
  const log=(key,detail)=>record(s,t,key,detail)
  if(k==='feature'){
    if(e.stage==='success'&&e.feature==='dual')count(signals,'dualApplied')
    if(e.stage==='failure'&&e.reason==='changed')count(signals,'targetChanged')
    return act(e.feature,e.stage,e.reason)
  }
  if(k==='surface'){
    count(signals,e.broken?'breaks':'chips')
    log(e.broken?'broken':'chipped',e.surface)
    act('damage','success')
  }
  if(k==='screen'){
    if(s.screen!==e.screen){
      log('screen',e.screen)
      s.anchor=null;s.rightDrag=s.turning=0
    }
    s.screen=e.screen
    if(e.zoom)s.mapZoom=e.zoom
    return
  }
  if(k==='check'){
    log('check',e.step)
    if(e.flow==='renew'){count(signals,'renewEvents');return}
    const scope=e.flow==='publish'?'publish':e.step.startsWith('preview.')?'preview':'upload'
    if(failure(e.step))act(scope,'failure',e.step)
    else if(e.step==='chooser.cancel')act(scope,'cancel')
    else if(e.step==='chooser.selected')count(signals,'filesSelected')
    else if(e.step==='storage.saved'||e.step==='storage.batch')act('upload','success')
    else if(e.step==='preview.requested'){count(signals,'previewHandoffs');act('preview','eligible')}
    else if(e.step==='preview.opened')act('preview','attempt')
    else if(e.step==='preview.playable'||e.step==='preview.first_chunk')act('preview','success')
    else if(e.step==='signin.required')count(signals,'signInRequired')
    else if(e.step==='publish.complete')act('publish','success')
    return
  }
  if(Object.hasOwn(flows,k))act(flows[k],'attempt')
  if(Object.hasOwn(advance,k))act(advance[k],'success')
  if(k==='publish_start'&&!seen(s.features.publish,'lastTry'))act('publish','attempt')
  if(k==='search')act('search','success')
  if(k==='map_gesture'&&e.gesture==='pin')act('select','attempt')
  if(k==='map'||k==='select'||k==='resize'||k==='kit'||k==='preview'||k==='publish')
    log('site',e.scale?k+'.'+e.scale:k)
  if(k==='press'){
    if(e.side==='left'&&e.mode==='walk')act('move','attempt')
    if(e.side==='right')count(signals,'rightPresses')
    if(e.dual)act('dual','attempt')
    count(signals,e.dual?'dualPresses':'singlePresses')
  }
  if(k==='drag'&&e.side==='right'&&!s.rightDrag){
    s.rightDrag=1;act(e.mode==='drive'?'steer':'look','attempt')
  }
  if((k==='release'||k==='cancel')&&e.side==='right')s.rightDrag=0
  if(k==='sticks'&&e.mode==='drive'){
    if(Math.abs(e.turn)>=10&&!s.turning){
      if(!s.rightDrag)act('steer','attempt')
      s.turning=1
    }else if(Math.abs(e.turn)<6)s.turning=0
  }
  if(k==='key'&&e.down){
    if(e.key==='map')act('map','attempt')
    if(['left','right','forward','back'].includes(e.key)){
      if(s.mode!=='drive')act('move','attempt')
      else if(e.key==='left'||e.key==='right')act('steer','attempt')
    }
  }
  if(k==='button'&&Object.hasOwn(controls,e.ui))act(controls[e.ui],'attempt')
  if(k==='attempt'){
    const key=e.verb==='shoot'?'shoot':e.verb==='aim'?'aim':e.verb==='board'||e.verb==='drive'||e.verb==='try_door'?'drive':
      e.verb==='break'?'damage':'interact'
    if(key!=='interact'||!seen(s.features.interact,'lastTry')||t-s.features.interact.lastTry>400)act(key,'attempt')
    if(e.what==='none')count(signals,'noTarget')
    log('try',e.verb)
  }
  if(k==='action'){
    act('interact','success')
    if(e.verb==='shoot')act('shoot','success')
  }
  if(k==='aim'&&e.on)act('aim','success')
  if(k==='fire'&&e.held)act('shoot','success')
  // The watchdog reports stalled frames and GPU interruptions even with
  // no interaction in progress. They are not evidence an action failed.
  if(k==='error'&&e.stage==='game')count(signals,'gameIssues')
  if(k==='error'&&staged[e.stage]){
    // Broad legacy upload errors are superseded by exact checker outcomes.
    const key=staged[e.stage]
    if(!(key==='upload'&&s.features.upload?.why))act(key,'failure',e.reason)
  }
  if(k==='feedback_error')act('feedback','failure','failed')
  if(k==='cancelled')act('share','cancel')
  if(k==='unavailable')act('share','failure',k)
  if(k==='returned'||k==='manual')log('share',k) // sheet return is not delivery
  if(k==='pulse'){
    // The V59 pulse is emitted roughly every ten seconds of active play.
    // This is a lower bound on page activity, not an end-of-session total.
    signals.activeAtPulseMs=Math.max(signals.activeAtPulseMs||0,e.active)
    count(signals,'fpsSamples');count(signals,'fpsSum',e.fps);count(signals,'slow',e.slow)
  }
  if(k==='map_gesture')count(signals,e.gesture)
  if(k==='tap')count(signals,e.repeat===2?'doubleTaps':'taps')
  if(k==='hit'||k==='ko'||k==='down'||k==='slide'||k==='drift'||k==='crash'||k==='blocked'||k==='pickup'){
    count(signals,k)
    log(k,k==='crash'?e.impact:k==='ko'?e.cause:k==='hit'?e.what:'observed')
  }
  if(k==='hidden'||k==='leave'||k==='resume'){
    s.lifecycle=k
    s.rightDrag=s.turning=0
    s.anchor=null
    if(k==='leave')for(const key of Object.keys(s.features))if(seen(s.features[key],'lastTry'))act(key,'exit')
    log('page',k)
  }
}
function frame(s,{t,scene}){
  const info=sceneSummary(scene)
  if(info.x===null){
    count(s,'privateFrames');s.anchor=null;return
  }
  if(scene[3]&(flags.fleetLimit|flags.peopleLimit|flags.damageLimit))count(s,'limitedFrames')
  for(const key of info.available)mark(s,t,key,'eligible')
  if(info.mode==='drive')mark(s,t,'steer','eligible')
  const p=s.anchor
  if(p&&p[1]===info.city&&t-p[0]>1100){
    count(s,'gaps');count(s,'gapMs',t-p[0]-1100)
  }
  if(p&&p[1]===info.city&&p[2]===info.mode&&t-p[0]<=1100){
    const dt=t-p[0]
    count(s,'coverageMs',dt)
    if(info.mode==='drive')count(s.signals,'driveMs',dt)
    if(Math.abs(info.speed)>=1)count(s.signals,'rollingMs',dt)
    const angle=Math.abs(Math.atan2(Math.sin(info.view-p[3]),Math.cos(info.view-p[3])))
    if(angle>=.005&&s.rightDrag&&info.mode!=='drive'){
      mark(s,t,'look','success');count(s.signals,'manualLookMs',dt)
    }
    if(s.turning&&info.mode==='drive'&&Math.abs(Math.sin(info.yaw-p[4]))>.005&&Math.abs(info.speed)>2)
      mark(s,t,'steer','success')
  }
  s.mode=info.mode
  // Bounded continuity hints, no track, world position or object identifiers.
  s.anchor=[t,info.city,info.mode,info.view,info.yaw]
}
export function summarize(previous,chunk){
  const s=previous||fresh()
  s.from??=chunk.start
  s.through=chunk.end
  count(s,'loss',chunk.lost)
  let i=0
  for(const f of expandFrames(chunk)){
    while(i<chunk.events.length&&chunk.events[i][1]<=f.t)step(s,decodeEvent(chunk.events[i++]))
    frame(s,f)
  }
  while(i<chunk.events.length)step(s,decodeEvent(chunk.events[i++]))
  // Hard limit on the database read surface even on adversarial valid input.
  if(JSON.stringify(s).length>7800){
    while(s.steps.length&&JSON.stringify(s).length>7680){s.steps.splice(Math.floor(s.steps.length/2),1);count(s,'omitted')}
  }
  return s
}

function median(values){
  values.sort((a,b)=>a-b)
  return values.length?values[Math.floor(values.length/2)]:null
}
// The owner's table reader may truncate long cell values. Keep the
// yes/no outcomes and a short, ordered excerpt on the SAME row, available
// even when the complete summary is clipped. One hex triplet per feature.
const flagsInOrder=['eligible','shown','attempt','afterShown','success','completed','failure','failed','cancelled','exit']
// A last upload can be lost when a browser is backgrounded or terminated.
// No recorded exit can also mean a visit is still in progress.
export const ending=s=>s.lifecycle==='leave'?'exit':s.lifecycle==='hidden'?'hidden':
  s.projected&&!s.lifecycle?'unknown':'open'
export function projection(summary){
  const stages=featureNames.map(key=>{
    const f=summary.features[key]||{}
    let bits=f.tries>1?1024:0
    if(key==='preview'&&summary.signals.previewHandoffs)bits|=2048
    for(let i=0;i<flagsInOrder.length;i++)if(seen(f,flagsInOrder[i]))bits|=1<<i
    return bits.toString(16).padStart(3,'0')
  }).join('')
  const rows=summary.steps.slice()
  const brief=()=>JSON.stringify({ending:ending(summary),gap:!!(summary.loss||summary.gaps),
    omitted:(summary.omitted||0)+summary.steps.length-rows.length,steps:rows})
  while(brief().length>456&&rows.length>1)rows.splice(Math.min(3,Math.floor(rows.length/2)),1)
  return {stages,outline:brief()}
}
export function projectedSummary(stages){
  if(typeof stages!=='string'||stages.length!==featureNames.length*3||!/^[0-9a-f]+$/.test(stages))return
  const s=fresh()
  s.projected=true
  for(const [i,key] of featureNames.entries()){
    const bits=parseInt(stages.slice(i*3,i*3+3),16)
    if(bits&2048){
      if(key!=='preview')return
      s.signals.previewHandoffs=1
    }
    if(!bits)continue
    const f=s.features[key]={}
    // Sentinels indicate presence only. Never return them as real times.
    for(let j=0;j<flagsInOrder.length;j++)if(bits&(1<<j))f[flagsInOrder[j]]=0
    if(bits&1024)f.tries=2
  }
  return s
}
// Attribute only a directly linked game handoff. The user may have picked a
// different file later, so these are visit outcomes, never package counts.
// An unrelated refresh, similar timestamp or campaign cannot supply a link.
export function builderPath(origins,all=origins){
  const result={requested:0,linked:0,opened:0,playable:0,failed:0,unknown:0,publishTried:0,published:0}
  const next=new Map()
  for(const row of all)if(row.prior)next.set(row.prior,row)
  const linked=(row,via)=>{
    const successor=next.get(row.id)
    if(successor&&successor.via===via&&successor.release===row.release&&
       successor.started>=row.started&&successor.started-row.started<=1800000)return successor
  }
  for(const row of origins){
    if(!row.summary?.signals?.previewHandoffs)continue
    result.requested++
    const draft=linked(row,'preview')
    const preview=draft?.summary?.features?.preview
    if(draft)result.linked++
    if(seen(preview,'attempt'))result.opened++
    if(!seen(preview,'success')){
      if(seen(preview,'failure'))result.failed++
      else result.unknown++
      continue
    }
    result.playable++
    const publish=[draft,linked(draft,'signin')].map(x=>x?.summary?.features?.publish)
    if(publish.some(p=>seen(p,'attempt')))result.publishTried++
    if(publish.some(p=>seen(p,'completed')))result.published++
  }
  return result
}
// Rates are paired within a session and in time order. Unobserved steps are
// unknown. A kit trigger is not a file delivery; a share return is not a send.
export function aggregate(sessions){
  const observedSessions=sessions.map(r=>r.summary).filter(s=>s?.v===1)
  const capture={exit:0,hidden:0,open:0,unknown:0,gaps:0,partial:0}
  for(const {summary:s,lost} of sessions){
    if(s?.v!==1)continue
    const state=ending(s),gap=!!(lost||s.loss||s.gaps)
    capture[state]++
    if(gap)capture.gaps++
    if(gap||state!=='exit')capture.partial++
  }
  const rows=featureNames.map(key=>{
    const row={key,label:featureLabel(key),eligible:0,shown:0,attempted:0,success:0,failed:0,
      repeat:0,exit:0,attemptedAfterShown:0,succeededAfterAttempt:0,failedAfterAttempt:0,
      cancelledAfterAttempt:0,noOutcome:0,reasons:{},unresolvedReasons:{}}
    const times=[],waits=[]
    for(const s of observedSessions){
      const f=s.features[key]
      if(!f)continue
      if(seen(f,'eligible'))row.eligible++
      if(seen(f,'shown'))row.shown++
      if(seen(f,'success'))row.success++
      if(seen(f,'exit'))row.exit++
      if(seen(f,'failure')){
        row.failed++
        if(f.why)count(row.reasons,f.why)
      }
      if(f.tries>1)row.repeat++
      if(!seen(f,'attempt'))continue
      row.attempted++
      if(!s.projected)times.push(f.attempt)
      if(seen(f,'shown')&&(!s.projected&&f.attempt>=f.shown||seen(f,'afterShown')))row.attemptedAfterShown++
      if(seen(f,'completed')){
        row.succeededAfterAttempt++
        if(!s.projected)waits.push(f.completed-f.attempt)
      }else if(seen(f,'failed')){
        row.failedAfterAttempt++
        count(row.unresolvedReasons,f.error||f.why||'unavailable')
      }else if(seen(f,'cancelled'))row.cancelledAfterAttempt++
      else row.noOutcome++
    }
    row.firstMs=median(times);row.waitMs=median(waits)
    row.firstSamples=times.length;row.waitSamples=waits.length
    return row
  })
  const bottlenecks=rows.filter(r=>r.failedAfterAttempt).sort((a,b)=>b.failedAfterAttempt-a.failedAfterAttempt||
    b.failedAfterAttempt/b.attempted-a.failedAfterAttempt/a.attempted)
  const discovery=rows.filter(r=>r.shown>r.attemptedAfterShown).map(r=>({
    key:r.key,label:r.label,shown:r.shown,withoutObservedAttempt:r.shown-r.attemptedAfterShown
  })).sort((a,b)=>b.withoutObservedAttempt-a.withoutObservedAttempt)
  const totals={}
  for(const s of observedSessions)for(const [k,n] of Object.entries(s.signals))count(totals,k,n)
  return {v:1,visits:observedSessions.length,capture,rows,bottlenecks,discovery,totals}
}
