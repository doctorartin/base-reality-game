import {recorder} from './recorder.js'
import {observeInterface} from './interface.js'
import {token} from '../play-events.js'
import {version,maxTime} from './wire.js'
import {keepaliveFetch} from '../keepalive.js'

// Only a short-lived affirmative choice in this tab enables a new run.
// The browser remembers a refusal and per-run deletion receipts. Neither a
// receipt nor the historical gameplay-details setting can enable capture.
// All receipts remain deletable in Help, even after sign-out. Permission
// and navigation keys for the owner exercise are deliberately separate.
const receipts='br.replay.erase.1'
const week=604800000
function get(key){
  try{return localStorage.getItem(key)}catch{return null}
}
function put(key,value){
  try{
    if(value==null)localStorage.removeItem(key)
    else localStorage.setItem(key,value)
    return true
  }catch{return false}
}
function book(){
  try{
    const a=JSON.parse(get(receipts)||'[]')
    return a.filter(r=>token(r?.run)&&token(r.key)&&Number.isSafeInteger(r.until)&&r.until>Date.now()&&r.until<=Date.now()+week+60000).slice(-48)
  }catch{return []}
}
const save=rows=>put(receipts,rows.length?JSON.stringify(rows):null)
const noTracking=()=>navigator.globalPrivacyControl||
  [navigator.doNotTrack,navigator.msDoNotTrack,window.doNotTrack].some(v=>v==='1'||v===1||v==='yes')
const post=(headers,body)=>keepaliveFetch('/api/journey',{
  method:'POST',credentials:'same-origin',redirect:'error',cache:'no-store',
  referrerPolicy:'no-referrer',headers:{...headers,'X-BR-Replay':'1'},body,signal:AbortSignal.timeout(8500)
},async r=>{
  if(!r.ok)await r.arrayBuffer?.()
  return {status:r.status,value:r.ok?await r.json():{}}
})
function control(headers,op,entry,link){
  const h={...headers,'Content-Type':'application/json'}
  // The deletion receipt must still work if the owner signs out mid-test.
  if(op==='delete')delete h['X-BR-Owner-Replay']
  return post(h,JSON.stringify({op,v:version,run:entry.run,key:entry.key,...link}))
}
function tabChoice(owner){
  const prefix=owner?'br.test-replay.':'br.replay.'
  const tab=prefix+'tab.1',refusal=prefix+'refusal.1',nextPage=prefix+'next.1'
  function until(){
    try{
      const value=Number(sessionStorage.getItem(tab)),now=Date.now()
      return value>now&&value<=now+maxTime&&!get(refusal)?value:0
    }catch{return 0}
  }
  function forgetStep(){
    try{sessionStorage.removeItem(nextPage)}catch{}
  }
  function forgetTab(){
    forgetStep()
    try{sessionStorage.removeItem(tab)}catch{}
  }
  // One use, same tab, explicit game transitions only. The previous random
  // page nonce carries no account, location, route values or private draft ID.
  function takeHandoff(query){
    let raw
    try{raw=sessionStorage.getItem(nextPage)}catch{return}
    if(!raw)return
    forgetStep()
    if(!until()||noTracking())return
    const [previous,via,limit]=raw.split('/')
    if(!token(previous)||!(Number(limit)>Date.now()&&Number(limit)<=until()))return
    const destination=query.has('draft')?(query.has('check')?'preview':query.has('publish')?'signin':''):
      query.has('build')&&query.has('saved')?'saved':''
    if(via&&destination===via&&book().some(r=>r.run===previous&&!r.pending))return {previous,via}
  }
  return {tab,refusal,nextPage,until,forgetTab,takeHandoff}
}

// A normal owner page never resumes a recording based on a past yes.
// Only an intentional in-game handoff may continue the same short test.
export function builderReview(query,testing){
  if(!testing?.owner||!testing.active||!query)return
  const choice=tabChoice(true)
  if(query.get('qa')==='builder-replay'){
    choice.forgetTab()
    return {choice}
  }
  if(query.has('qa'))return
  const link=choice.takeHandoff(query)
  if(link)return {choice,link}
}

