import {privateTestOrigin} from './creator/delivery-protocol.js'
import {createChecks} from './creator/checks.js'
import {keepaliveFetch} from './keepalive.js'
import {sharePlace} from './creator/store.js'
import {startJourney,campaign} from './journey.js'
import {testBrowser} from './test-traffic.js'
import {landingPlan,excluded,isProduction} from './moment-catalog.js'
import {firstPlay,productionTraffic} from './first-play.js'
import {handoff,sharing} from './moments.js'
import {stockProps} from './stock-props.js'
import {riverfront} from './world-kits.js'
import {locker} from './locker.js'
import {examplePromenade} from './malmo/neptuni-stock.js'
import bundled from '../studio/neptunigatan/junction.zip'
import {findStop,stops as malmoStops} from './malmo/places.js'
import {inStockholm,stockholmStop,nearestStop} from './stockholm/places.js'
import {streets,installedStreet} from './areas.js'
import {activityKinds,inputContext} from './input-context.js'
export const postal='MMA-REACH-NEPTUNIGATAN-1'
const find=id=>document.getElementById(id)
const query=new URLSearchParams(location.search)
const driveOnly=document.body.dataset.pilot!==undefined&&['streets','emporia','ovagen','existing','arrival'].includes(query.get('drive'))
const stage=document.body.dataset.replayStage==='1'
const testing=stage?{active:true}:testBrowser(query)
// This one access-controlled preview is an isolated QA environment. An
// ordinary visit there must use the same test inbox as an owner link,
// including on a fresh tab. No persistent opt-out or production flag.
export const ownerPreview=document.body.dataset.creatorPreview!==undefined&&location.origin===privateTestOrigin
if(driveOnly||ownerPreview)testing.active=true
export const excludedBrowser=()=>testing.active
// This opt-in encounter link cannot take over an area, draft or invitation.
export const escapeTest=location.search==='?playtest=escape'&&!location.hash
let device=crypto.randomUUID(),previous=false
if(!escapeTest&&!stage&&!driveOnly)try{
  const saved=localStorage.getItem('junction.visitor')
  previous=!!saved
  device=saved||device
  localStorage.setItem('junction.visitor',device)
}catch{}
import {world,shared} from './shared.js'
export {shared}
const headers={'X-Junction':'16','X-Visit':device,...(testing.active?{'X-BR-Test':'1'}:{})}
export const controlsUsed=inputContext(navigator,matchMedia('(pointer: coarse)').matches===true)
const playtest=document.body.dataset.playtest==='first-three'
export const entryPlan=landingPlan(escapeTest?new URLSearchParams('opening=classic'):query,document.body.dataset.previewArea,device,location.hash)
const collect=!driveOnly&&!stage&&productionTraffic(location,query,navigator,playtest)
export const journey=firstPlay({query,plan:entryPlan,platform:controlsUsed.platform,previous,send:record=>{
  if(!collect||testing.active)return
  if(record.step==='tap')record.channel=campaign(query)
  return keepaliveFetch('/api/loop',{method:'POST',headers:{...headers,'Content-Type':'application/json'},
    credentials:'same-origin',referrerPolicy:'origin',redirect:'error',body:JSON.stringify(record)})
}})
const preview=document.body.dataset.creatorPreview!==undefined
const measurementPage=!driveOnly&&!stage&&(collect||preview&&!excluded(query)&&!playtest&&!['drive','try','rooms','trial'].some(key=>query.has(key))&&location.protocol!=='file:')
export const track=startJourney({active:measurementPage,
  query,run:journey.run,platform:controlsUsed.platform,city:entryPlan.city,previous,headers,testing:stage?null:testing})
export const builderChecks=createChecks({active:measurementPage,platform:controlsUsed.platform,testing,trace:track})
builderChecks.choice(find('buildCheckPreference'))
const silent=()=>{}
export const sharingLoop=escapeTest||stage?{payoff:silent,city:silent,describe:silent,dismiss:silent}:
  sharing(find,journey,(id,...args)=>share(id||here(),...args),entryPlan)
