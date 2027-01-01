// Named, game-owned controls only. These observers never read text, value,
// currentSrc, links, files, focus targets, storage, screenshots or input keys.
const offers={
  help:'help',globe:'map',guideMap:'map',knockoutCity:'map',moveStick:'move',walkHint:'move',lookStick:'look',
  primaryHint:'interact',alternateHint:'interact',aimCue:'aim',targetCorners:'shoot',
  cityDownload:'kit',kitButton:'kit',downloadAgain:'kit',uploadBuild:'upload',uploadFinished:'upload',cityBlock:'select',cityDistrict:'select',
  shareHere:'share',shareBuild:'share',knockoutShare:'share',invite:'share',copyHere:'share',
  guideFeedback:'feedback',guideFeature:'feedback',knockoutFeedback:'feedback',knockoutFeature:'feedback',
  retryPreview:'preview',reserveCity:'reserve',publishBuild:'publish',siteSearch:'search',trailer:'trailer'
}
const dialogs=['guide','builderInfo','previewMap','creatorMap','picker','buildPanel','playerCard','feedbackDialog','knockout','loadingScreen']
const dialogue=screen=>['feedback','account','build','redacted','knockout','help'].includes(screen)
const normal=(n,d)=>Math.min(1000,Math.max(0,Math.round(1000*n/d)))
export function observeInterface(track,{draft=false,win=window,doc=document}={}){
  const id=k=>doc.getElementById(k)
  const abort=new AbortController(),contacts=new Map(),seen=new Set()
  let screen='',scale='none',zoom=0,last='',video=false,scanDue=false,closed=false,prompt=''
  function getScreen(){
    if(id('feedbackDialog')?.open)return 'feedback'
    if(id('playerCard')?.open)return 'account'
    if(id('buildPanel')?.open)return 'build'
    if(id('guide')?.open||id('builderInfo')?.open)return 'help'
    if(id('previewMap')?.open||id('creatorMap')?.open||id('picker')?.hidden===false)return 'map'
    if(id('knockout')?.open)return 'knockout'
    if(id('loadingScreen')?.hidden===false)return 'loading'
    if(video)return 'trailer'
    const dialog=doc.querySelector?.('dialog[open]')
    return dialog?'redacted':draft?'preview':'game'
  }
  function refresh(){
    if(closed)return
    const next=getScreen()
    if(next!==screen){
      if(screen==='map'&&next!=='map'){zoom=0;scale='none'}
      screen=next
      contacts.clear()
    }
    const signature=screen+zoom+scale
    if(signature===last)return
    last=signature
    track('screen',{screen,zoom,scale})
    schedule()
  }
  // Read only the presence and viewport intersection of predefined controls.
  // Rendered and eligible do not imply attention, recognition or intent.
  const candidates=new Set()
  function scan(){
    scanDue=false
    if(closed||doc.hidden)return
    for(const el of candidates){
      const key=el.id
      if(!el.isConnected||el.hidden||el.disabled)continue
      const dialog=el.closest('dialog')
      if(dialog&&!dialog.open||!dialog&&screen!=='game'&&screen!=='preview')continue
      if(dialog&&dialog!==id(({build:'buildPanel',map:'creatorMap',help:'guide',knockout:'knockout'})[screen]))continue
      if((key==='moveStick'||key==='lookStick'||key==='aimCue')&&!el.classList.contains('shown'))continue
      if(el.checkVisibility&&!el.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue
      const steer=key==='lookStick'&&['drive','split'].includes(id('touchGuides')?.dataset.mode)
      show(steer?'steer':offers[key])
      if(key==='primaryHint')show(prompt)
      if(key==='lookStick'&&id('moveStick')?.classList.contains('shown'))show('dual')
    }
  }
  function show(feature){
    if(!feature||seen.has(feature))return
    seen.add(feature)
    track('feature',{feature,stage:'eligible',reason:'none'})
    track('feature',{feature,stage:'shown',reason:'none'})
  }
  function schedule(){
    if(!closed&&!scanDue){
      scanDue=true
      win.setTimeout(scan,120)
    }
  }
  const io=win.IntersectionObserver&&new win.IntersectionObserver(entries=>{
    for(const e of entries){
      if(e.isIntersecting&&e.intersectionRatio>=.35)candidates.add(e.target)
      else candidates.delete(e.target)
    }
    schedule()
  },{threshold:[.35]})
  const watched=new Set()
  function watch(){
    if(!io||closed)return
    for(const el of watched)if(!el.isConnected){watched.delete(el);candidates.delete(el);io.unobserve(el)}
    for(const key of Object.keys(offers)){
      const el=id(key)
      if(!el||watched.has(el))continue
      watched.add(el);io.observe(el)
    }
  }
  const attrs=win.MutationObserver&&new win.MutationObserver(()=>{refresh();schedule()})
  for(const key of [...dialogs,'touchGuides','moveStick','lookStick','primaryHint','alternateHint','aimCue','targetCorners']){
    const el=id(key)
    if(el)attrs?.observe(el,{attributes:true,attributeFilter:['hidden','open','disabled','data-mode','class']})
  }
  const dynamic=win.MutationObserver&&new win.MutationObserver(()=>{watch();schedule()})
  for(const key of ['sheetContent','buildCommands']){
    const el=id(key)
    if(el)dynamic?.observe(el,{childList:true,subtree:true})
  }
  watch()
  refresh()
  function point(e,phase){
    const key=e.pointerId
    let c=contacts.get(key)
    if(phase==='down'){
      if(!e.isTrusted||contacts.size>=3||dialogue(screen)||!['touch','pen','mouse'].includes(e.pointerType))return
      if(!e.target?.closest?.('#atlasMap')||e.target.closest('form,input,textarea,select,a,[contenteditable]'))return
      c={id:[1,2,3].find(i=>![...contacts.values()].some(o=>o.id===i)),next:0}
      contacts.set(key,c)
    }
    if(!c)return
    if(phase==='move'&&e.timeStamp<c.next)return
    if(phase==='move')c.next=e.timeStamp+115
    if(phase==='up'||phase==='cancel')contacts.delete(key)
    track('point',{id:c.id,phase,role:'map',x:normal(e.clientX,win.innerWidth),y:normal(e.clientY,win.innerHeight)})
  }
  const bind=(name,fn)=>doc.addEventListener(name,fn,{passive:true,capture:true,signal:abort.signal})
  for(const phase of ['down','up','move','cancel'])bind('pointer'+phase,e=>point(e,phase))
  bind('focusin',e=>{
    if(screen==='map'&&e.isTrusted&&e.target===id('findAddress'))
      track('feature',{feature:'search',stage:'attempt',reason:'none'})
  })
  // Only designated, same-page trailer controls. No iframe or external media
  // inspection. This release may have no trailer placement at all.
  for(const type of ['play','playing','ended','error','pause'])bind(type,e=>{
    if(!e.target?.matches?.('video#trailer[data-br-trailer]'))return
    video=type==='play'||type==='playing'
    refresh()
    track('feature',{feature:'trailer',stage:type==='play'?'attempt':type==='playing'?'success':
      type==='error'?'failure':'exit',reason:type==='error'?'failed':type==='ended'?'ended':'none'})
  })
  return {
    hideScene:()=>screen!=='game'&&screen!=='knockout',
    change(kind,fields){
      if(kind==='focus'){
        prompt=({board:'drive',shoot:'shoot',break:'damage',aim:'aim'})[fields?.verb]||''
        if(prompt&&!seen.has(prompt))schedule()
      }
      if((kind==='select'||kind==='resize'||kind==='kit_start')&&fields?.scale){
        scale=fields.scale;refresh()
      }else if(kind==='map'||kind==='map_exit'||kind==='menu'||kind==='help')refresh()
    },
    zoom(z){if(z!==zoom){zoom=z;refresh()}},
    close(){closed=true;abort.abort();io?.disconnect();attrs?.disconnect();dynamic?.disconnect();contacts.clear();candidates.clear()}
  }
}