export function connectReplay({track,run,headers,query,testing,testingOnly=false,review}){
  const {tab,refusal,nextPage,until,forgetTab,takeHandoff}=review?.choice||tabChoice(false)
  const excluded=()=>!!testing?.active&&!review
  const el=id=>document.getElementById(id)
  const invite=el('traceInvite'),toggle=el('traceToggle'),erase=el('traceErase'),notice=el('traceNotice')
  let allowedUntil=0,session=null,ui=null,grant='',receipt,grantInFlight=false
  let timer,retry=0,deleteFlight=false,closed=false,blocked=!!testingOnly,loaded=false
  let attempts=0,grantAttempts=0,lastMessage='',everRefused=!review&&(!!get(refusal)||get('br.play-traces.1')==='no')
  const available=typeof CompressionStream==='function'&&typeof crypto.randomUUID==='function'
  const release=document.querySelector?.('meta[name="br-replay-release"]')?.content
  const link=review?review.link:!testingOnly&&!excluded()?takeHandoff(query):undefined
  let flash
  if(review){
    const copy='Share this tab’s game view, taps, controls, linked build steps and upload results for 30 minutes. Excluded from campaigns. No files, private scenes, typing, audio or video. Delete in Help. Kept up to 7 days. Recovery copies can last longer.'
    invite.dataset.ownerTest='1'
    el('testNotice').dataset.ownerTest='1'
    const title=document.createElement('strong')
    title.textContent='Record my builder test?'
    invite.querySelector('p').replaceChildren(title,copy)
    el('traceInfo').textContent=copy+' This browser keeps your choice and deletion keys. Close the tab to finish and keep the replay.'
    el('traceErase').textContent='Delete replays from this browser'
    el('testLabel').textContent='Private builder test · Excluded from campaign reports.'
    el('localCheck').hidden=true
    el('journeyChoice').hidden=false
  }
  const enabled=()=>!!session&&!blocked&&!excluded()&&!noTracking()&&allowedUntil>Date.now()
  function display(message=lastMessage){
    lastMessage=message
    const entries=book()
    if(toggle){
      toggle.setAttribute('aria-pressed',String(enabled()))
      toggle.disabled=!release||blocked||excluded()||!!noTracking()||!available||closed
      toggle.textContent=enabled()?'Stop and delete replays':closed?'Replay off for this visit':'Allow replay for 30 min'
    }
    if(erase)erase.hidden=!entries.length||enabled()
    if(notice)notice.textContent=message
    if(review&&message){
      const status=el('testNotice')
      status.textContent=message
      status.hidden=false
      clearTimeout(flash)
      if(/^(Recording|Replay off\.|Replay ended)/.test(message))flash=setTimeout(()=>{status.hidden=true},6500)
    }
    if(blocked&&entries.length&&el('testStatus')){
      // Owner preference never prevents the removal of previously shared
      // visits on a browser. The two controls stay inside Help.
      if(erase)el('testStatus').append(erase)
      if(notice)el('testStatus').append(notice)
    }
  }
  function halt(reason){
    clearInterval(timer)
    const old=session;session=null
    if(track){
      track.capture=undefined;track.mapZoom=undefined;track.handoff=undefined
    }
    ui?.close();ui=null
    if(!old)return
    closed=true
    if(reason){
      allowedUntil=0
      forgetTab()
    }
    old.stop()
    if(reason==='limits')display('Replay limit reached. Play continues.')
    else if(reason==='unavailable')display(review?'Test stopped. No more data can be saved. Check Help before uploading.':'Replay paused. This page can’t share more data.')
    else if(reason==='expired')display('Replay ended after 30 minutes.')
  }
  async function erasePending(){
    if(deleteFlight)return
    const pending=book().filter(r=>r.pending)
    if(!pending.length)return
    deleteFlight=true
    try{
      for(const row of pending){
        if(navigator.onLine===false)break
        try{
          const r=await control(headers,'delete',row)
          if(r.value.ok&&!r.value.excluded)save(book().filter(x=>x.run!==row.run))
          else break
        }catch{break}
      }
      if(book().some(x=>x.pending)){
        display('Replay off. Deletion pending. Reconnect and retry in Help.')
        clearTimeout(retry)
        if(attempts++<4)retry=setTimeout(erasePending,8000*attempts)
      }else display('Replay off. Shared replays from this browser deleted.')
    }finally{deleteFlight=false}
  }
  function revoke(broadcast=true){
    if(invite)invite.hidden=true
    everRefused=true;allowedUntil=0
    halt()
    forgetTab()
    if(broadcast)put(refusal,String(Date.now()))
    const rows=book()
    if(rows.length){
      for(const row of rows)row.pending=true
      if(save(rows)){
        display('Replay off. Deleting shared replays…')
        erasePending()
      }else{
        // A new storage block must not prevent withdrawal of this run.
        display('Replay off. Allow storage and retry deletion in Help.')
        if(receipt)control(headers,'delete',receipt).catch(()=>{})
      }
    }else{
      if(receipt)control(headers,'delete',receipt).catch(()=>{})
      display('Replay off.')
    }
  }
  async function authorize(){
    if(!enabled()||grantInFlight||grant||navigator.onLine===false)return
    if(grantAttempts++>=6)return halt('unavailable')
    grantInFlight=true
    try{
      // Original cumulative metrics still travel on their existing cadence.
      // A pending very first packet may win or lose this race; retry 409.
      await track.flush()
      if(!enabled())return
      const {value,status}=await control(headers,'allow',receipt,link)
      if(!enabled()){
        if(!allowedUntil)control(headers,'delete',receipt).catch(()=>{})
        return
      }
      if(value.excluded||[400,401,403,429,503].includes(status)){
        halt('unavailable')
        if(review)display(value.excluded?'Replay off. Browser privacy settings prevent recording.':
          status===401||status===403?'Test off. Reopen the test link while signed in as owner.':
          status===429||status===503?'Test off. Recording service unavailable. Try later.':
          'Test off. Reload the current game and try again.')
        return
      }
      if(status===409)return
      if(!value.ok||!release||value.release!==release)return halt('unavailable')
      grant=value.release
      display(review?'Checking that the server can save your test…':'Sharing this tab’s game replay. It ends within 30 minutes.')
      session.flush(false,!!review)
    }catch{}finally{grantInFlight=false}
  }
  function start(expiry){
    if(session||closed||!available||blocked||excluded()||noTracking()||!token(run)||!expiry||!release)return
    if(invite)invite.hidden=true
    const entries=book()
    if(entries.length>=48||entries.some(x=>x.pending)){
      display('Replay off. Finish deleting earlier replays before sharing more.')
      return
    }
    receipt={run,key:crypto.randomUUID().replaceAll('-',''),until:Date.now()+week}
    if(!save([...entries,receipt])){
      receipt=null;display('Replay off. Storage is needed to let you delete it later.');return
    }
    allowedUntil=expiry
    session=recorder({
      online:()=>enabled()&&!!grant&&navigator.onLine!==false,
      onStop:reason=>halt(reason),
      async send(body,part,raw){
        if(!enabled()||!grant)return 'stop'
        const {value,status}=await post({...headers,'Content-Type':'application/octet-stream',
          'X-BR-Key':receipt.key,'X-BR-Run':run,'X-BR-Part':String(part),'X-BR-Release':grant,
          ...(raw?{'X-BR-Flush':'1'}:{})},body)
        if(value.excluded||[400,403,413,429,503].includes(status))return 'stop'
        const acknowledged=value.ok&&value.part===part
        if(acknowledged&&review&&part===1&&enabled())display('Recording builder test · Excluded from campaigns')
        return acknowledged
      }
    })
    const draft=query.has('draft')||query.has('build')
    const hidden=()=>[1,2,6]
    track.capture=(now,read)=>{
      if(enabled()&&!document.hidden)session.capture(now,draft||ui?.hideScene()?hidden:read)
    }
    track.mapZoom=z=>{if(enabled())ui?.zoom(z)}
    track.handoff=via=>{
      if(!enabled())return
      if(grant&&['preview','signin','saved'].includes(via)){
        try{sessionStorage.setItem(nextPage,[run,via,Math.min(allowedUntil,Date.now()+300000)].join('/'))}catch{}
      }
      session.flush(true)
    }
    session.event('opt_in')
    if(loaded)session.event('ready')
    session.event('view',{ratio:Math.round(1000*innerWidth/innerHeight)})
    try{ui=observeInterface(track,{draft})}catch{return halt('unavailable')}
    display('Preparing replay…')
    authorize()
    timer=setInterval(()=>{
      if(noTracking()||excluded()){revoke();return}
      if(!enabled()){halt('expired');return}
      if(!grant)authorize()
      else if(!document.hidden)session.flush(false,false)
    },1600)
    timer.unref?.()
  }
  function choose(yes,e){
    if(e&&e.isTrusted===false)return
    if(enabled())return revoke()
    if(!yes){
      // Declining a new invitation is not a request to erase previous
      // uploads or to revoke an independently approved tab.
      everRefused=true
      if(invite)invite.hidden=true
      forgetTab()
      put(refusal,'declined')
      display('Replay off.')
      return
    }
    if(noTracking()||blocked||excluded()||closed)return
    if(invite)invite.hidden=true
    const end=Date.now()+maxTime
    // A browser that blocks sessionStorage can still share this document
    // after choosing Allow. A fresh page will have to ask again.
    put(refusal,null)
    try{sessionStorage.setItem(tab,String(end))}catch{}
    everRefused=false
    start(end)
  }
  function event(kind,fields){
    if(!enabled())return
    try{
      session.event(kind,fields)
      ui?.change(kind,fields)
      if(kind==='leave'||kind==='hidden')session.flush(true)
    }catch{} // Game controls and local draft saving must always win.
  }
  function ready(){
    loaded=true
    if(invite&&!everRefused&&!enabled()&&!closed&&!blocked&&available&&!excluded()&&!noTracking()&&release){
      invite.hidden=false
      if(!review)setTimeout(()=>{if(!invite.contains(document.activeElement))invite.hidden=true},18000)
    }
  }
  function block(){
    blocked=true
    if(enabled()||receipt)revoke()
    else display()
    if(invite)invite.hidden=true
  }
  if(erase)erase.onclick=()=>revoke()
  if(toggle)toggle.onclick=e=>choose(!enabled(),e)
  if(invite){
    el('traceNo').onclick=e=>choose(false,e)
    el('traceYes').onclick=e=>choose(true,e)
  }
  if(track)track.replay={enabled,event}
  if(get(receipts))save(book())
  display(review&&!release?'Test off. Reload to check the game version.':noTracking()?'Sharing is disabled by this browser’s privacy setting.':
    !available?'This browser cannot share replays.':'')
  if(!blocked&&(!review||link)&&until())start(until())
  if(book().some(r=>r.pending))erasePending()
  window.addEventListener('storage',e=>{
    if(e.key===null||e.key===refusal&&e.newValue&&e.newValue!=='declined'||e.key===receipts&&session&&
      !book().some(r=>r.run===run&&!r.pending))revoke(false)
  })
  window.addEventListener('online',()=>{
    erasePending()
    if(enabled()){if(!grant)authorize();else session.flush()}
  })
  window.addEventListener('pageshow',e=>{
    const choice=get(refusal)
    if(e.persisted&&session&&(choice&&choice!=='declined'||!book().some(r=>r.run===run&&!r.pending)))revoke(false)
  })
  return {ready,block}
}
