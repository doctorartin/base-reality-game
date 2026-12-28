import {command,courseKey,emptyWallet,sameWallet,advance} from './economy.js'
import {scoreText,verifyRun} from './rules.js'

const ref=r=>({route:r.id,city:r.city,version:r.version,place:r.place||''})
const link=(r,share)=>location.origin+'/?'+(r.place?'build='+encodeURIComponent(r.place)+'&':'')+'challenge='+share
const saveKey='br.play.pending.1'
const random=()=>crypto.randomUUID()
const safeCode=s=>typeof s==='string'&&/^[a-f0-9-]{36}$/.test(s)

// Guests hold cash and slots in memory. An optional registered profile uses
// ordered game commands with a revision and a replay-safe receipt. The tab
// journal contains only unsent commands, never a credential or a saved wallet.
export function progression({api,balance,props,notify,update,practice=false,inviteCode,placeId,registered=()=>false}){
  let active=null,invited=null,profile=null,previous=balance.save(),pending=[],flight=null
  let chain=Promise.resolve(),scheduled=false,conflict=false,ready=false,blocked=false
  const bests=new Map(),paid=new Set(),collected=new Set()
  const serial=f=>{const job=chain.then(f);chain=job.catch(()=>{});return job}
  const address='play/'
  const call=(path,data)=>api(address+path,data)
  const state=practice?null:call('state').catch(()=>null)
  const challenge=!practice&&safeCode(inviteCode)?call('invite?id='+inviteCode).catch(()=>null):null
  function restore(snapshot){
    if(snapshot&&balance.restore(snapshot,props.make)){previous=balance.save();update()}
  }
  function journal(){
    if(!profile||conflict)return
    try{
      if(pending.length||flight)sessionStorage.setItem(saveKey,JSON.stringify({tag:profile.tag,revision:profile.revision,flight,pending}))
      else sessionStorage.removeItem(saveKey)
    }catch{}
  }
  const problem=err=>{
    if(err?.status===409||err?.status===403||err?.status===400){
      conflict=true
      notify('Profile changed · Reopen to load your latest save',5200)
    }else if(!blocked)notify('Save pending · Reconnect to sync your profile',4000)
    blocked=true
  }
  async function flush(){
    if(!profile||conflict)return
    while(flight||pending.length){
      flight??={ops:pending.splice(0,64),revision:profile.revision,receipt:random()}
      journal()
      const saved=await call('commit',flight)
      if(saved.receipt!==flight.receipt||saved.revision!==flight.revision+1)throw Error('Receipt mismatch')
      profile.revision=saved.revision
      blocked=false
      flight=null
      journal()
    }
  }
  function schedule(){
    journal()
    if(scheduled||!profile||conflict)return
    scheduled=true
    serial(async()=>{
      scheduled=false
      try{await flush()}catch(e){problem(e)}
    })
  }
  async function sync(result,enrolling=false){
    if(!result)return
    for(const row of result.scores||[])bests.set(row.course,row)
    const p=result.state
    if(!p||profile||practice)return
    profile=p
    if(enrolling&&p.revision===0&&pending.length){schedule();return}
    pending=[]
    let snap=p.wallet,sources=p.collected
    try{
      const cached=JSON.parse(sessionStorage.getItem(saveKey))
      if(cached?.tag===p.tag&&Array.isArray(cached.pending)&&
        (!cached.flight||Array.isArray(cached.flight.ops)&&safeCode(cached.flight.receipt))){
        if(cached.revision===p.revision)flight=cached.flight
        if(cached.revision===p.revision||cached.flight?.receipt===p.receipt){
          pending=cached.pending
          const queued=[...flight?.ops||[],...pending]
          if(queued.some(op=>op?.type==='enroll')){
            // Pre-profile awards have only a ticket. Replay those against
            // the authoritative ledger before enabling input. Never trust a
            // cached amount or discard the batch due to a missing price.
            try{
              await flush()
              const {state:after}=await call('state')
              if(after?.tag!==p.tag||after.revision!==p.revision)throw {status:409}
              snap=after.wallet
              sources=after.collected
            }catch(e){
              // A newer state (or a reconnect) must be loaded before
              // spending against the interrupted enrollment.
              conflict=true
              problem({status:409})
            }
          }else{
            const replay=advance(snap,queued,sources)
            if(replay){snap=replay.wallet;sources=replay.collected}
            else {flight=null;pending=[]}
          }
        }else notify('Using the newer profile save',2900)
      }
    }catch{}
    for(const key of sources)collected.add(key)
    restore(snap)
    if(flight||pending.length)schedule()
    else journal()
  }
  balance.claimGuard?.(key=>{
    if(!key||key.startsWith('challenge:')||practice)return true
    if(collected.has(key))return false
    collected.add(key);return true
  })
  balance.onChange((next,change)=>{
    const prior=previous
    if(change.type==='reset'){if(!profile){previous=next;pending=[];collected.clear()}return}
    previous=next
    if(practice||!ready||sameWallet(prior,next))return
    const op=command(prior,next,change)
    if(!op)return
    if(!profile&&pending.length>=1024)return
    pending.push(op);schedule()
  })
  function reset(){
    if(profile)restore(previous)
    active=null
  }
  async function load(){
    const [data,invite]=await Promise.all([state,challenge])
    await sync(data)
    if(!practice&&registered()&&!profile)notify('Profile offline · Playing locally. Reopen to load your save.',5500)
    if(invite&&invite.place===(placeId||''))invited=invite
    else if(inviteCode)notify('Course unavailable · Choose another on the map',4000)
    ready=true
    return invited
  }
  async function enroll(){
    if(practice||profile||!registered())return
    try{await sync(await call('state'),true)}catch{notify('Profile offline · This run is local',4200)}
  }
  function start(route,retry=false){
    const run={key:courseKey(route),finished:null,request:null}
    active=run
    if(practice||conflict||blocked)return
    run.request=serial(async()=>{
      const result=await call('start',{...ref(route),retry:!!retry})
      if(result.best)bests.set(run.key,{score:result.best,share:result.share})
      return result
    }).catch(()=>null)
  }
  async function finish(run,route,events){
    const check=verifyRun(route.local||route,events)
    const unverified=()=>({...check,best:bests.get(run.key)?.score||null,reward:0,bonus:0,first:false,verified:false})
    if(!check||practice||!run.request)return unverified()
    const ticket=(await run.request)?.ticket
    if(!ticket||conflict)return unverified()
    return serial(async()=>{
      try{await flush()}catch(e){problem(e);return unverified()}
      const body={...ref(route),ticket,events}
      let result
      try{result=await call('finish',body)}
      catch(e){
        if(e.status&&e.status<500)return unverified()
        // The reply may have been lost after the atomic award.
        try{result=await call('finish',body)}catch{return unverified()}
      }
      if(!result?.verified||result.score!==check.score)return unverified()
      bests.set(run.key,{score:result.best,share:result.bestShare})
      if(!paid.has(ticket)){
        paid.add(ticket)
        if(result.state&&profile){
          if(result.state.revision!==profile.revision+1||result.state.receipt!==result.share){
            problem({status:409})
            return {...result,link:link(route,result.share)}
          }
          profile.revision=result.state.revision
        }else if(!profile)pending.push({type:'enroll',ticket})
        balance.reward(result.reward,'challenge:'+ticket)
        update()
        journal()
      }
      return {...result,link:link(route,result.share)}
    })
  }
  async function done(route,events){
    if(!active||active.key!==courseKey(route))return {verified:false,reward:0}
    return active.finished??=finish(active,route,events)
  }
  async function share(route){
    const best=bests.get(courseKey(route))
    if(!best?.share){notify('Finish a verified run before sharing',2600);return}
    const url=link(route,best.share)
    const text='Beat '+scoreText(route,best.score)+' at '+route.name+' in Base Reality'
    if(navigator.share)try{await navigator.share({title:route.name,text,url});return}
    catch(e){if(e.name==='AbortError')return}
    try{await navigator.clipboard.writeText(url);notify('Challenge link copied',2200)}
    catch{window.prompt('Copy your challenge link',url)}
    return url
  }
  let moved=false
  function arrive(route,distance){
    if(!invited||moved||route.id!==invited.id||route.version!==invited.version||
      !Number.isFinite(distance)||distance<2)return
    moved=true
    call('moved?id='+invited.share,{distance:Math.min(160,distance)}).catch(()=>{moved=false})
  }
  if(!practice)window.addEventListener('online',schedule)
  return {load,reset,enroll,start,done,share,arrive,collected:key=>!practice&&collected.has(key),best:r=>bests.get(courseKey(r))?.score??null,
    flush:()=>serial(flush),get saved(){return !!profile&&!conflict&&!blocked},get invite(){return invited}}
}
