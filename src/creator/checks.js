import {inputGrant,inputStage,validCheck,failure,scopes,helpAnswer,linkPermission,alias,linkedStage,replayStage,validLinkedCheck} from './check-codes.js'
import {keepaliveFetch} from '../keepalive.js'

// Independent preferences. The tab choice never becomes permission to
// connect events or remember a builder across visits.
const preference='br.build-checks.tab.1',links='br.builder-links.1',week=7*86400000
function browserClass(nav){
  const ua=nav.userAgent||''
  return /Firefox|FxiOS/i.test(ua)?'firefox':/Chrome|Chromium|CriOS|Edg\//i.test(ua)?'chromium':
    /Safari/i.test(ua)?'safari':ua?'other':'unknown'
}
function measuredDelay(ms){
  return !Number.isFinite(ms)||ms<120000?elapsed(ms):ms<300000?'2to5m':ms<900000?'5to15m':
    ms<1800000?'15to30m':ms<3600000?'30to60m':ms<7200000?'60to120m':'over2h'
}
function elapsed(ms){
  return !Number.isFinite(ms)||ms<0?'unknown':ms<1000?'under1s':ms<5000?'1to5s':
    ms<30000?'5to30s':ms<120000?'30to120s':'over120s'
}
export function createChecks({active,platform,testing,trace,win=window,nav=navigator}){
  let on=false,pending=[],scheduled=false,unavailable=false,choiceNumber=0
  const allowed=()=>active&&!testing?.active&&!nav.globalPrivacyControl&&
    ![nav.doNotTrack,nav.msDoNotTrack,win.doNotTrack].some(value=>value==='1'||value===1||value==='yes')
  if(allowed())try{on=win.sessionStorage.getItem(preference)==='yes'}catch{}
  const enabled=()=>allowed()&&on
  // Only random aliases created during this permission cross the wire.
  // Never send the actual kit, draft or attempt key, or the permission
  // generation. A fresh choice creates a completely unrelated mapping.
  function permission(){
    if(!allowed()||unavailable)return
    try{
      const data=JSON.parse(win.localStorage.getItem(links)),now=Date.now()
      const map=(m,limit)=>m&&typeof m==='object'&&!Array.isArray(m)&&Object.keys(m).length<=limit&&
        Object.entries(m).every(([key,value])=>alias(key)&&alias(value))
      if(data?.v===linkPermission&&alias(data.generation)&&Number.isSafeInteger(data.until)&&
         data.until>now&&data.until<=now+week&&map(data.builds,64)&&map(data.attempts,128))return data
      if(data)win.localStorage.removeItem(links)
    }catch{}
  }
  const linked=()=>!!permission()
  // Older choices remain valid for the original pipeline. Only a choice
  // made with the expanded disclosure covers draft and street transitions.
  const navigation=()=>permission()?.navigation===1
  const inspection=()=>permission()?.inspection===1
  const recorded=ctx=>{
    const grant=permission()
    return grant?.inspection===1&&alias(ctx?.attempt)&&alias(grant.attempts[ctx.attempt])&&
      alias(ctx?.build)&&alias(grant.builds[ctx.build])
  }
  const random=()=>Array.from((win.crypto||globalThis.crypto).getRandomValues(new Uint8Array(16)),
    b=>b.toString(16).padStart(2,'0')).join('')
  function associate(ctx){
    if(!alias(ctx?.build)||!alias(ctx?.attempt))return
    const grant=permission()
    if(!grant)return
    try{
      // Keep navigation synchronous, without writing any event or error
      // history to storage. Stop admitting new aliases at the local cap.
      let changed=false
      const get=(map,id,limit)=>{
        if(alias(map[id]))return map[id]
        if(Object.keys(map).length>=limit)return
        changed=true
        return map[id]=random()
      }
      const build=get(grant.builds,ctx.build,64),attempt=get(grant.attempts,ctx.attempt,128)
      if(!build||!attempt)return
      if(changed){
        if(permission()?.generation!==grant.generation)return
        win.localStorage.setItem(links,JSON.stringify(grant))
      }
      return {generation:grant.generation,build,attempt,since:grant.until-week}
    }catch{}
  }
  async function send(mode,checks,generation){
    if(!allowed()||mode==='optin'&&!enabled())return false
    const data=mode==='reason'?{mode,step:checks}:{mode,platform,checks}
    if(mode==='linked'){
      if(!generation||permission()?.generation!==generation)return false
      data.permission=linkPermission
      data.browser=browserClass(nav)
      if(checks.some(r=>r.input||inputStage(r.step,r.flow,r.scope))){
        if(!inspection())return false
        data.detail=inputGrant
      }
      if(!enabled())for(const row of checks)row.count=false
    }
    try{
      return await keepaliveFetch('/api/build-checks',{
        method:'POST',headers:{'X-Junction':'16','Content-Type':'application/json'},
        credentials:'same-origin',referrerPolicy:'no-referrer',redirect:'error',
        body:JSON.stringify(data),signal:AbortSignal.timeout(8000)
      },async response=>{
        const data=await response.json()
        if(data?.excluded)testing?.block()
        return response.ok&&data?.ok===true
      },win)
    }catch{return false}
  }
  function flush(){
    scheduled=false
    if(!allowed()){pending=[];return}
    const current=permission()?.generation
    pending=pending.filter(p=>p.generation?p.generation===current:enabled())
    if(nav.onLine===false)return
    // Each event takes one route. The linked route can increment an
    // independently authorized old-style counter without a second POST.
    for(const mode of ['optin','linked']){
      const rows=pending.filter(p=>!!p.generation===(mode==='linked')).map(p=>p.check)
      while(rows.length)send(mode,rows.splice(0,mode==='linked'?9:16),current)
    }
    pending=[]
  }
  function row(step,context={}){
    const {flow='import',scope='unknown',file='unknown',size='unknown',version='unknown'}=context
    return {step,flow,scope:scopes.includes(scope)?scope:'unknown',file,size,version}
  }
  function record(step,context){
    if(context?.trial)return
    if(testing?.owner&&testing.active&&trace?.ownerReview){
      if(!trace.enabled())return
      // Explicitly opted-in test timeline only. No build/attempt keys,
      // file attributes, help answers or diagnostic requests.
      const {flow,scope}=row(step,context)
      const redacted=row(step,{flow,scope})
      if(validCheck(redacted))trace('check',redacted)
      if(replayStage(step,flow,scope))trace('builder',{permission:linkPermission,step,flow,scope})
      return
    }
    if(!allowed())return
    const check=row(step,context),legacy=validCheck(check)
    if(check.flow==='navigation'&&!navigation())return
    const extra=inputStage(step,check.flow,check.scope)
    if(extra?!inspection():!legacy&&!linkedStage(step,check.flow,check.scope))return
    const details=enabled(),replaying=trace?.enabled?.()
    if(legacy&&replaying)trace('check',details?check:{...check,file:'unknown',size:'unknown',version:'unknown'})
    const probed=!!context?.probe&&!!context.suffix&&inspection()&&
      /^(?:chooser\.selected|upload\.|file\.|json\.|package\.|registry\.|storage\.|site\.|renew\.|archive\.)/.test(step)
    const ids=(check.flow!=='renew'||probed)&&associate(context)
    let item
    if(ids){
      // Never include a delay measured from an action before this choice.
      const latency=context.clock<ids.since?'unknown':extra&&step.startsWith('delivery.')?
        measuredDelay(context.latency):elapsed(context.latency)
      const linkedCheck={...check,build:ids.build,attempt:ids.attempt,resumed:context.resumed===true,
        latency,count:legacy&&details}
      if(probed)linkedCheck.input=[context.suffix,context.detected]
      if(!validLinkedCheck(linkedCheck,extra||probed))return
      // Additional replay stages require both current permissions. Never
      // send aliases, help answers or even technical buckets to this track.
      if(replaying&&replayStage(step,check.flow,check.scope))
        trace('builder',{permission:linkPermission,step,flow:check.flow,scope:check.scope})
      item={check:linkedCheck,generation:ids.generation}
    }else if(legacy&&details)item={check}
    if(!item)return
    if(pending.length===48)pending.shift()
    pending.push(item)
    if(!scheduled){scheduled=true;queueMicrotask(flush)}
  }
  function once(step,context){
    const check=row(step,context)
    if(context?.trial||enabled()||!failure(step)||!validCheck(check))return false
    if(check.flow!=='renew'&&alias(context?.build)&&alias(context?.attempt)&&linked())return false
    return send('once',[check])
  }
  function reason(step,context){
    if(context?.trial||context?.flow==='renew'||!helpAnswer(step)||linked())return false
    return send('reason',step)
  }
  function refresh(){
    for(const button of win.document?.querySelectorAll?.('.checkChoice button')||[]){
      button.parentElement.hidden=!allowed()
      button.setAttribute('aria-pressed',String(enabled()))
      button.textContent='Share build checks · '+(enabled()?'On':'Off')
    }
    for(const input of win.document?.querySelectorAll?.('.checkChoice .linkChoice input')||[]){
      input.checked=linked()
      input.parentElement.nextElementSibling.textContent=unavailable?
        'Linking is off in this tab. The browser could not save the choice. You can still build.':
        'Random keys connect a build across visits. The owner sees steps, errors, help choices, time ranges, browser and device class, scale, file type, size band and version. '+
        (input.checked&&!navigation()?'Your earlier choice excludes draft controls and street transitions. ':
          'Includes draft controls, entering or leaving unbuilt streets and loading results. ')+
        (input.checked&&!inspection()?'Your earlier choice excludes file checks and delivery details. ':
          'Includes extension category, detected format, renewal file checks, AI link taps, delivery stages and whether a file became playable. Build links can carry the source channel, such as X. Each browser needs its own permission to report it. ')+
        'No names, files or locations. With replay on, its timeline shows stages. Stop in Help. Reports expire within 7 days.'
    }
  }
  function set(value){
    on=allowed()&&value===true
    if(!on){
      pending=pending.filter(p=>p.generation)
      for(const p of pending)p.check.count=false
    }
    try{
      if(on)win.sessionStorage.setItem(preference,'yes')
      else win.sessionStorage.removeItem(preference)
    }catch{} // If storage is blocked, consent ends at the next navigation.
    refresh()
  }
  function setLinked(value){
    if(value===true&&!allowed())return false
    const allow=value===true
    pending=pending.filter(p=>!p.generation)
    unavailable=false
    try{
      if(allow)win.localStorage.setItem(links,JSON.stringify({
        v:linkPermission,navigation:1,inspection:1,generation:random(),until:Date.now()+week,builds:{},attempts:{}
      }))
      else win.localStorage.removeItem(links)
    }catch{unavailable=true}
    if(allow&&!linked())unavailable=true
    refresh()
    return linked()
  }
  function choice(host){
    if(!host||!allowed())return
    const box=document.createElement('div'),button=document.createElement('button'),note=document.createElement('p')
    box.className='checkChoice'
    button.type='button'
    button.onclick=()=>set(!enabled())
    note.textContent='Help the owner fix uploads. Share 30-day counts of steps, errors, device class, build scale, format, version and size range. No files or names. This tab only. Turn off in Help.'
    const label=document.createElement('label'),input=document.createElement('input')
    label.className='linkChoice'
    input.type='checkbox'
    input.autocomplete='off'
    input.onchange=()=>setLinked(input.checked)
    const caption=document.createElement('span'),info=document.createElement('p')
    caption.textContent='Link builder steps for 7 days'
    info.id='builderLinkInfo'+ ++choiceNumber
    input.setAttribute('aria-describedby',info.id)
    label.append(input,caption)
    box.append(button,note,label,info);host.append(box)
    refresh()
  }
  if(allowed()){
    const block=testing?.onBlock
    if(testing)testing.onBlock=()=>{set(false);setLinked(false);block?.()}
    win.addEventListener?.('online',flush)
    win.addEventListener?.('pagehide',flush)
    win.addEventListener?.('storage',event=>{
      if(event.key!==links&&event.key!==null)return
      const current=permission()?.generation
      pending=pending.filter(p=>!p.generation||p.generation===current)
      refresh()
    })
    win.addEventListener?.('pageshow',event=>{
      if(!event.persisted)return
      try{on=win.sessionStorage.getItem(preference)==='yes'}catch{on=false}
      flush();refresh()
    })
  }
  return {record,enabled,allowed,once,reason,choice,set,flush,linked,setLinked,navigation,inspection,recorded}
}
