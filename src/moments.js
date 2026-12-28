import {moments,cityForMoment,home,makeInvite} from './moment-catalog.js'
import {newToken} from './first-play.js'

// A resolved native request is a sheet return, never evidence of delivery.
// Call the OS synchronously in the gesture. App selection belongs to the OS.
export async function handoff({origin,area,build,title,source,moment='',copy=false,autoCopy=false,track,nav,manual}){
  const token=newToken()
  const invitation=new URL(makeInvite(origin,area,source,token,moment))
  if(build){invitation.searchParams.delete('area');invitation.searchParams.set('build',build)}
  const url=invitation.href
  const data={title:'Base Reality',text:moment?moments[moment][2]:'Come explore '+title+' with me',url}
  const signal=stage=>track(stage,token,source,moment)
  signal('tap')
  if(!copy&&typeof nav.share==='function'){
    try{
      if(!nav.canShare||nav.canShare(data)){
        await nav.share(data)
        signal('returned')
        return 'returned'
      }
    }catch(error){
      if(error.name==='AbortError')return 'cancelled'
      // The explicit copy control stays available if the native UI is denied.
      if(!autoCopy)return 'unavailable'
    }
  }
  try{
    await nav.clipboard.writeText(url)
    signal('copied')
    return 'copied'
  }catch{
    manual(url)
    return 'manual'
  }
}

export function sharing(el,journey,send,inbound){
  const cue=el('momentCue'),status=el('shareStatus')
  const sessionKey='junction.moment-cue.1'
  let latest=inbound?.moment||'',offered='',seen=false,activeCity=inbound?.city||'',atOpening=false,timer,fade
  try{seen=sessionStorage.getItem(sessionKey)==='1'}catch{}
  function dismiss(){
    clearTimeout(fade)
    cue.hidden=true
    offered=''
  }
  function city(value,nearby=false){
    atOpening=nearby
    if(value!==activeCity){dismiss();latest='';activeCity=value}
  }
  function payoff(id){
    if(!Object.hasOwn(moments,id))return
    latest=id
    if(offered||seen)return
    offered=id
    el('shareLabel').textContent=moments[id][1]
    el('shareRoof').setAttribute?.('aria-label','Share '+moments[id][1])
    cue.hidden=false
    seen=true
    try{sessionStorage.setItem(sessionKey,'1')}catch{}
    journey.prompt(id)
    fade=setTimeout(dismiss,4250)
  }
  function current(){
    return latest&&cityForMoment(latest)===activeCity?latest:''
  }
  function describe(){
    const id=current()
    el('guideMoment').textContent=id?moments[id][1]:'Current place'
  }
  function result(value,inGuide=false){
    if(value==='cancelled')return
    if(value==='returned'||value==='copied')dismiss()
    clearTimeout(timer)
    status.hidden=true;el('guideStatus').hidden=true
    if(value!=='copied'&&value!=='unavailable')return
    const node=inGuide?el('guideStatus'):status
    node.textContent=value==='copied'?'Link copied':'Share sheet unavailable. Use Copy Link.'
    node.hidden=false
    timer=setTimeout(()=>{node.hidden=true},2600)
  }
  el('dismissMoment').onclick=dismiss
  for(const name of ['shareRoof','copyMoment','shareHere','copyHere']){
    const guide=name==='shareHere'||name==='copyHere'
    el(name).onclick=async e=>{
      const id=guide?current():offered
      // Nearest metro stop can be a different entrance to the same plaza.
      // Keep even a pre-payoff Share at the chosen meet-up while beside it.
      const place=id?home[cityForMoment(id)]:atOpening?home[activeCity]:null
      const value=await send(place,e.currentTarget,
        guide?'guide':'interaction',id,name.startsWith('copy'))
      result(value,guide)
    }
  }
  return {payoff,city,describe,dismiss,current}
}
