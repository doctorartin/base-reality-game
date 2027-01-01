// Standalone owner page. No telemetry on this page and no external SDKs.
;(()=>{
const count=(rows,step)=>rows.filter(r=>r.progress.counts[step]).length
const sum=(rows,key)=>rows.reduce((n,r)=>n+(r.progress[key]||0),0)
const hits=(rows,key)=>rows.reduce((n,r)=>n+(r.progress.counts[key]||0),0)
const rate=(a,b)=>b?Math.round(a/b*1000)/10+'%':'—'
const median=a=>{
  const n=a.length
  if(!n)return null
  a.sort((x,y)=>x-y)
  return (a[n>>1]+a[(n-1)>>1])/2
}
const duration=ms=>ms==null?'—':ms<1000?ms+' ms':ms<60000?(ms/1000).toFixed(1)+'s':
  Math.floor(ms/60000)+'m '+Math.floor(ms/1000%60)+'s'
const stamp=t=>new Date(t).toISOString().slice(0,19).replace('T',' ')
const clock=t=>String(Math.floor(t/60000)).padStart(2,'0')+':'+String(Math.floor(t%60000/1000)).padStart(2,'0')+'.'+String(t%1000).padStart(3,'0')
const label=r=>r.creative?[r.source,r.campaign||'—',r.creative].join(' / '):[r.source,r.campaign].filter(Boolean).join(' / ')
const cohortKey=r=>[r.source,r.campaign,r.creative].join('|')
const names={arrival:'Opened',ready:'Game ready',move:'Moved',look:'Looked around',action:'Acted',pickup:'Picked up item',help:'Help',
 drive:'Drove',map:'Map opened',select:'Area selected',kit_start:'ZIP requested',kit:'ZIP offered',upload:'File chosen',preview:'Private preview',
 publish:'Published',ko:'Knocked out',menu:'Recovery menu',recover:'Respawned',share:'Share tapped',handoff:'Copied or returned',feedback_sent:'Feedback sent',
 down:'Knocked down',crash:'Crash',slide:'Wall slide',drift:'Drift',change_city:'Another city',ko_share:'Shared from knockout',reserve:'Reserved',error:'Error',signin:'Sign-in opened'}
const title=k=>names[k]||k.replaceAll('_',' ').replace(/^./,s=>s.toUpperCase())
const paths={play:['arrival','ready','move','action','drive'],build:['map','select','kit_start','kit','upload','preview','publish'],
 share:['ready','share','handoff'],recovery:['ko','recover']}
// Play, share and recovery are ordered within a visit. Builder work commonly
// spans a ZIP handoff and a new document. Only join visits with opt-in.
function funnel(list,key){
  const steps=paths[key],out=steps.map(()=>0)
  if(key!=='build'){
    for(const row of list)for(let i=0;i<row.progress.steps[key];i++)out[i]++
  }else{
    const progress=new Map()
    for(const row of [...list].sort((a,b)=>a.started-b.started)){
      const id=row.player||row.id
      let i=progress.get(id)||0
      const events=Object.entries(row.progress.marks).sort((a,b)=>a[1]-b[1])
      for(const [name] of events)if(name===steps[i])i++
      progress.set(id,Math.max(i,row.progress.steps.build))
    }
    for(const n of progress.values())for(let i=0;i<n;i++)out[i]++
  }
  return out
}
function groups(list){
  const sets=new Map()
  for(const r of list){
    const key=cohortKey(r)
    if(!sets.has(key))sets.set(key,[])
    sets.get(key).push(r)
  }
  return [...sets.values()].sort((a,b)=>b.length-a.length)
}
// Group by the first visit, so a builder returning directly from a saved
// ZIP stays with the original ad. Never guess an identity for a guest.
function followup(rows,until){
  const day=86400000,byBrowser=new Map(),out=new Map()
  for(const r of rows){
    if(!r.player)continue
    if(!byBrowser.has(r.player))byBrowser.set(r.player,[])
    byBrowser.get(r.player).push(r)
  }
  for(const visits of byBrowser.values()){
    visits.sort((a,b)=>a.started-b.started)
    const first=visits[0],key=cohortKey(first)
    if(first.previous)continue
    if(!out.has(key))out.set(key,{first,n:0,day:0,returned:0,kits:0,week:0,uploaded:0,previewed:0,published:0})
    const stats=out.get(key)
    stats.n++
    if(first.started+2*day<=until){
      stats.day++
      if(visits.some(r=>r.started>=first.started+day&&r.started<first.started+2*day&&
        (r.progress.counts.move||r.progress.counts.action)))stats.returned++
    }
    // Work may span visits. The upload must come after a ZIP, the
    // preview after upload, and publication after preview.
    const events=[]
    for(const r of visits)for(const k of ['kit','upload','preview','publish']){
      const t=r.progress.marks[k]
      if(t!=null)events.push({k,t:r.started+t})
    }
    events.sort((a,b)=>a.t-b.t)
    const kit=events.find(e=>e.k==='kit')?.t
    if(kit==null)continue
    stats.kits++
    if(kit+7*day>until)continue
    stats.week++
    let step=0
    for(const e of events){
      if(e.t>kit+7*day)break
      if(e.k===['kit','upload','preview','publish'][step])step++
    }
    if(step>1)stats.uploaded++
    if(step>2)stats.previewed++
    if(step>3)stats.published++
  }
  return [...out.values()].sort((a,b)=>b.n-a.n)
}
function lastSeen(rows,now){
  // Losing visibility can mean opening another app. Use a last-observed
  // label and exclude sessions with a recent heartbeat, even after hiding.
  const final=rows.filter(r=>r.status==='leave'||r.updated<now-90000)
  const totals=new Map()
  for(const r of final){
    const k=r.progress.last
    totals.set(k,(totals.get(k)||0)+1)
  }
  return {n:final.length,marks:[...totals.entries()].sort((a,b)=>b[1]-a[1]).slice(0,7)}
}
const inputs=new Set(['press','release','cancel','drag','sticks','tap','pinch','button','key','dual'])
const build=new Set(['upload_open','map_gesture','region','warning','publish_start','signin_needed','blocked','search','city','resize','map','map_exit','reserve','renew','unreserve','signin','error',...paths.build])
function describe(e){
  const v=Object.entries(e).filter(([k])=>k!=='n'&&k!=='kind'&&k!=='t').map(([k,v])=>k+' '+v).join(' · ')
  return title(e.kind)+(v?' · '+v:'')
}
function save(name,object){
  const link=document.createElement('a')
  link.download=name+'.json'
  link.href=URL.createObjectURL(new Blob([JSON.stringify(object)],{type:'application/json'}))
  document.body.append(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
const select=(ref,items,value='')=>{
  ref.replaceChildren()
  for(const [id,title] of items){
    const o=document.createElement('option');o.textContent=title;o.value=id;ref.append(o)
  }
  if(items.some(([k])=>k===value))ref.value=value
}
function ownerInsights({el,add,call,table}){
  let sampleRequested=globalThis.location?.hash==='#sample'
  let all=[],list=[],links=[],loads=[],reach=[],areas={},returns=[],now=0,request=0,inboxLoad=0,current='play'
  let traceTicket=0,events=[],run,indices=[],timer,position=-1,view=-1
  const stop=()=>{clearInterval(timer);timer=null;el('reviewPlay').textContent='Play'}
  const note=text=>{el('reviewNote').textContent=text}
  function clearTrace(){
    traceTicket++;stop()
    events=[];run=null;indices=[];position=-1;view=-1;breaks=[]
    el('review').hidden=true
    el('exportTrace').disabled=true
    el('eventRows').replaceChildren()
  }
  // Deliberately independent of the visitor, campaign and replay tables.
  let checks,example=false,checkRequested=globalThis.location?.hash
  const examples=[
    ['chooser.open',9],['chooser.cancel',1],['chooser.selected',8],['file.zip',2],['json.invalid',1],
    ['json.parsed',5],['package.missing_chunk',1],['package.combined',4],['storage.batch',3],
    ['storage.batch_failed',1],['preview.requested',3],['preview.opened',3],['preview.first_chunk',3]
  ].map(([step,hits])=>({step,hits,mode:'optin',release:'Sample',scope:'centre',flow:'import',
    platform:'mobile',file:step.startsWith('chooser.')||step.startsWith('preview.')?'unknown':step==='file.zip'?'zip':'br_json',
    version:/^(chooser\.|file\.|json\.invalid)/.test(step)?'unknown':'city1',
    size:step.startsWith('chooser.')||step.startsWith('preview.')?'unknown':'to16m'}))
  const sizeLabel={empty:'Empty',to96k:'≤96 KiB',to1m:'96 KiB–1 MiB',to16m:'1–16 MiB',over16m:'>16 MiB',unknown:'—'}
  function nextAction(step,repair){
    if(step==='kit.storage_failed')return 'Check browser quota and storage permissions. Confirm the ZIP download can continue without a local copy.'
    if(step==='kit.prepare_failed')return 'Check the kit assets and the map registry, then prepare a kit at this scale.'
    if(step==='kit.download_failed')return 'Try the ZIP button in this browser and verify it starts a download in the original tab.'
    if(['file.zip','file.extension','package.contract'].includes(step))return 'Check the attachment handoff first. Verify the assistant returns only the finished .br.json.'
    if(['file.empty','file.read','json.invalid'].includes(step))return 'Test download and reopening on the affected platform. Check for an empty, truncated or text-only return.'
    if(step.startsWith('file.'))return 'Check the output size in the kit before delivery. Review the largest geometry budgets.'
    if(step==='package.missing_chunk')return 'Test the final city assembly. Make the difference between a checkpoint and the complete return clearer.'
    if(step.startsWith('package.'))return 'Compare the original kit checker with import validation on this release. Reproduce the issue with a synthetic file.'
    if(step.startsWith('site.'))return 'Review duplicate coverage, update-kit selection and current revision checks.'
    if(step.startsWith('storage.')||step==='preview.storage')return 'Reproduce in private browsing and with low storage. Verify the original is recoverable before retrying.'
    if(step.startsWith('registry.')||step==='preview.registry')return 'Check map service availability and retry behavior. Compare with saved drafts that reach a playable frame on retry.'
    if(step.startsWith('preview.'))return 'Test loading an existing private draft through the affected browser and check the first 3D frame.'
    if(step.startsWith('signin.')||step==='publish.auth')return 'Check sign-in return, public profile setup and permissions for the draft.'
    if(step==='publish.network')return 'Check server health and whether an interrupted publication was committed before advising a retry.'
    return repair
  }
  const stageNames={open:'Build → area',area:'Area → request',kit:'Request → trigger',
    prepare:'Request → ZIP ready',kitSave:'ZIP ready → saved',trigger:'ZIP ready → trigger',again:'Download again → trigger',
    picker:'Picker → file',validation:'File → valid',save:'Valid → saved',confirm:'Saved → preview requested',
    preview:'Preview → playable',loaded:'Preview → loaded',playable:'Loaded → playable',
    recovery:'Reopened → playable',publish:'Publish tap → confirmed',submission:'Submitted → confirmed'}
  const timingNames={under1s:'<1s','1to5s':'1–5s','5to30s':'5–30s','30to120s':'30–120s',over120s:'2 min+','2to5m':'2–5 min','5to15m':'5–15 min','15to30m':'15–30 min','30to60m':'30–60 min','60to120m':'1–2 h',over2h:'2 h+',unknown:'—'}
  const gaps={under5m:'<5 min','5to60m':'5–59 min','1to24h':'1–23 h',over24h:'24 h+',unknown:'Unknown'}
  const total=(rows,test=()=>true)=>rows.reduce((n,r)=>n+(test(r)?r.hits:0),0)
  function showLinked({platform,scale,release}){
    el('linkedChecks').hidden=example
    if(example)return
    const report=checks.evidence,button=el('saveEvidence'),status=el('linkStatus')
    button.disabled=true
    el('linkBody').hidden=true
    if(!report){
      status.textContent='Linked steps unavailable. The original check counts are separate.'
      return
    }
    const browser=el('linkBrowser').value,resumed=el('linkReturn').value
    const accept=r=>(!platform||platform===r.platform)&&(!scale||scale===r.scope)&&(!release||release===r.release)&&
      (!browser||browser===r.browser)&&(!resumed||r.flow!=='navigation'&&resumed===String(r.resumed))
    const attempts=report.attempts.filter(accept),kits=report.kits.filter(accept)
    const files=(report.files||[]).filter(accept),returns=(report.returns||[]).filter(accept)
    const stages=report.stages.filter(accept),outcomes=report.outcomes.filter(accept)
    const reasons=(checks.reasons||[]).filter(r=>!release||release===r.release)
    const n=total(attempts),nk=total(kits),labels=report.labels
    const unit=nk===1?'kit':'kits'
    const label=step=>labels[step]||checks.outcomes[step]?.[0]||step
    status.textContent=(report.partial?'Partial report. Narrow the date range. ':'')+
      (report.fullDays.length?'Daily limit reached on '+report.fullDays.join(', ')+'. ':'')+
      (n?n+' voluntary '+(n===1?'attempt':'attempts')+' · '+nk+' '+unit+' with a ZIP trigger · '+total(kits,r=>r.mature)+' triggered at least 24 h ago.':
        'No linked attempts observed with these filters.')
    const navigation=stages.filter(r=>r.flow==='navigation')
    if(navigation.length)status.textContent+=' Navigation is counted once per step per page, separately from attempts.'
    el('linkBody').hidden=!n&&!navigation.length&&!files.length
    const funnel=el('linkFunnel')
    funnel.replaceChildren()
    const sample=!!(report.partial||report.fullDays.length)
    if(!nk)add(funnel,'p','No ZIP triggers in this sample. Uploads can still appear in the attempt counts.')
    else for(const [field,title] of [['resumedLater','Reopened saved kit'],['chooser','Opened picker'],['chosen','Selected a file'],
      ['matched','Matched saved kit'],['playable','Playable preview'],['published','Publication confirmed']]){
      const count=total(kits,r=>r[field])
      if(sample)add(funnel,'p',title+' · '+count+' of '+nk+' recorded '+unit)
      else bar(funnel,title,count,nk,' of '+nk+' '+unit)
    }
    table('linkTimes',['Time gap','ZIP → picker','ZIP → file','ZIP → playable','File → playable','Playable → published'],
      Object.entries(gaps).map(([key,title])=>[title,...['toPicker','toFile','toPlayable','fileToPlay','playToPublish']
        .map(field=>total(kits,r=>r[field]===key))]))
    const paths={confirmed:'Reports having ZIP',handoff:'Requested external browser',assistant:'Opened AI link',opted:'Private return enabled',started:'Verified start',reported:'Received AI estimate',checking:'Verifying',available:'Checked file received',retrieved:'Retrieved privately',privateFrame:'Direct file playable',manual:'Manual file matched',playable:'Playable by either path',published:'Published',mounted:'Mounted after publication'}
    table('linkPaths',['Observed step','Kits','Of triggers'],Object.entries(paths).map(([field,label])=>{
      const n=total(returns,r=>r[field]);return [label,n,nk&&!sample?rate(n,nk):'—']
    }))
    table('linkDelays',['Time','Pass → start','Start → receipt','Receipt → retrieval'],
      Object.entries(timingNames).map(([key,title])=>[title,...['startDelay','buildTime','pickupDelay'].map(field=>
        total(returns,r=>r.opted&&r[field]===key))]).filter(r=>r.slice(1).some(Boolean)))
    const results=[]
    for(const [key,name] of Object.entries(stageNames)){
      const rows=outcomes.filter(r=>r.stage===key),entered=total(rows)
      if(!entered)continue
      const values=['success','failed','canceled','interrupted','abandoned','unknown'].map(k=>{
        const count=total(rows,r=>r.result===k)
        return count&&!sample?count+' · '+rate(count,entered):count
      })
      results.push([name,entered,...values])
    }
    table('linkOutcomes',['Stage','Entered','Success','Failed','Canceled','Interrupted','Abandoned','Unknown'],results)
    const problems=el('linkProblems')
    problems.replaceChildren()
    const failures=new Map()
    for(const {step,error,hits} of stages)if(error)failures.set(step,(failures.get(step)||0)+hits)
    if(!failures.size)add(problems,'p','No confirmed failure codes reported.')
    for(const [step,count] of [...failures].sort((a,b)=>b[1]-a[1])){
      const card=add(problems,'article')
      add(card,'strong',count+' × '+label(step))
      add(card,'p',nextAction(step,checks.outcomes[step]?.[1]))
      add(card,'code',step)
    }
    const suffix={br_json:'.br.json',json:'.json',zip:'.zip',double:'Double extension',other:'Other'}
    table('linkFiles',['Selections','Extension','Detected','Size','Validation','Code','Later issue','Playable','Flow','Schema','Platform','Browser','Release'],
      files.map(r=>[r.hits,suffix[r.suffix],r.detected,sizeLabel[r.size],r.validation,r.code,r.later,r.playable,r.flow,r.version,r.platform,r.browser,r.release]))
    table('linkRows',['Step','Observations','Since prior step','Flow','Work','Scale','Platform','Browser','File','Size','Schema','Release'],
      stages.map(r=>[label(r.step),r.hits,timingNames[r.latency],r.flow,r.flow==='navigation'?'—':r.resumed?'Resumed':'First',r.scope,r.platform,r.browser,
        r.file==='br_json'?'.br.json':r.file,sizeLabel[r.size],r.version,r.release]))
    table('linkReasons',['Builder’s answer','Linked attempts','One-off answers'],
      Object.keys(labels).filter(k=>k.startsWith('help.')).map(k=>[label(k),total(stages,r=>r.step===k),total(reasons,r=>r.step===k)]))
    button.disabled=!n&&!reasons.length&&!navigation.length
    button.onclick=()=>save('builder-evidence',{...report,attempts,kits,stages,outcomes,files,returns,reasons,
      filters:{platform,scale,release,browser,resumed},note:'Voluntary counts only. Navigation counts pages with a step, separately from attempts. Rates are unknown where outcomes are missing. One-off answers use date and release only.'})
  }
  function renderChecks(){
    if(!checks)return
    const flow=el('checkFlow').value||'import',scale=el('checkScale').value,release=el('checkRelease').value
    const platform=el('segment').value
    showLinked({platform,scale,release})
    const filtered=checks.rows.filter(r=>(!scale||scale===r.scope)&&(!release||release===r.release)&&(!platform||platform===r.platform))
    const shown=example?examples:filtered.filter(r=>flow==='once'?r.mode==='once':r.mode==='optin'&&r.flow===flow)
    const status=el('checkStatus'),totals=el('checkTotals'),problems=el('checkProblems')
    status.textContent=example?'Sample only · Fictional city-centre checks. Filters and live reports are paused.':
      (checks.truncated?'Partial results · Narrow the date range. ':'')+
      (!shown.length?'No shared checks for these filters.':flow==='once'?'Errors shared individually. Excluded from automatic counts.':
        'Opted-in checks · Events can repeat. Playable means the first frame loaded.')
    if(!example&&flow==='import'){
      const recovered=filtered.filter(r=>r.mode==='optin'&&r.flow==='retry'&&['preview.playable','preview.first_chunk'].includes(r.step))
        .reduce((n,r)=>n+r.hits,0)
      if(recovered)status.textContent+=' Separately, '+recovered+' playable '+(recovered===1?'preview':'previews')+' after a retry or repair.'
    }
    el('checkExample').textContent=example?'Show actual reports':'Show sample'
    el('checkExample').setAttribute('aria-pressed',String(example))
    for(const id of ['checkFlow','checkScale','checkRelease'])el(id).disabled=example
    const counts=new Map()
    for(const row of shown)counts.set(row.step,(counts.get(row.step)||0)+row.hits)
    const problemsByCount=[...counts].filter(([step])=>checks.outcomes[step]?.[1]).sort((a,b)=>b[1]-a[1])
    totals.replaceChildren()
    problems.replaceChildren()
    if(shown.length){
      const cards=!example&&flow==='renew'?[['File chosen','chooser.selected'],['Checked','renew.valid'],
        ['Requested','renew.started'],['Renewed','renew.complete']]:!example&&flow==='publish'?
        [['Need sign-in','signin.required'],['Sign-in opened','signin.opened'],['Returned','signin.returned'],
          ['Sent','publish.started'],['Published','publish.complete']]:!example&&flow==='once'?[]:
        [['File chosen','chooser.selected'],['Validated','package.valid','package.combined'],
        ['Saved','storage.saved','storage.batch'],['Opening','preview.requested'],['Loaded','preview.opened'],
        ['Playable','preview.playable','preview.first_chunk']]
      for(const [label,...steps] of cards){
        const card=add(totals,'div')
        add(card,'strong',steps.reduce((sum,s)=>sum+(counts.get(s)||0),0))
        add(card,'small',label)
      }
      if(problemsByCount.length)add(problems,'h3','What to fix first')
      else add(problems,'p','No errors in these shared checks.')
      for(const [step,count] of problemsByCount){
        const [label,repair]=checks.outcomes[step],card=add(problems,'article')
        add(card,'strong',count+' × '+label)
        add(card,'p',nextAction(step,repair))
        add(card,'code',step)
      }
    }
    const order=Object.keys(checks.outcomes)
    shown.sort((a,b)=>order.indexOf(a.step)-order.indexOf(b.step))
    table('checkRows',['Stage / result','Count','Scale','Flow','Platform','File','Size','Contract','Release'],shown.map(r=>[
      checks.outcomes[r.step]?.[0]||r.step,r.hits,r.scope,r.flow,r.platform,r.file==='br_json'?'.br.json':r.file,
      sizeLabel[r.size],r.version,r.release]))
  }
  for(const id of ['checkFlow','checkScale','checkRelease','linkBrowser','linkReturn'])el(id).onchange=renderChecks
  el('checkExample').onclick=()=>{example=!example;renderChecks()}
  async function loadChecks(from,to,ticket){
    checks=null
    el('linkedChecks').hidden=true
    el('saveEvidence').onclick=null
    for(const id of ['linkOutcomes','linkRows','linkReasons','linkFunnel','linkTimes','linkProblems'])el(id).replaceChildren()
    el('checkStatus').textContent='Loading checks…'
    for(const id of ['checkRows','checkProblems','checkTotals'])el(id).replaceChildren()
    el('checkExample').disabled=true
    try{
      const result=await call('build-checks?from='+from+'&to='+to)
      if(ticket!==request)return
      checks=result
      const releases=new Set([...checks.rows,...(checks.evidence?.attempts||[]),...(checks.reasons||[])].map(r=>r.release))
      select(el('checkRelease'),[['','All releases'],...Array.from(releases,v=>[v,v])],el('checkRelease').value)
      el('checkExample').disabled=false
      const reveal=['#checks','#check-sample'].includes(checkRequested)
      if(reveal){
        el('checks').open=true
        example=checkRequested==='#check-sample'
        checkRequested=''
      }
      renderChecks()
      if(reveal)el('checks').scrollIntoView?.({block:'start'})
    }catch{
      if(ticket===request)el('checkStatus').textContent='Check counts unavailable. Refresh to try again.'
    }
  }
  async function messages(clear=true,before=null){
    const ticket=++inboxLoad,host=el('inbox'),status=el('inboxStatus'),more=el('moreInbox')
    more.disabled=true;status.textContent='Loading…'
    try{
      const payload=await call('feedback'+(before?'?before='+before:''))
      if(ticket!==inboxLoad)return
      if(clear)host.replaceChildren()
      for(const message of payload.messages){
        const item=add(host,'article')
        add(item,'strong',message.category==='feature'?'Feature request':message.category==='bug'?'Bug report':'Feedback')
        add(item,'small',stamp(message.created)+' UTC · '+(message.source==='builder-help'?'Builder help':message.source==='help'?'Help':'Knockout'))
        // Always text nodes. Messages may include arbitrary markup.
        add(item,'p',message.body)
      }
      status.textContent=host.children.length?'':'No messages yet.'
      more.hidden=!payload.before
      more.onclick=()=>messages(false,payload.before)
    }catch{if(ticket===inboxLoad)status.textContent='Couldn’t load the inbox. Refresh to retry.'}
    finally{if(ticket===inboxLoad)more.disabled=false}
  }
  el('refreshInbox').onclick=()=>messages()
  function bar(host,text,n,total,sub){
    const row=add(host,'div','','barLabel')
    add(row,'span',text);add(row,'small',n+' · '+rate(n,total)+(sub||''))
    const meter=add(host,'progress')
    meter.setAttribute('aria-label',text)
    meter.max=total||1;meter.value=n
  }
  function showPath(){
    const host=el('steps'),picker=el('pathPicker')
    host.replaceChildren();picker.replaceChildren()
    for(const k of Object.keys(paths)){
      const b=add(picker,'button',title(k))
      b.setAttribute('aria-pressed',String(k===current))
      b.onclick=()=>{current=k;showPath()}
    }
    const counts=funnel(list,current)
    paths[current].forEach((name,i)=>bar(host,title(name),counts[i],counts[0],
       i&&counts[i-1]?' · −'+(counts[i-1]-counts[i]):''))
    el('pathNote').textContent='In order, with loss from the previous step. '+({
      play:'This is one possible route. Players can skip actions and still drive.',
      build:'Joins opted-in visits in this range. Other visits stand alone. ZIP offered means the browser received a download request. Builders can take days to return.',
      share:'A copy or sheet return does not prove delivery. Check other browsers below.',
      recovery:'A different-city choice counts only after an in-session spawn. A new page starts a separate visit.'
    })[current]
  }
  function chooseBrowser(){
    clearTrace()
    const visits=list.filter(r=>r.player===el('who').value&&r.player).sort((a,b)=>b.started-a.started)
    select(el('which'),visits.map(r=>[r.id,stamp(r.started)+' · '+title(r.city)+' · '+duration(r.progress.active)]))
    note(visits.length?'Select a visit to inspect the recorded events.':'No opted-in visits for this selection.')
    el('reviewRun').disabled=!visits.length
  }
  function matches(r,k){
    const c=r.progress.counts
    if(!k)return true
    if(k==='traces')return !!r.player
    if(k==='new')return !r.previous
    if(k==='return')return !!r.previous
    if(k==='stuck')return c.ready&&!c.move
    if(k==='kit')return c.kit&&!c.upload
    return !!c[k]
  }
  function render(){
    const cohort=el('cohort').value,platform=el('segment').value,filter=el('visitType').value
    list=all.filter(r=>(!cohort||cohortKey(r)===cohort)&&(!platform||r.platform===platform)&&
      matches(r,filter))
    const invites=links.filter(r=>!cohort||cohortKey(r)===cohort)
    el('exportRuns').disabled=!list.length
    const audience=reach.filter(r=>!cohort||cohortKey(r)===cohort)
    const follow=returns.filter(r=>!cohort||cohortKey(r.first)===cohort)
    const outcomes=follow.map(({first,...rest})=>({channel:label(first),...rest}))
    el('exportRuns').onclick=()=>save('base-reality-visits',{generated:new Date().toISOString(),runs:list,invites,areas,
      campaignTotals:{reach:audience,returning:outcomes,landings:tagged}})
    const traced=list.filter(r=>r.player),players=new Map()
    for(const r of traced)players.set(r.player,(players.get(r.player)||0)+1)
    el('runStatus').textContent=list.length+(list.length===1?' visit · ':' visits · ')+traced.length+' with traces · '+players.size+' opted-in browser IDs. Last 30 days within the dates above. Each page load is a visit.'
    const pulse=el('pulse')
    pulse.replaceChildren()
    const delays=list.filter(r=>r.progress.marks.action>=r.progress.marks.ready).map(r=>r.progress.marks.action-r.progress.marks.ready)
    const metric=(label,value)=>{const box=add(pulse,'div');add(box,'small',label);add(box,'strong',value)}
    metric('Ready',rate(count(list,'ready'),list.length))
    metric('Time to first action',duration(median(delays)))
    metric('Median play time',duration(median(list.map(r=>r.progress.active))))
    metric('Played 60s',rate(list.filter(r=>r.progress.active>=60000).length,list.length))
    metric('Tried sharing',count(list,'share'))
    metric('Kits offered',hits(list,'kit'))
    showPath()
    const last=lastSeen(list,now)
    el('lastMarks').replaceChildren()
    for(const [k,n] of last.marks)bar(el('lastMarks'),title(k),n,last.n)
    el('endNote').textContent='Last observed step for '+last.n+' visits that left or went quiet for 90s. Players may return. This does not tell us why they left.'
    const tagged=loads.filter(r=>!cohort||cohortKey(r)===cohort)
    const byCampaign=new Map(groups(all).map(g=>[cohortKey(g[0]),g]))
    table('adLoads',['Campaign','Page requests','Script starts','Game ready','Median to first frame'],tagged.map(r=>{
      const g=byCampaign.get(cohortKey(r))||[]
      return [label(r),r.hits,g.length,count(g,'ready'),duration(median(g.map(v=>v.progress.marks.ready).filter(Number.isFinite)))]
    }))
    if(!tagged.length)add(el('adLoads'),'p','No tagged page requests for these dates.')
    table('channels',['Source / campaign / creative','Visits','New','Ready','Moved','Acted','60s','Shared¹','Map','ZIP','File chosen','Published','Errors'],
      groups(list).map(rows=>[label(rows[0]),rows.length,rows.filter(r=>!r.previous).length,...['ready','move','action'].map(k=>count(rows,k)),
        rows.filter(r=>r.progress.active>=60000).length,...['share','map','kit','upload','publish','error'].map(k=>count(rows,k))]))
    const milestones=['map','select','resize','blocked','kit_start','warning','kit','upload_open','upload','preview','signin_needed','publish_start','publish']
    table('buildActivity',milestones.map(title),[milestones.map(k=>count(list,k))])
    table('scaleActivity',['ZIP offered','Visits'],['centre','district','block','interior'].map(k=>[
      title(k),list.filter(r=>r.progress.kits?.[k]!=null).length]))
    const exposed=count(list,'menu')
    table('recoveryActivity',['Menu shown','Send tapped','Respawn tapped','City map opened','Spawned again'],
      [[exposed,...['ko_share','respawn','change_city'].map(k=>rate(count(list,k),exposed)),
      rate(list.filter(r=>r.progress.steps.recovery===2&&r.progress.counts.menu).length,exposed)]])
    table('exploration',['Near a map stop','Visits','Share of traced visits'],Object.entries(areas).map(([id,name])=>{
      const n=traced.filter(r=>r.progress.places?.includes(id)).length
      return [(id.startsWith('STO-')?'Stockholm':'Malmö')+' · '+name,n,rate(n,traced.length)]
    }).sort((a,b)=>b[1]-a[1]))
    table('returnActivity',['First source / campaign / creative','New IDs','48 h observed','Played again in 24–48 h','ZIP offered','7 days since ZIP','File chosen','Previewed','Published'],
      follow.map(r=>[label(r.first),r.n,r.day,rate(r.returned,r.day),r.kits,r.week,r.uploaded,r.previewed,r.published]))
    const byLink=new Map(audience.map(r=>[cohortKey(r),r]))
    table('referrals',['Source / campaign / creative','Visits','New friends who played','Per 100 visits','Friends who shared again¹'],
      [...byCampaign].filter(([key])=>!cohort||key===cohort).map(([key,g])=>{
        const fresh=byLink.get(key)?.fresh||0
        return [label(g[0]),g.length,fresh,(fresh*100/g.length).toFixed(1),byLink.get(key)?.shared||0]
      }))
    table('inviteQuality',['Source / campaign / creative','Button','Taps','Opened links','Ready IDs','Playing IDs','New to browser','Shared again¹'],
      invites.map(r=>[label(r),title(r.placement),r.tapped,r.opened,r.loaded,r.played,r.fresh,r.shared]))
    const driving=Math.round(sum(list,'driveMs')/60000*10)/10
    table('handling',['Played','Walked','Driving','Solo','Dual','Distance','Crashes','Slides','Drifts','Knockdowns','KOs','Cash earned','Spent','Avg FPS','Slow frames','Lost samples'],
      [[duration(sum(list,'active')),duration(sum(list,'walkMs')),driving+' min',duration(sum(list,'soloMs')),duration(sum(list,'dualMs')),
      sum(list,'metres')+' m',...['crash','slide','drift','down','ko'].map(k=>hits(list,k)),'$'+sum(list,'earned').toLocaleString(),'$'+sum(list,'spent').toLocaleString(),
      Math.round(sum(list,'fpsSum')/sum(list,'fpsSamples'))||'—',sum(list,'slow'),sum(list,'missing')]])
    select(el('who'),[...players].map(([p,n])=>[p,p.slice(0,10)+' · '+n+(n===1?' visit':' visits')]),el('who').value)
    chooseBrowser()
  }
  el('who').onchange=chooseBrowser
  el('which').onchange=()=>{clearTrace();note('Press Review to load this visit.')}
  for(const id of ['cohort','segment','visitType'])el(id).onchange=render
  el('segment').onchange=()=>{render();renderChecks()}
  async function load(from,to){
    const ticket=++request
    clearTrace()
    messages()
    loadChecks(from,to,ticket)
    const status=el('runStatus'),result=[]
    status.textContent='Loading visits…'
    try{
      let before,quality=[],landings=[],at,totals=[],places={}
      do{
        const page=await call('insights?from='+from+'&to='+to+(before?'&before='+before:''))
        if(ticket!==request)return
        if(!before){at=page.now;quality=page.invites;landings=page.landings||[];totals=page.reach||[];places=page.places||{}}
        result.push(...page.runs)
        before=page.before
        status.textContent='Loading visits · '+result.length
      }while(before)
      now=at;links=quality;loads=landings;all=result;reach=totals;areas=places
      returns=followup(all,Math.min(now,Date.parse(to+'T00:00:00Z')+86400000))
      select(el('cohort'),[['','All traffic'],...groups([...all,...loads]).map(g=>[cohortKey(g[0]),label(g[0])])],el('cohort').value)
      render()
      if(sampleRequested){
        sampleRequested=false
        el('traceLibrary').open=true
        el('sampleTrace').click()
        el('reviewNote').scrollIntoView?.({block:'start'})
      }
    }catch{
      if(ticket!==request)return
      status.textContent='Couldn’t refresh visits. Check your connection and try again.'
    }
  }
  function paint(i){
    const canvas=el('thumbTrace'),ctx=canvas.getContext('2d')
    const event=events[i],t=event.t,contacts=new Map()
    let state,drive,ratio=.52,route=[]
    // Only scan the visible tail. Stored state and held contacts are indexed
    // once on load, so scrubbing long visits doesn't re-read the entire log.
    const checkpoint=breaks[Math.floor(i/128)]
    for(const [k,v] of checkpoint.contacts)contacts.set(k,v)
    state=checkpoint.state;drive=checkpoint.drive;ratio=checkpoint.ratio
    const base=i-i%128
    for(let j=base;j<=i;j++){
      const e=events[j]
      if(e.kind==='state')state=e
      if(e.kind==='view')ratio=e.ratio/1000
      if(e.kind==='sticks')drive=e
      if(e.kind==='press'||e.kind==='drag')contacts.set(e.side,e)
      if(e.kind==='cancel'||e.kind==='release'){contacts.delete(e.side);if(e.count===1){contacts.clear();drive=null}}
      if(['hidden','spawn','gap','leave'].includes(e.kind)){contacts.clear();drive=null}
    }
    const w=Math.min(314,248*ratio),h=Math.min(248,314/ratio),x=(360-w)/2,y=15+(248-h)/2
    const X=a=>x+w*a.x/1000,Y=a=>y+h*a.y/1000
    const dot=(cx,cy,r,color)=>{ctx.beginPath();ctx.fillStyle=color;ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fill()}
    const text=(s,y,color='#b6dadd')=>{ctx.textAlign='center';ctx.fillStyle=color;ctx.font='14px system-ui';ctx.fillText(s,180,y)}
    ctx.clearRect(0,0,360,440)
    ctx.fillStyle='#061820';ctx.fillRect(x,y,w,h)
    ctx.strokeStyle='#5e8587';ctx.strokeRect(x,y,w,h)
    ctx.fillStyle='#28434c';ctx.fillRect(179.5,y,1,h)
    for(let j=i;j>=0&&j>=base-128&&events[j].t>t-1300;j--){
      const e=events[j]
      if(e.kind==='drag'||e.kind==='press')dot(X(e),Y(e),3,e.side==='left'?'#417769':'#7d6a53')
      if(e.kind==='tap'||e.kind==='button'||e.kind==='pinch')dot(X(e),Y(e),9,'#e0f6ff')
    }
    for(const [key,e] of contacts)dot(X(e),Y(e),10,key==='left'?'#8ff2cf':'#f9c571')
    text(drive?'Steer '+drive.turn+'%   ·   Power '+drive.power+'%':'Left thumb  ·  Right thumb',285)
    // Local north-up route. Separate cities, spawns and map relocations.
    for(let j=i;j>=0&&j>i-2400&&events[j].t>=t-90000;j--){
      const e=events[j]
      if(e.kind==='spawn'||e.kind==='gap')break
      if(e.kind!=='state')continue
      const next=route.at(-1)
      if(next&&(next.city!==e.city||Math.hypot(next.gx-e.gx,next.gz-e.gz)>1500))break
      route.push(e)
    }
    ctx.fillStyle='#091e26';ctx.fillRect(23,302,314,117)
    if(route.length){
      const xs=route.map(p=>p.gx),zs=route.map(p=>p.gz)
      const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs)
      const scale=Math.min(284/Math.max(60,maxX-minX),83/Math.max(60,maxZ-minZ))
      const xOf=p=>180+scale*(p.gx-(minX+maxX)/2),zOf=p=>360+scale*(p.gz-(minZ+maxZ)/2)
      ctx.strokeStyle='#8ff2cf';ctx.lineWidth=2;ctx.beginPath()
      for(const p of route)ctx.lineTo(xOf(p),zOf(p))
      ctx.stroke();ctx.lineWidth=1;dot(xOf(route[0]),zOf(route[0]),5,'#ffcc7a')
    }
    text('Route · last 90 seconds',437)
    el('reviewState').textContent=state?[title(state.city),title(state.mode),state.speed+' km/h',state.metres+' m',state.hp+' HP',state.wanted+' stars'].join(' · '):'Waiting for position'
  }
  let breaks=[]
  function prepare(){
    breaks=[]
    let state,drive,ratio=.52
    const contacts=new Map()
    for(let i=0;i<events.length;i++){
      const e=events[i]
      if(i%128===0)breaks.push({state,drive,ratio,contacts:new Map(contacts)})
      if(e.kind==='state')state=e
      if(e.kind==='view')ratio=e.ratio/1000
      if(e.kind==='sticks')drive=e
      if(e.kind==='press'||e.kind==='drag')contacts.set(e.side,e)
      if(e.kind==='cancel'||e.kind==='release'){contacts.delete(e.side);if(e.count===1){contacts.clear();drive=null}}
      if(['hidden','spawn','gap','leave'].includes(e.kind)){contacts.clear();drive=null}
    }
  }
  const floorIndex=(n,fn)=>{
    let a=-1,b=n
    while(b-a>1){const mid=(a+b)>>1;if(fn(mid))a=mid;else b=mid}
    return a
  }
  function show(i,time=events[i].t){
    el('timeStamp').textContent=clock(time)
    el('reviewTime').value=time
    if(i===position)return
    position=i
    paint(i)
    const v=floorIndex(indices.length,k=>indices[k]<=position)
    if(v===view&&view!==-1){el('reviewPrev').disabled=v===0&&indices[0]===position;return}
    view=v
    el('reviewPrev').disabled=v<0||v===0&&indices[0]===position
    el('reviewNext').disabled=v>=indices.length-1
    const rows=el('eventRows')
    rows.replaceChildren()
    if(!indices.length)add(rows,'p','No matching events.')
    const top=Math.max(0,Math.min(v-4,indices.length-10))
    for(const id of indices.slice(top,top+10)){
      const e=events[id],row=add(rows,'button')
      row.setAttribute('aria-pressed',String(indices[v]===id))
      row.onclick=()=>{stop();show(id)}
      add(row,'time',clock(e.t));add(row,'span',describe(e))
    }
  }
  function filterEvents(){
    const filter=el('kindFilter').value
    indices=[]
    for(let i=0;i<events.length;i++){
      const kind=events[i].kind
      if(!filter||filter==='key'&&!inputs.has(kind)&&!['pulse','state','focus','view'].includes(kind)||
        filter==='input'&&inputs.has(kind)||filter==='build'&&build.has(kind))indices.push(i)
    }
    const where=Math.max(position,0)
    position=view=-1
    if(events.length)show(where)
  }
  function seek(t){
    t=Math.min(events.at(-1).t,t)
    show(Math.max(0,floorIndex(events.length,i=>events[i].t<=t)),t)
    if(t===events.at(-1).t)stop()
  }
  el('kindFilter').onchange=filterEvents
  el('reviewPrev').onclick=()=>{stop();show(indices[Math.max(0,view-(indices[view]===position?1:0))])}
  el('reviewNext').onclick=()=>{stop();show(indices[Math.min(indices.length-1,view+1)])}
  el('reviewTime').oninput=e=>{stop();seek(+e.target.value)}
  el('reviewPlay').onclick=()=>{
    if(timer){stop();return}
    if(!events.length)return
    if(position===events.length-1)show(0)
    const base=performance.now()-Number(el('reviewTime').value)
    el('reviewPlay').textContent='Pause'
    timer=setInterval(()=>seek(performance.now()-base),70)
  }
  el('traceLibrary').ontoggle=()=>{if(!el('traceLibrary').open)stop()}
  // A short, explicitly synthetic walkthrough lets an excluded tester
  // check the replay controls before any visitors have opted in.
  el('sampleTrace').onclick=()=>{
    clearTrace()
    el('kindFilter').value=''
    const add=(t,kind,fields)=>events.push({n:events.length+1,t,kind,...fields})
    const thumb=(side,x,y,count=1)=>({side,input:'touch',mode:'walk',count,dual:+(count===2),x,y})
    const state=(gz,view)=>({mode:'walk',city:'malmo',gx:-60,gz,height:0,dir:0,view,speed:0,
      metres:Math.round((100-gz)/10),hp:100,wanted:0})
    add(0,'view',{ratio:465})
    add(50,'state',state(100,0))
    add(400,'press',thumb('left',200,845))
    for(let i=1;i<=5;i++)add(400+i*200,'drag',thumb('left',200,845-24*i))
    add(1500,'move')
    add(1600,'state',state(76,0))
    add(2000,'press',thumb('right',720,798,2))
    add(2020,'dual',{mode:'walk'})
    for(let i=1;i<=5;i++)add(2000+i*200,'drag',thumb('right',720+24*i,798,2))
    add(3010,'state',state(46,27))
    add(3200,'release',{...thumb('right',840,798,2),ms:1200})
    add(3440,'release',{...thumb('left',200,725),ms:3040})
    add(3600,'state',state(38,27))
    const target={what:'person',verb:'hug',target:1}
    add(3700,'focus',target)
    const point=thumb('right',620,427)
    add(4200,'press',point)
    add(4290,'release',{...point,ms:90})
    add(4291,'tap',{...point,ms:90,direct:1,repeat:1})
    add(4560,'attempt',target)
    add(5030,'action',{verb:'hug'})
    add(5350,'stat',{stat:'karma',delta:1,total:1})
    add(6200,'map')
    add(6920,'select',{scale:'block'})
    note('Sample only · A simulated walk, camera turn, hug and block selection. No player data or report changes.')
    el('reviewTime').min=0
    el('reviewTime').max=events.at(-1).t
    el('review').hidden=false
    prepare();filterEvents()
    if(!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)el('reviewPlay').click()
  }
  el('reviewRun').onclick=async()=>{
    clearTrace()
    const ticket=traceTicket,r=list.find(r=>r.id===el('which').value)
    if(!r?.player)return
    const loaded=[]
    let after=0
    try{
      do{
        note('Reading events · '+loaded.length)
        const page=await call('replay?id='+r.id+'&after='+after)
        if(ticket!==traceTicket)return
        loaded.push(...page.events)
        after=page.after
      }while(after)
      if(!loaded.length)return note('No detailed events available for this visit.')
      events=loaded
      run=r
      const gaps=events.some((e,i)=>e.n!==(i?events[i-1].n+1:1))
      note(stamp(run.started)+' UTC · '+loaded.length.toLocaleString()+' events · '+duration(run.progress.active)+' of play · '+run.progress.metres+' m · '+(run.progress.counts.crash||0)+' crashes · $'+run.progress.earned.toLocaleString()+' earned'+
        (gaps||run.progress.missing?' · Some events are missing':''))
      el('exportTrace').disabled=false
      el('exportTrace').onclick=()=>save('visit-'+run.id.slice(0,10),{run,events})
      el('reviewTime').min=events[0].t
      el('reviewTime').max=events.at(-1).t
      el('review').hidden=false
      prepare();filterEvents()
    }catch{if(ticket===traceTicket)note('This visit is unavailable. Refresh to try again.')}
  }
  return {load}
}
globalThis.ownerInsights=Object.assign(ownerInsights,{funnel,groups,lastSeen,followup})
})()
