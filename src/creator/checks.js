import {validCheck,failure,scopes} from './check-codes.js'
import {keepaliveFetch} from '../keepalive.js'

// This consent is separate from replay consent. It never enables gameplay
// tracking. Remember only the builder's explicit choice for this tab.
const preference='br.build-checks.tab.1'
export function createChecks({active,platform,testing,trace,win=window,nav=navigator}){
  let on=false,pending=[],scheduled=false
  const allowed=()=>active&&!testing?.active&&!nav.globalPrivacyControl&&nav.doNotTrack!=='1'
  if(allowed())try{on=win.sessionStorage.getItem(preference)==='yes'}catch{}
  const enabled=()=>allowed()&&on
  async function send(mode,checks){
    if(!allowed()||mode==='optin'&&!enabled())return false
    try{
      return await keepaliveFetch('/api/build-checks',{
        method:'POST',headers:{'X-Junction':'16','Content-Type':'application/json'},
        credentials:'same-origin',referrerPolicy:'no-referrer',redirect:'error',
        body:JSON.stringify({mode,platform,checks}),signal:AbortSignal.timeout(8000)
      },async response=>{
        const data=await response.json()
        if(data?.excluded)testing?.block()
        return response.ok&&data?.ok===true
      },win)
    }catch{return false}
  }
  function flush(){
    scheduled=false
    if(!enabled()){pending=[];return}
    // Only hold unsent checks while this tab is offline. Never replay an
    // ambiguous request, and never persist a retry log or correlation ID.
    if(nav.onLine===false)return
    while(pending.length)send('optin',pending.splice(0,16))
  }
  function row(step,context={}){
    const {flow='import',scope='unknown',file='unknown',size='unknown',version='unknown'}=context
    return {step,flow,scope:scopes.includes(scope)?scope:'unknown',file,size,version}
  }
  function record(step,context){
    if(context?.trial||!allowed())return
    const details=enabled(),replaying=trace?.enabled?.()
    if(!details&&!replaying)return
    const check=row(step,context)
    if(!validCheck(check))return
    // Replay-only consent covers named outcomes, flow and scale. Only the
    // separate build-check option adds coarse technical buckets.
    if(replaying)trace('check',details?check:{...check,file:'unknown',size:'unknown',version:'unknown'})
    if(!details)return
    if(pending.length===48)pending.shift()
    pending.push(check)
    if(!scheduled){scheduled=true;queueMicrotask(flush)}
  }
  function once(step,context){
    const check=row(step,context)
    if(context?.trial||enabled()||!failure(step)||!validCheck(check))return false
    return send('once',[check])
  }
  function refresh(){
    for(const button of win.document?.querySelectorAll?.('.checkChoice button')||[]){
      button.parentElement.hidden=!allowed()
      button.setAttribute('aria-pressed',String(enabled()))
      button.textContent='Share build checks · '+(enabled()?'On':'Off')
    }
  }
  function set(enabled){
    on=allowed()&&enabled===true
    if(!on)pending=[]
    try{
      if(on)win.sessionStorage.setItem(preference,'yes')
      else win.sessionStorage.removeItem(preference)
    }catch{} // If storage is blocked, consent ends at the next navigation.
    refresh()
  }
  function choice(host){
    if(!host||!allowed())return
    const box=document.createElement('div'),button=document.createElement('button'),note=document.createElement('p')
    box.className='checkChoice'
    button.type='button'
    button.onclick=()=>set(!enabled())
    note.textContent='Help the owner fix uploads. Share 30-day counts of steps, errors, device class, build scale, format, version and size range. No files or names. This tab only. Turn off in Help.'
    box.append(button,note);host.append(box)
    refresh()
  }
  if(allowed()){
    const block=testing?.onBlock
    if(testing)testing.onBlock=()=>{set(false);block?.()}
    win.addEventListener?.('online',flush)
    win.addEventListener?.('pagehide',flush)
    win.addEventListener?.('pageshow',event=>{
      if(!event.persisted)return
      try{on=win.sessionStorage.getItem(preference)==='yes'}catch{on=false}
      if(!enabled())pending=[]
      refresh()
    })
  }
  return {record,enabled,allowed,once,choice,set,flush}
}