if(escapeTest)for(const id of ['shareHere','copyHere','guideMoment','invite','shareBuild'])find(id).style.display='none'
export async function api(url,body,editingKey,returnKey){
  if(stage)throw Error('Replay is offline.')
  if(playtest){
    if(url==='world')return {signed:false,places:[]}
    if(url==='event')return {ok:true}
    throw Error('This playtest keeps changes in this tab.')
  }
  if(location.protocol==="file:")throw Error("Community features require the hosted game")
  const init={headers:{...headers,'Content-Type':body instanceof Uint8Array?'application/zip':'application/json'},method:body?'POST':'GET',body:body instanceof Uint8Array?body:JSON.stringify(body),cache:'no-store',
    ...(url==='feedback'?{referrerPolicy:'origin',redirect:'error'}:{}),
    // The full reference bundle can take longer than a small API reply to
    // arrive on mobile, even after a successful response header.
    signal:AbortSignal.timeout((url==='creator/core'&&!body)||/^creator\/(publish-city|renew)/.test(url)?60000:body instanceof Uint8Array?35000:8000)}
  // A restricted pilot can substitute an immutable signed-out GET for the
  // public catalog. This flag grants no access and never carries an ID.
  if(driveOnly&&query.get('drive')==='existing'&&url.startsWith('creator/'))
    init.headers['X-BR-Readback']='1'
  if(url==='creator/activity'&&!body){
    // Public, coarse map decoration. Send no reference, visitor or draft.
    init.headers={}
    init.credentials='omit'
    init.referrerPolicy='no-referrer'
    init.redirect='error'
  }
  if(url==='creator/delivery'||returnKey!==undefined){
    if(location.protocol!=='https:'||url!=='creator/delivery'||!body||editingKey||
       typeof returnKey!=='string'||!/^brr_[a-f0-9]{64}$/.test(returnKey))throw Error('Use the saved kit in the original browser.')
    init.headers.Authorization='Bearer '+returnKey
    init.redirect='error'
    init.referrerPolicy='no-referrer'
    init.signal=AbortSignal.timeout(16000)
  }
  if(editingKey){
    if(!/^creator\/(publish|publish-city|notice|rollback|history)(\?id=p-[a-f0-9]{32})?$/.test(url)||
      !/^[a-f0-9]{64}$/.test(editingKey))throw Error('This editing key cannot be used here.')
    init.headers['X-BR-Edit']=editingKey
    if(/^creator\/(publish|rollback)/.test(url))init.headers['X-BR-Rights']='confirmed'
    init.redirect='error'
    init.referrerPolicy='no-referrer'
  }
  if(url==='play/commit')return keepaliveFetch('/api/'+url,init,readReply)
  return readReply(await fetch('/api/'+url,init))
}
async function readReply(res){
  if(!res.headers.get('content-type')?.includes('application/json')){
    const error=Error('Community service offline')
    if(res.status===401||res.status===403)error.status=res.status
    throw error
  }
  const data=await res.json()
  if(!res.ok)throw Object.assign(Error(data.error||'Try again later.'),{status:res.status})
  return data
}
export function event(kind,area=''){
  if(driveOnly)return Promise.resolve()
  if(testing.active){
    // Keep daily rewards working for signed-in testers. The Worker
    // validates and applies them without writing an activity event.
    if(!playtest&&['ready','drive','roof','interior'].includes(kind))return api('event',{kind,area}).then(data=>{
      if(data.profile&&world.profile&&world.profile.xp<data.profile.xp)world.profile.xp=data.profile.xp
    }).catch(()=>{})
    return Promise.resolve()
  }
  if(playtest||excluded(query)||isProduction(location.origin)&&!collect)return Promise.resolve()
  if(['health_error','health_rejection','health_stopped','health_gpu'].includes(kind))track('error',{stage:'game',reason:'failed'})
  if(kind==='first_move')track('move')
  if(kind==='help'||kind==='signin'||kind==='upload')track(kind)
  if(kind==='failed_load'||kind==='invalid')track('error',{stage:kind==='invalid'?'upload':'load',reason:'failed'})
  const data={kind,area}
  if(!area&&activityKinds.includes(kind)){
    data.platform=controlsUsed.platform
    data.input=controlsUsed.input
  }
  return api('event',data).then(data=>{
  if(data.profile&&world.profile&&world.profile.xp<data.profile.xp){
    world.profile.xp=data.profile.xp
    if(find('playerCard').open)find('identity').textContent='@'+world.profile.handle+' · '+data.profile.xp+' XP'
  }
}).catch(()=>{})}
export const placeId=(unit)=>unit?.wholeBlock?'ebba':unit?.cityReach?unit.id:'core'
let pending,dress,playable,spawnHere,nearby,here=()=> 'core'
const getColor=()=>find('badgeColor').value
function profile(show=false){
  const p=world.profile
  find('identity').textContent=p?'@'+p.handle+' · '+p.xp+' XP':world.signed?'Create your player':'Play as a guest'
  find('linked').hidden=!world.signed
  find('accountName').textContent=world.account||''
  dress(p,world.signed&&show)
  find('savePlayer').textContent=p?'Save changes':pending?'Save player to continue':'Save player'
  find('register').hidden=!world.signed
  find('signin').hidden=!!world.signed
  find('playNow').hidden=!pending&&!playable
  find('submitPlace').hidden=!pending||!p
  find('shareBuild').hidden=!!pending
  if(p){
    find('badgeColor').value=p.color
    find('handle').value=p.handle
  }
  find('profileCopy').textContent=pending?pending.label+' is a private preview. '+(world.signed?(p?'Publish to add it to the shared map under your handle.':'Save your player, then publish the block for everyone.'):'Sign in to save your player, then publish this block.'):(p?'Your cash, karma and two gear slots are saved. Drag the player to turn.':world.signed?'Choose a handle to save cash, karma and both gear slots and publish areas.':'Guests can play freely. Sign in and create a player to keep cash, karma and gear across visits.')
}
function openProfile(){
  profile(true)
  find('profileState').textContent=''
  find('shareBuild').onclick=e=>share(here(),e.currentTarget)
  if(!find('playerCard').open)find('playerCard').showModal()
}
async function saveDraft(value){
  const db=await new Promise((resolve,reject)=>{
    const req=indexedDB.open('junction.draft',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('upload')
    req.onerror=()=>reject(req.error);req.onsuccess=()=>resolve(req.result)
  })
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('upload','readwrite'),store=tx.objectStore('upload')
    const r=value===undefined?store.get('draft'):value?store.put(value,'draft'):store.delete('draft')
    tx.oncomplete=()=>{db.close();resolve(r.result)}
    tx.onabort=()=>reject(tx.error)
  })
}
export async function offerSubmission(unit,bytes){
  if(location.protocol==="file:")return
  playable=unit
  pending={id:unit.id,label:unit.label,bytes,time:Date.now(),account:world.account||null}
  saveDraft(pending).catch(()=>{})
  event('preview',unit.id)
  openProfile()
  await nearby?.(unit)
}
export async function share(id,button,source,moment='',copy=false){
  if(escapeTest)return 'cancelled'
  source=source||({invite:'map',shareBuild:'player',shareHere:'guide'}[button.id]||'guide')
  if(world.currentBuild&&!moment&&!world.currentBuild.draft&&button?.id!=='invite')return sharePlace(world.currentBuild,copy,source,true)
  track('share',{source})
  if(!stockholmStop(id)&&!findStop(id)&&!shared(id)&&!['core','ebba'].includes(id))id='core'
  const title=stockholmStop(id)?.label||findStop(id)?.label||streets.find(u=>u.id===id)?.label||({core:'Malmö Central',ebba:'Ebbas hus'}[id]||'Malmö')
  const outcome=await handoff({origin:location.origin,area:id,title,source,moment,copy,autoCopy:!['guide','interaction'].includes(source),nav:navigator,
    manual:url=>window.prompt('Copy the link to '+title,url),
    track(stage,token,origin,key){
      journey.link(stage,token,origin,key)
      if(stage==='tap'){event('share_tap',id);event('invite_'+origin,id)}
      else event(stage==='returned'?'shared':'copied',id)
    }})
  track(outcome,{source})
  if(['map','player','published'].includes(source)&&outcome==='copied'){
    const original=button.textContent
    button.textContent='Link copied'
    setTimeout(()=>{if(button.textContent==='Link copied')button.textContent=original},1800)
  }
  return outcome
}
export const shareAfterKnockout=button=>share(here(),button,'knockout')
export function bindCommunity(player){
  dress=locker(player)
  here=()=>inStockholm(player.x,player.z)?nearestStop(player.x,player.z).id:
    malmoStops.find(({spawn:[x,z]})=>(player.x-x)**2+(player.z-z)**2<72**2)?.id||placeId(installedStreet(player.x,player.z))
  find('profileButton').onclick=openProfile
  find('playNow').onclick=()=>{
    find('playerCard').close()
    find('guide').close()
    if(playable?.loaded){
      event('spawn',playable.id)
      if(installedStreet(player.x,player.z)!==playable)spawnHere(false,playable.center)
    }
  }
  find('closeCard').onclick=()=>find('playerCard').close()
  find('signin').onclick=async e=>{
    e.preventDefault()
    event('signin')
    try{
      if(pending)await saveDraft({...pending,time:Date.now()})
      window.top.location.href=find('signin').href
    }catch{find('profileState').textContent='Allow browser storage to carry your file through sign-in.'}
  }
  find('register').onsubmit=async e=>{
    e.preventDefault()
    try{
      world.profile=await api('profile',{handle:find('handle').value.trim().replace(/^@/,''),color:getColor()})
      world.onEnrolled?.()
      profile(true)
      if(pending)find('playNow').scrollIntoView({block:'nearest'})
      find('profileState').textContent=pending?'Player saved. Tap Publish to add '+pending.label+' to the map.':'Profile saved'
    }catch(e){find('profileState').textContent=e.message}
  }
  find('submitPlace').onclick=async e=>{
    const button=e.currentTarget
    button.disabled=true
    try{
      const {id,bytes,label}=pending
      const result=await api('submit?id='+encodeURIComponent(id),bytes)
      world.profile=result.profile
      world.places.unshift({id,label,status:'unverified',handle:world.profile.handle})
      pending=null
      saveDraft(null).catch(()=>{})
      profile();find('playNow').scrollIntoView({block:'nearest'});find('profileCopy').textContent=label+' is live · Awaiting verification'
      find('shareBuild').onclick=e=>share(id,e.currentTarget,"published")
      find('profileState').textContent='Published · Invite a friend'
    }catch(e){find('profileState').textContent=e.message}
    finally{button.disabled=false}
  }
  find('shareBuild').onclick=e=>share(here(),e.currentTarget)
  // Capture before the existing touch release handler creates a click.
  // The existing controls report uses only broad platform and input categories.
  const observe=method=>{if(controlsUsed.observe(method))event('input_used')}
  window.addEventListener('pointerdown',e=>observe(e.pointerType),{capture:true,passive:true})
  window.addEventListener('keydown',e=>{
    if(!e.repeat&&!e.isComposing&&!e.ctrlKey&&!e.metaKey&&!e.altKey)observe('keyboard')
  },true)
  find('playerCard').addEventListener('close',()=>find('profileState').textContent='')
  event('visit')
  if(query.get('via')==='friend'){
    const from=query.get('from'),area=query.get('area')||'core'
    event('referral',area)
    if(['map','roof','player','published','guide','find','interaction','escape','knockout'].includes(from))event('arrival_'+from,area)
    const clean=new URL(location.href)
    clean.searchParams.delete('via');clean.searchParams.delete('from');clean.searchParams.delete('ref')
    history.replaceState(history.state,'',clean)
  }
  return api('world').then(data=>{
    if(data.admin)testing.block()
    Object.assign(world,data);profile()
  }).catch(()=>{find('profileButton').textContent='Profile offline'})
}
export async function populateShared(resolve,addStreet,enter,notify){
  spawnHere=enter
  const requested=query.has('moment')?entryPlan.area:query.get('area')
  const post=streets.find(u=>u.id===postal)
  async function attach(unit,bytes){
    const {scene,barriers}=await unit.loadReach(bytes)
    if(bytes===bundled){
      scene.userData.bundledNeptuni=true
      barriers.push(...stockProps(scene),...examplePromenade())
    }
    addStreet(unit,scene,null,barriers)
  }
  if(!world.stockDisabled&&!world.places.some(p=>p.id===postal)){
    try{
      await attach(post,bundled)
      world.places.push({id:postal,status:'verified',label:'Neptunigatan'})
    }catch{
      event('failed_load',postal)
      notify('Neptunigatan unavailable · Explore Malmö C',4500)
    }
  }
  let landing=findStop(requested)?.spawn||null
  if(!landing)landing=requested==='ebba'?streets.find(u=>u.wholeBlock)?.center:requested===postal&&post.loaded?post.center:requested==='core'?[-6,10]:null
  const draft=(!requested||query.has('resume'))?await saveDraft().catch(()=>null):null
  if(draft&&(!draft.account||draft.account===world.account)&&!shared(draft.id)&&Date.now()-draft.time<86400000){
    try{
      const u=await resolve(draft.id)
      await attach(u,draft.bytes);landing=u.center
      pending=draft;playable=u
      if(query.has('resume')){
        openProfile()
        const clean=new URL(location.href);clean.searchParams.delete('resume')
        history.replaceState(history.state,'',clean)
      }
      else notify('Private preview · Publish from My player',4500)
    }catch{notify('Reattach your package to try again.',4500)}
  }
  if(draft&&(shared(draft.id)||Date.now()-draft.time>=86400000))saveDraft(null).catch(()=>{})
  for(const p of world.places){
    if(p.status==='removed'||p.id===postal&&post.loaded)continue
    if(p.id!==requested&&p.id!==postal&&p.id!=='MMA-RUNDELEN'&&!riverfront(p.id))continue
    try{
      const u=await resolve(p.id)
      const res=await fetch('/api/file?id='+encodeURIComponent(p.id),{signal:AbortSignal.timeout(20000)})
      if(!res.ok)throw Error()
      await attach(u,new Uint8Array(await res.arrayBuffer()))
      if(requested===p.id)landing=u.center
    }catch{event('failed_load',p.id);notify('Could not open '+p.label,4500)}
  }
  nearby=async unit=>{
    const room=Math.min(3,7-streets.filter(a=>a.world&&a.loaded).length)
    if(room<=0)return
    for(const {id} of (resolve.neighbors?.(unit,world.places)||[]).slice(0,room)){
      try{
        const u=await resolve(id)
        if(!u||u.loaded)continue
        const res=await fetch('/api/file?id='+encodeURIComponent(id),{signal:AbortSignal.timeout(6000)})
        if(!res.ok)throw Error()
        await attach(u,new Uint8Array(await res.arrayBuffer()))
      }catch{event('failed_load',id)}
    }
  }
  if(world.places.some(p=>p.id!==postal&&!riverfront(p.id)))await nearby(landing?installedStreet(...landing):null)
  if(landing){enter(false,landing);event('spawn',requested||draft?.id)}
  else if(query.has('resume')&&!requested)openProfile()
  else if(requested&&!stockholmStop(requested))notify('Area unavailable · Explore Malmö C',3500)
  event('ready')
}
export const listShared=()=>world.places.filter(p=>p.status!=='removed'&&p.id!==postal)
