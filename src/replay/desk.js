// Loaded only after /admin's existing owner gate. No public reporting route.
import {aggregate,featureLabel,builderPath,ending} from './evidence.js'
import {mountPlayer} from './player.js'
import {outcomes} from '../creator/check-codes.js'

const el=k=>document.getElementById('rd'+k)
function add(host,tag,text){
  const e=document.createElement(tag)
  if(text!=null)e.textContent=text
  host.append(e);return e
}
function table(host,labels,rows){
  host.replaceChildren()
  const t=add(host,'table'),h=add(add(t,'thead'),'tr'),body=add(t,'tbody')
  for(const title of labels)add(h,'th',title).scope='col'
  for(const cols of rows){
    const r=add(body,'tr')
    cols.forEach((x,i)=>add(r,i?'td':'th',x))
  }
}
const format=t=>Number.isFinite(t)?(t/1000).toFixed(1)+' s':'—'
const kb=x=>Math.round(x/1000)+' kB'
const mb=x=>Number.isFinite(x)?(x/1e6).toFixed(1)+' MB':'unknown'
const tests=new URLSearchParams(location.search).get('builder_test')==='1'
if(tests){
  el('Title').textContent='My builder tests'
  el('Audience').textContent='Back to player replays'
  el('Audience').href='/admin#replays'
}
const campaign=r=>tests?'Owner test':[r.source,r.campaign,r.creative].filter(Boolean).join(' / ')
const date=t=>new Date(t).toISOString().slice(5,19).replace('T',' ')
const ratio=(n,d)=>d?n+' / '+d:'—'
const value=n=>n||'—'
const why=name=>outcomes[name]?.[0]||name
const firstIssue=s=>Object.entries(s?.features||{}).filter(([,x])=>x.why).sort((a,b)=>a[1].failure-b[1].failure)[0]?.[1]?.why
const option=(node,label,value='')=>{const o=add(node,'option',label);o.value=value}
const clean=x=>Number.isFinite(x)?x:0
function performanceFor(list){
  const sum=key=>list.reduce((n,row)=>n+clean(row[key]),0)
  const devices=list.length,tests=sum('fpsSamples')
  const evidence=aggregate(list).totals
  return {devices,activeMs:devices?Math.round(sum('active')/devices):null,
    fps:tests?Math.round(sum('fpsSum')/tests):null,slow:sum('slow'),
    rightPresses:evidence.rightPresses||0,manualLookMs:evidence.manualLookMs||0,
    movedTwo:list.filter(s=>s.summary?.features?.dual?.success!=null).length,
    crashes:evidence.crash||0,sliding:evidence.slide||0,
    hit:evidence.hit||0,damage:(evidence.chips||0)+(evidence.breaks||0)}
}
async function read(params,signal){
  const r=await fetch('/api/replay?'+new URLSearchParams(params),{
    headers:{'X-Junction':'16'},credentials:'same-origin',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',signal})
  if(!r.ok)throw Error('Unavailable')
  return r.json()
}
let ticket=0,active=0,model,viewer,checking,expiry,controller,playRequest
function close(){
  active++
  playRequest?.abort()
  viewer?.destroy()
  el('Player').replaceChildren()
  el('TitleLine').textContent=''
  el('Links').hidden=true
  for(const key of ['Back','Next'])el(key).onclick=null
  el('Playback').hidden=el('Close').hidden=true
  viewer=null
}
const unavailable='Replay access changed or expired. Refresh to check current visits.'
function discard(message=unavailable,clearFilters=true){
  ticket++
  clearInterval(checking)
  clearTimeout(expiry)
  close()
  controller?.abort()
  model=null
  for(const k of ['Summary','Findings','Features','Signals','Visit'])el(k).replaceChildren()
  if(clearFilters){
    bindChoices(el('Campaign'),'All traffic',[])
    bindChoices(el('Release'),'All releases',[])
  }
  el('Coverage').textContent=el('Storage').textContent=''
  el('Status').textContent=message
  el('Save').disabled=el('Open').disabled=el('Visit').disabled=true
  el('Save').onclick=null
}
async function currentReport(snapshot){
  if(!snapshot||snapshot!==model||!snapshot.sessions.length)return false
  const timeout=setTimeout(()=>{if(snapshot===model)discard()},9000)
  try{
    // A request past the last possible part reads no replay payload.
    const id=snapshot.sessions[0].id
    const page=await read({mode:'chunks',id,after:48},controller.signal)
    if(snapshot!==model)return false
    if(page.id!==id||page.access!==snapshot.access||performance.now()>=snapshot.until)throw Error()
    return true
  }catch{
    if(snapshot===model)discard()
    return false
  }finally{clearTimeout(timeout)}
}
function bindChoices(element,all,values){
  const old=element.value
  element.replaceChildren()
  option(element,all)
  for(const value of [...new Set(values)].sort())option(element,value,value)
  if(values.includes(old))element.value=old
}
async function open(sample,linkedPage){
  close()
  const here=active
  const session=linkedPage||model?.sessions.find(s=>s.id===el('Visit').value)
  const title=el('TitleLine')
  el('Playback').hidden=el('Close').hidden=false
  title.textContent='Preparing the replay…'
  const signal=(playRequest=new AbortController()).signal
  try{
    if(sample){
      const r=await fetch('/admin-replay-example.json',{signal,credentials:'same-origin',cache:'no-store',redirect:'error'})
      if(!r.ok)throw Error()
      const data=await r.json()
      if(here!==active)return
      title.textContent='Test replay · Recorded in an isolated browser. Excluded from all counts.'
      viewer=mountPlayer(el('Player'),{session:data.session,chunks:data.chunks,currentRelease:data.release})
      return
    }
    if(!session?.part)throw Error()
    const chunks=[]
    let after=0
    const query={mode:'chunks',id:session.id}
    do{
      const page=await read({...query,after},signal)
      if(here!==active)return
      if(page.id!==session.id||page.release!==session.release||page.access!==model?.access||
        page.after!==null&&page.after<=after)throw Error()
      chunks.push(...page.chunks)
      after=page.after
    }while(after&&chunks.length<48)
    const before=model.sessions.find(s=>s.id===session.prior&&s.part)
    const afterPage=model.sessions.find(s=>s.prior===session.id&&s.part)
    for(const [key,row] of [['Back',before],['Next',afterPage]]){
      el(key).hidden=!row
      if(row)el(key).onclick=()=>open(false,row)
    }
    el('Links').hidden=!before&&!afterPage
    title.textContent=[linkedPage?'Linked build step':'',date(session.started)+' UTC',session.platform,campaign(session),session.release].filter(Boolean).join(' · ')
    viewer=mountPlayer(el('Player'),{session,currentRelease:model.release,chunks})
  }catch{
    if(here!==active)return
    if(!sample)return discard()
    title.textContent='This replay is unavailable. It may have expired or been deleted. Refresh and try again.'
  }
}
function card(label,metric,note){
  const d=add(el('Summary'),'div')
  add(d,'span',label);add(d,'strong',metric);add(d,'small',note)
}
function show(){
  close()
  const {sessions,coverage,storage,partial}=model
  const platform=el('Device').value,channel=el('Campaign').value,release=el('Release').value
  const grants=sessions.filter(s=>(!channel||campaign(s)===channel)&&(!platform||s.platform===platform)&&(!release||s.release===release))
  const list=grants.filter(s=>s.part>0&&s.summary?.v===1)
  const withCamera=list.filter(s=>s.frames>s.summary.privateFrames).length
  const report=aggregate(list)
  report.builder=builderPath(list,sessions.filter(s=>s.part))
  const byDevice={}
  for(const p of ['mobile','desktop','unknown']){
    const group=list.filter(s=>s.platform===p)
    if(group.length)byDevice[p]=performanceFor(group)
  }
  const denominator=tests||channel||release||partial?null:platform==='unknown'?coverage.runs-coverage.mobile-coverage.desktop:
    platform?coverage[platform]:coverage.runs
  const lost=list.filter(s=>s.lost||s.summary.gaps).length
  const storageText=mb(storage.used)+' of '+mb(storage.cap)+' reserved for replays. Database allocation '+mb(storage.dbBytes)+
    '. Collection pauses at '+mb(storage.dbCeiling)+'. Daily replay write budget '+storage.spent+' of '+storage.daily+' units.'
  el('Summary').replaceChildren()
  card('Replays received',list.length,grants.length+(grants.length===1?' opt-in':' opt-ins'))
  card('Game views',withCamera,(list.length-withCamera)+' events or hidden views only')
  card('Visits with any replay',denominator?Math.round(100*list.length/denominator)+'%':'—',
    denominator?ratio(list.length,denominator)+' visits':'No matching denominator')
  const {capture}=report
  card('Partial visits',capture.partial,lost+' with gaps · '+(list.length-capture.exit)+' without a recorded exit')
  el('Status').textContent=(partial?'Latest '+sessions.length+' only. Narrow the dates for full coverage. ':'')+
    (list.length?'UTC · '+capture.hidden+' last seen in background. An open visit may still be playing. Missing results are unknown.':'No replays for this selection. Missing evidence does not show why someone stopped.')
  el('Coverage').textContent=tests?'Only your explicitly shared tests. Excluded from player journeys, campaign counts and build reports. Private scenes stay hidden.':
    'Across all devices and releases in the last 7 days within these dates, '+sessions.length+
    ' retained permissions and '+coverage.runs+' journey starts. A recorded visit may be partial. A player may start several visits. A permission without any delivered frames or events is excluded from outcome counts.'
  el('Storage').textContent=storageText
  const picker=el('Visit')
  picker.replaceChildren()
  if(!list.length)option(picker,'No recorded visits')
  for(const s of list){
    const issue=firstIssue(s.summary)
    const state=ending(s.summary)
    const tail=state==='hidden'?'Background':state!=='exit'?'No exit recorded':s.lost||s.summary.gaps?'Gaps':''
    option(picker,[date(s.started),s.platform,campaign(s),format(s.end-s.start),issue?why(issue):s.summary.signals.crash?'Crash':s.summary.screen||'Game',tail,kb(s.bytes)].filter(Boolean).join(' · '),s.id)
  }
  picker.disabled=el('Open').disabled=el('Save').disabled=!list.length
  const findings=el('Findings')
  findings.replaceChildren()
  if(list.length){
    const b=report.builder
    if(b.requested){
      add(findings,'h3','From upload to private play')
      add(findings,'p',b.requested+(b.requested===1?' preview request':' preview requests')+' · '+b.opened+' opened · '+b.playable+' playable · '+b.failed+' failed · '+b.unknown+' unknown')
      add(findings,'p',b.publishTried+' went on to try publishing · '+b.published+' completed. Counts follow linked game pages in the same tab, starting with the selected traffic. Missing links stay unknown.')
    }
    const failures=report.bottlenecks
    add(findings,'h3',failures.length?'Most frequent unresolved errors':'No unresolved errors recorded')
    if(failures.length){
      const ol=add(findings,'ol')
      for(const row of failures.slice(0,4)){
        const top=Object.entries(row.unresolvedReasons).sort((a,b)=>b[1]-a[1])[0]?.[0]
        const li=add(ol,'li')
        add(li,'strong',row.label)
        add(li,'span',ratio(row.failedAfterAttempt,row.attempted)+' visits with an attempt')
        if(top)add(li,'small',why(top))
      }
    }
    const missing=report.rows.filter(row=>row.noOutcome).sort((a,b)=>b.noOutcome-a.noOutcome)[0]
    if(missing)add(findings,'p',missing.label+' · '+ratio(missing.noOutcome,missing.attempted)+' visits with an attempt but no recorded result.')
    const discovery=report.discovery[0]
    if(discovery)add(findings,'p',discovery.label+' · Control shown in '+discovery.shown+
      (discovery.shown===1?' visit':' visits')+', with no later attempt recorded in '+discovery.withoutObservedAttempt+'. Visibility cannot establish attention.')
  }
  el('Evidence').hidden=!list.length
  table(el('Features'),['Feature','Eligible','Shown','Tried after shown','Tried','Succeeded','Failed¹','Canceled','Unknown','Repeated','Exit','First try','To success'],
    report.rows.map(r=>[r.label,value(r.eligible),value(r.shown),ratio(r.attemptedAfterShown,r.shown),value(r.attempted),
      ratio(r.succeededAfterAttempt,r.attempted),ratio(r.failedAfterAttempt,r.attempted),value(r.cancelledAfterAttempt),value(r.noOutcome),value(r.repeat),value(r.exit),format(r.firstMs),format(r.waitMs)]))
  table(el('Signals'),['Device','Visits','Avg. active','FPS','Slow frames','Right presses','Manual look','Two thumbs','Crashes','Slides','Hits','Damage'],
    Object.entries(byDevice).map(([p,d])=>[p,d.devices,format(d.activeMs),d.fps??'—',d.slow,d.rightPresses,format(d.manualLookMs),
      d.movedTwo,d.crashes,d.sliding,d.hit,d.damage]))
  const snapshot=model
  el('Save').onclick=async()=>{
    if(!await currentReport(snapshot))return
    const summary={schema:'br-evidence-1',from:coverage.from,to:coverage.to,platform,channel,release,partial,...(tests?{audience:'owner_qa'}:{}),
      granted:grants.length,emptyGrants:grants.filter(s=>!s.part).length,
      allVisitDenominator:denominator,withCamera,reportedLoss:lost,byDevice,...report}
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify(summary,null,2)],{type:'application/json'}))
    a.download='base-reality-evidence.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
  }
}
async function load(from,to){
  discard('Checking available visits…',false)
  const n=ticket
  const signal=(controller=new AbortController()).signal
  const sessions=[]
  try{
    let before=null,coverage,storage,release,access,until=Infinity
    do{
      const sent=performance.now()
      const page=await read({mode:'sessions',from,to,...(tests?{audience:'builder_test'}:{}),...(before?{before}:{})},signal)
      if(n!==ticket)return
      if(!before)({coverage,storage,release}=page)
      if(page.sessions.length){
        if(!page.access||access&&access!==page.access)throw Error()
        access=page.access
        for(const row of page.sessions)until=Math.min(until,sent+row.expires-page.now)
      }
      sessions.push(...page.sessions)
      before=page.before
    }while(before&&sessions.length<1000)
    if(sessions.length&&(!Number.isFinite(until)||until<=performance.now()))throw Error()
    model={sessions,coverage,storage,release,partial:!!before,access,until}
    if(sessions.length){
      expiry=setTimeout(()=>{if(ticket===n)discard()},until-performance.now())
      checking=setInterval(()=>{if(!document.hidden&&ticket===n)currentReport(model)},30000)
    }
    bindChoices(el('Campaign'),tests?'Only my tests':'All traffic',sessions.map(campaign))
    bindChoices(el('Release'),'All releases',sessions.map(s=>s.release))
    show()
  }catch{
    if(n===ticket)discard('Replays are unavailable. Other owner reports can still load.')
  }
}
for(const k of ['Device','Campaign','Release'])el(k).onchange=()=>model&&show()
el('Open').onclick=()=>open(false)
el('Close').onclick=close
el('Visit').onchange=close
if(document.querySelector('meta[name="br-owner-sample"]')){
  el('Sample').hidden=false
  el('Sample').onclick=()=>open(true)
}
globalThis.replayDesk={load}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&model)currentReport(model)})
window.addEventListener('pagehide',()=>discard())
