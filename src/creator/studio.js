import {api,event} from '../community.js'
import {world} from '../shared.js'
import {pinChoices,selectionLabel} from './picker.js'
import {regionalReference,extractReference,clipped} from './reference.js'
import {chart,globe,lookup,referenceMap} from './chart.js'
import {evidence,evidenceCounts} from './evidence.js'
import {viewerSnapshot,makeKit,engines,collectMap,nearbyPlaces,pinPlan,footprint,effort} from './kit.js'
import {kitNames} from './brief.js'
import {template} from './examples.js'
const guestPreview=()=>document.body.hasAttribute?.('data-creator-preview')
import {call,listPlaces,pack,route,drafts,conflictOf,draftId,sharePlace,readBuild} from './store.js'
import {modes,selectionKey,siteFor,permittedSize,mDist,precision,intersectsPlace} from './site.js'
import {maxBytes,checkPackage} from './contract.js'
const el=id=>document.getElementById(id)
const node=(host,tag,label='',className='')=>{
  const n=document.createElement(tag)
  n.textContent=label;n.className=className;host.append(n);return n
}
const btn=(host,text,fn,cls='')=>{
  const b=node(host,'button',text,cls)
  b.type='button';b.onclick=async()=>{
    if(b.disabled)return
    b.disabled=true
    try{await fn(b)}catch(e){issue(e.message||'Try again.')}finally{b.disabled=false}
  }
  return b
}
const title=(type,value)=>{el(type).textContent=value}
const when=t=>new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(t)
const coord=([lon,lat])=>lat.toFixed(7)+', '+lon.toFixed(7)
const short=(pkg)=>pkg.detail==='approximate'?'Approximate layout':'Mapped layout'
const restricted=(r,msg)=>{r.hidden=!msg;r.textContent=msg||'';r.classList.toggle('br-warn',!!msg)}
function issue(text){
  if(el('buildPanel').open)restricted(el('buildFeedback'),text)
  else restricted(el('siteNote'),text)
}
const body=()=>el('buildBody')
const paragraph=(text,cls)=>node(body(),'p',text,cls)
const row=(name,value)=>{
  const div=node(body(),'div','','br-split')
  node(div,'span',name);node(div,'strong',String(value))
}
const command=(text,fn,primary=false)=>btn(el('buildCommands'),text,fn,primary?'br-primary':'')
let panelId=0
function panel(label,heading){
  panelId++
  title('buildTag',label);title('buildTitle',heading)
  body().replaceChildren()
  el('buildCommands').replaceChildren()
  restricted(el('buildFeedback'))
  if(!el('buildPanel').open)el('buildPanel').showModal()
  el('buildPanel').scrollTop=0
}
function closePanel(){el('buildPanel').close()}
function feedback(text){
  const n=el('buildFeedback')
  n.hidden=false;n.textContent=text;n.classList.remove('br-warn')
}
const download=(file,mime,contents)=>{
  const anchor=node(document.body,'a')
  const url=anchor.href=URL.createObjectURL(new Blob([contents],{type:mime}))
  anchor.download=file;anchor.click();anchor.remove()
  setTimeout(()=>URL.revokeObjectURL(url),40000)
}
const jump=(id,draft)=>location.assign(route(id,draft))
const startKey=s=>'kit/'+selectionKey(s)
function repairText(draft){
  const s=draft.selection
  return 'Repair my Base Reality package at '+(s?selectionKey(s):'the site in the original kit')+'. The checker reports “'+
    draft.error+'”. '+(draft.edit&&draft.conflict?'I am supplying the latest update kit for this same place. Apply only my intended changes to its current work.json. Preserve the new update.id and update.revision, footprint and connections. ':
      draft.conflict?'I am supplying a fresh kit for a different location. Rebase only the proposed addition onto its exact boundary and fixed connections. ':
      'Use the original kit and uploaded file. Fix the cited fault only. ')+
    'Preserve protected buildings, streets, entrances, existing gameplay and unaffected targets. Run node finish.mjs work.json and return one checked .br.json file using the regional filename in START.md.'
}
function fileChooser(known){
  const input=el('creatorFile')
  input.value=''
  input.onchange=()=>{if(input.files?.[0])upload(input.files[0],known).catch(e=>issue(e.message))}
  input.click()
}
async function archive(item){
  try{await drafts('put',item)}
  catch{throw Error('Local storage is unavailable. Keep the original file and allow browser storage to test this build.')}
}
async function correction(d,error,conflict){
  d.error=error;d.conflict=!!conflict
  await archive(d)
  const stale=d.edit&&conflict
  panel('Draft saved on this device',stale?'Start from the latest version':conflict?'This spot is built':'One repair needed')
  paragraph(error,'br-box br-warn')
  paragraph(stale?'Open your place and get a new update kit. Send that kit to your assistant with this file and the repair request. The original link stays the same.':conflict?'The accepted build keeps this location. You can still recover your file and choose a new site.':'Return the original file to your assistant with this repair request.')
  const prompt=node(body(),'textarea')
  prompt.readOnly=true;prompt.value=repairText(d);prompt.setAttribute('aria-label','Targeted repair prompt')
  command('Copy repair prompt',async()=>{
    try{await navigator.clipboard.writeText(prompt.value);feedback('Repair prompt copied.')}
    catch{prompt.focus();prompt.select();feedback('Select Copy on your device.')}
  },true)
  if(stale)command('Open current version',()=>jump(d.edit))
  else if(conflict)command('Pick another place',()=>{closePanel();openStudio()})
  else command('Upload repaired package',()=>fileChooser(d))
  command('Download original file',()=>download('saved.br.json','application/json',d.raw))
}
async function upload(file,known){
  panel('Package check','Checking your build…')
  if(file.size>maxBytes){
    paragraph('This file is '+Math.ceil(file.size/1024)+' KiB. Ask for the finished .br.json file, at most '+maxBytes/1024+' KiB. Keep the original on your device.','br-box br-warn')
    command('Choose a smaller file',()=>fileChooser(known),true)
    return
  }
  const raw=await file.text()
  const draft={id:crypto.randomUUID(),date:Date.now(),name:file.name,raw,selection:known?.selection,trial:!!known?.trial}
  await archive(draft)
  let pkg,site
  try{pkg=JSON.parse(raw)}
  catch{return correction(draft,'Invalid JSON. Return the single .br.json file without Markdown, comments or code.')}
  const category=pkg?.selection?.kind==='interior'?'interior':'area'
  if(!draft.trial)call('upload',{category}).catch(()=>{})
  let directory,atlas
  try{[atlas,directory]=await Promise.all([pack('registry'),listPlaces()])}
  catch(e){draft.pending=true;await archive(draft);paragraph('Saved on this device. The map is unavailable.');command('Retry',()=>upload(file,known),true);return}
  try{
    site=siteFor(atlas,pkg.selection)
    draft.name=typeof pkg.name==='string'?pkg.name.slice(0,48):draft.name
    draft.selection=site.selection
    if(known?.selection&&selectionKey(site.selection)!==selectionKey(known.selection))throw Error('This repair changes the original site. Use its saved selection.')
    const checked=checkPackage(pkg,site)
    Object.assign(draft,{package:checked.package,stats:checked.stats,repairs:checked.repairs})
  }catch(e){return correction(draft,e.message)}
  const prior=await drafts('get',startKey(site.selection))
  const active=conflictOf(site,directory.places)
  if(active){
    if(draft.package.update?.id!==active.id||selectionKey(active.selection||{})!==selectionKey(site.selection)){
      const message=active.own?'You already have a place here. Use Update from your shared place to keep its original link.':(guestPreview()?'The preview map already contains ':'The map already contains ')+active.name+'.'
      return correction(draft,message,true)
    }
    draft.edit=active.id;draft.revision=draft.package.update.revision
    if(active.rev!==draft.revision)return correction(draft,'This file edits v'+draft.revision+'. The map now has v'+active.rev+'.',true)
  }
  if(draft.package.update&&!draft.edit)return correction(draft,'This update no longer has the original connection. Open your live place to get its current kit.',true)
  draft.until=prior?.until||null
  draft.evidence=prior?.evidence
  await archive(draft)
  jump(draft.id,true)
}
function busy(label){
  const target=el('buildCommands').querySelector('.br-primary')
  if(target)target.textContent=label
}
async function publish(d){
  if(!world.signed){
    panel('Publish','Keep your build on the map')
    paragraph('You can keep playing as a guest. Sign in with ChatGPT to publish under your own public handle.')
    const login=node(el('buildCommands'),'a','Sign in to publish','br-primary')
    login.href='/signin-with-chatgpt?return_to='+encodeURIComponent(route(d.id,true,'&publish=1'))
    login.target='_top'
    command('Back to preview',closePanel)
    return
  }
  if(!world.profile){
    panel('Publish','Choose your public handle')
    paragraph('Your handle appears on the map and on the link you share. Your email stays private.')
    const label=node(body(),'label','Creator handle');label.htmlFor='publicHandle'
    const handle=node(body(),'input')
    handle.id='publicHandle';handle.placeholder='3–20 letters, numbers or _';handle.autocomplete='nickname';handle.maxLength=21
    command('Save handle',async()=>{
      world.profile=await api('profile',{handle:handle.value.trim().replace(/^@/,''),color:'mint'})
      review(d)
    },true)
    command('Keep playing',closePanel)
    return
  }
  const data={package:d.package,revision:d.revision}
  busy('Checking current map…')
  try{
    const answer=await call('publish',data,d.edit)
    d.shared=answer.id;d.sharedRev=answer.rev
    await archive(d).catch(()=>{})
    location.replace(route(answer.id,false,'&saved=1'))
  }catch(e){
    busy(d.edit?'Publish update':'Publish')
    if(/Already built|another place|newer version|Update refused/.test(e.message))await correction(d,e.message,true)
    else issue(e.message+' Your draft is saved.')
  }
}
function review(d){
  panel('Private preview · '+modes[d.selection.kind],d.name)
  const {stats:s,package:p}=d
  paragraph(short(p)+(d.edit?' · Update v'+(d.revision+1):'')+' · '+p.credit)
  paragraph('Checks cover the package and playable routes. Visual resemblance needs your review.'+
    (d.evidence?'\nLast kit on this device · '+d.evidence:
     p.detail==='approximate'?' Look for inferred geometry, heights and finishes.':''),'br-box')
  if(d.repairs.length)paragraph('Fixed and re-tested\n'+d.repairs.join('\n'),'br-box')
  row('Connected walking space',s.walkable+' m²')
  row('Interactive objects',s.actions)
  row('Checked joins',s.joins)
  row('Estimated triangles',s.triangles.toLocaleString())
  if(s.budget){
    const c=s.budget
    row('Structure and façades',c.architecture.toLocaleString())
    row('Street furniture',c.furniture.toLocaleString())
    row('Pedestrians · vehicles',c.actors.count+' · '+c.vehicles.count)
  }
  row('Package',Math.ceil(s.bytes/1024)+' KiB')
  if(d.until)row('Courtesy deadline',when(d.until))
  if(d.trial)paragraph('This example is saved on your device. Choose a location on the map to publish your own work.')
  else paragraph('Publishing adds this version to the shared '+(guestPreview()?'preview ':'')+'map immediately'+(world.profile?' under @'+world.profile.handle:'')+'. '+(guestPreview()?'The live game stays unchanged. ':'')+'Only upload work you have rights to share.')
  if(d.trial)command('Choose a location',()=>{closePanel();openStudio()},true)
  else if(d.shared)command('Open published build',()=>jump(d.shared),true)
  else command(d.edit?'Publish update':'Publish',()=>publish(d),true)
  command('Keep playing',closePanel)
  command('Upload another version',()=>fileChooser(d))
  command('Save checked package',()=>download(kitNames(p.name).package,'application/json',JSON.stringify(p)))
}
function listing(d){
  if(d.pending)return upload(new File([d.raw],d.name),d)
  if(d.error)return correction(d,d.error,d.conflict)
  if(d.shared)return jump(d.shared)
  jump(d.id,true)
}
async function showDrafts(){
  panel('This device','Your drafts')
  const all=await drafts()
  const items=all.filter(d=>!d.kit&&!d.shared).sort((a,b)=>b.date-a.date)
  if(!items.length)paragraph('Your checked builds and repair files will appear here. Drafts stay on this device after the 24-hour notice ends.')
  for(const d of items){
    const button=btn(body(),d.name,()=>listing(d),'br-item')
    node(button,'small',(d.error?'Needs repair':d.pending?'Retry check':'Preview')+' · '+when(d.date))
  }
  const kits=all.filter(d=>d.kit).sort((a,b)=>b.until-a.until)
  if(kits.length)paragraph('Downloaded kits')
  for(const d of kits){
    const button=btn(body(),d.name,()=>{closePanel();select(d.selection,d.name)},'br-item')
    node(button,'small',Date.now()<d.until?'Aim for '+when(d.until):'Notice expired')
  }
  command('Upload package',()=>fileChooser(),true)
}
async function sharedPlaces(){
  panel('Shared map','Places to play')
  const {places}=await listPlaces()
  model.live=places
  const items=places.filter(p=>!p.legacy)
  if(!items.length)paragraph('Published areas and interiors will appear here.')
  for(const q of items.sort((a,b)=>(b.own-a.own)||b.created-a.created)){
    const b=btn(body(),q.name,()=>{closePanel();showPlace(q)},'br-item')
    node(b,'small',(q.own?'Yours':q.by)+' · '+modes[q.kind]+' · '+short(q))
  }
}
function report(p){
  panel('Shared map','Report this build')
  paragraph(p.name+' · v'+p.rev+' · '+p.by)
  const select=node(body(),'select')
  select.setAttribute('aria-label','Report reason')
  for(const text of ['Obstruction','Misleading place','Inappropriate content','Performance','Rights or credit','Other'])node(select,'option',text)
  command('Send report',async()=>{
    await call('report',{rev:p.rev,reason:select.value},p.id)
    panel('Report sent','Thanks for flagging this')
    paragraph('Your report identifies the exact revision you played.')
    command('Keep playing',closePanel,true)
  },true)
  command('Cancel',closePanel)
}
async function historyOf(p){
  const {versions}=await call('history',null,p.id)
  panel('Keep the original link','Version history')
  for(const v of versions){
    if(v.rev===p.rev){row('Live · v'+v.rev,when(v.created));continue}
    const b=btn(body(),v.name,()=>{
      panel('Version history','Restore version '+v.rev+'?')
      paragraph('This rechecks the older version and puts it back on the same link. Your later versions will stay in the history.')
      command('Restore v'+v.rev,async()=>{
        await call('rollback',{revision:p.rev,to:v.rev},p.id)
        location.replace(route(p.id,false,'&saved=1'))
      },true)
      command('Cancel',()=>historyOf(p))
    },'br-item')
    node(b,'small','Restore v'+v.rev+' · '+when(v.created))
  }
  if(versions.length===1)paragraph('After your first update, you can restore any earlier valid version here.')
}
async function published(p,saved=false){
  panel(saved?'Published · v'+p.rev:modes[p.kind]+' · v'+p.rev,p.name)
  paragraph(p.by+' · '+short(p))
  paragraph(p.credit,'br-box')
  command('Share place',async()=>feedback(await sharePlace(p)),true)
  command('Copy link',async()=>feedback(await sharePlace(p,true)))
  if(p.own){
    command('Get update kit',async()=>setupKit((await pack('registry')),p.selection,p.name,p))
    command('Version history',()=>historyOf(p))
  }
  command('Report build',()=>report(p))
  command('Keep playing',closePanel)
}
function nearestName(site){
  if(site.kind!=='area')return site.label
  const radius=site.selection.size*.5
  const road=(regionalReference(site,undefined,radius)||extractReference(site,model.earth.extracts,radius))?.vectors.find(q=>q.width&&q.name&&q.points.some((v,i)=>i&&clipped(q.points[i-1],v,site.bounds)))
  if(road&&typeof road.name==='string'&&/^[\p{L} .0-9-]{2,48}$/u.test(road.name))return road.name
  const a=model.earth.places.filter(q=>mDist(site.mark,q.slice(1,3))<20000)
  a.sort((a,b)=>mDist(site.mark,a.slice(1,3))-mDist(site.mark,b.slice(1,3)))
  return a.length?a[0][0]:'New area · '+coord(site.mark)
}
const emptyAtlas={cities:{}},emptyEarth={regions:[],places:[],extracts:{}}
const freshPin=()=>({point:null,size:pinPlan.side})
const model={stage:'place',pin:freshPin(),site:null,name:'',notices:[],live:[],controller:null,
  get point(){return this.pin.point},set point(ll){this.pin.point=ll},
  get size(){return this.pin.size},set size(n){this.pin.size=n},
  atlas:emptyAtlas,earth:emptyEarth,lookup:lookup(emptyAtlas,[]),pending:false,problem:'',ready:false}
function resetStep(stage){
  Object.assign(model,{stage,site:null,mode:null,proposal:null,published:null,name:'',notice:'',items:[],request:null})
}
function clearPin(){
  resetStep('place')
  model.point=null;model.size=pinPlan.side
  render()
}
function selectionAt({ll,row,place,drag=false}){
  el('findResults').hidden=true
  if(place&&model.ready&&!model.point&&!drag)return showPlace(place)
  const [x,y]=row?.ll||ll
  if(!Number.isFinite(x+y)||Math.abs(x)>180||Math.abs(y)>85.05)return issue('Choose a point within the street map, up to 85.05° north or south.')
  resetStep('pin')
  model.point=[precision(x),precision(y)]
  if(!drag)model.controller.frame(model.point,model.size*1.65)
  render()
}
function adjustPin(){
  resetStep('pin')
  model.controller.frame(model.point,model.size*1.65)
  render()
}
function confirmPin(){
  resetStep('choose')
  render()
}
function select(selection,name,refocus=true){
  if(!model.ready)return issue('Retry the playable map check before selecting this location.')
  try{
    const site=siteFor(model.atlas,selection)
    const conflict=conflictOf(site,model.live)
    if(conflict){
      if(!conflict.legacy)return showPlace(conflict)
      return issue('An existing build covers this site. Choose another location.')
    }
    resetStep('ready')
    model.site=site;model.name=name||nearestName(site);model.mode=site.kind
    if(site.kind==='area')model.size=site.selection.size
    if(refocus){
      model.point=site.kind==='extension'?site.source[0].lonLat.map(precision):site.mark
      frameSite(site)
    }
    render()
  }catch(e){issue(e.message)}
}
function frameSite(site){
  const [l,t,r,b]=site.bounds
  model.controller.frame(site.mark,Math.max(34,1.55*Math.hypot(r-l,b-t)))
}
function showPlace(q){
  if(!model.ready)return issue('Retry the playable map check to view this place.')
  const site=siteFor(model.atlas,q.selection)
  resetStep('published')
  Object.assign(model,{point:null,site,published:q,mode:site.kind,name:q.name})
  frameSite(site)
  render()
}
function showCandidate(item){
  model.proposal=item.site
  model.name=item.site.label
  model.distance=item.d
  frameSite(item.site)
  render()
}
function chooseType(mode){
  resetStep('review')
  model.mode=mode
  if(!model.ready){model.request=mode;render();return}
  const result=pinChoices(model.atlas,model.lookup.marks,model.live,model.point,model.size,mode)
  if(result.site)return select(result.site.selection,'',false)
  model.items=result.items||[]
  model.notice=result.message
  if(model.items.length)return showCandidate(model.items[0])
  render()
}
function render(){
  const {stage,mode,site,published:p,controller,notice,point,size,proposal,ready}=model
  const main=el('pinButton'),label=el('kitButton'),back=el('previousStep'),choices=el('creatorMap').querySelector('.br-modes')
  const picks=el('siteOptions'),actions=el('siteActions')
  picks.replaceChildren();actions.replaceChildren()
  choices.hidden=stage!=='choose'
  main.hidden=back.hidden=label.hidden=true
  label.disabled=!ready||!site
  label.querySelector('span').textContent=p?.own?'Get update kit':'Get Build Kit'
  el('pinCoords').hidden=!point
  title('pinCoords',point?coord(point):'')
  el('serviceState').hidden=ready
  el('retryServices').hidden=model.pending
  title('serviceMessage',model.pending?'Checking playable areas…':model.problem)
  const describe=(tag,name,info='')=>{
    title('siteType',tag);title('siteName',name);title('siteInfo',info);el('siteInfo').hidden=!info
  }
  const next=(text,fn)=>{main.hidden=false;main.textContent=text;main.onclick=fn}
  const previous=(text,fn)=>{back.hidden=false;back.textContent=text;back.onclick=fn}
  const sizeText=size+' × '+size+' m'+(size===pinPlan.side?' · '+effort:'')
  const move=()=>btn(actions,'Adjust pin',adjustPin)
  if(stage==='place'){
    describe('1 of 3 · Location','Drop a pin','Tap the map or search for a place. Drag the pin to adjust it. Teal dots mark street ends.')
    next('Place pin at centre',()=>selectionAt({ll:controller.center}))
  }else if(stage==='pin'){
    describe('1 of 3 · Location',sizeText,'Drag the pin to adjust the footprint.')
    for(const n of permittedSize){
      const size=btn(picks,n+' m',()=>{model.size=n;adjustPin()})
      size.setAttribute('aria-pressed',String(n===model.size))
    }
    previous('Clear',clearPin)
    if(model.returnView)btn(actions,'Show pin',adjustPin)
    next('Confirm pin',confirmPin)
  }else if(stage==='choose'){
    describe('2 of 3 · Build type','What will you build?')
    previous('Adjust pin',adjustPin)
  }else if(stage==='review'){
    previous('Change type',confirmPin)
    if(proposal){
      const kind=proposal.kind
      const [l,t,r,b]=proposal.bounds
      const distance=model.distance<.8?'At the pin':Math.round(model.distance)+' m from pin'
      const desc=kind==='extension'?selectionLabel(proposal)+' · '+distance+'\n'+(r-l)+' × '+(b-t)+' m · '+proposal.joins.length+' fixed joins along the orange edge':
        kind==='interior'?selectionLabel(proposal)+' · '+distance+'\nEntrance at '+coord(proposal.mark):
        'Surveyed 8 × 8 m outdoor space · '+distance+'. The surrounding playable area is protected.'
      describe('3 of 3 · '+modes[kind],proposal.label,desc)
      if(model.items.length>1)for(const item of model.items){
        const b=btn(actions,item.site.label,()=>showCandidate(item),'br-choice')
        node(b,'small',selectionLabel(item.site)+' · '+coord(item.mark.ll))
        b.setAttribute('aria-pressed',String(proposal===item.site))
      }
      const text={extension:'Use this edge',interior:'Confirm building',infill:'Use this space'}[kind]
      next(text,()=>select(proposal.selection,proposal.label,false))
    }else{
      describe('3 of 3 · '+modes[mode],ready?({extension:'No reachable edge',interior:'No eligible doorway',area:'Choose another footprint'})[mode]:'Checking this pin',sizeText)
      move()
    }
  }else if(stage==='published'){
    describe((p.sample?'Example':'Shared')+' · '+short(p),p.name,p.by+' · '+modes[mode]+' · v'+p.rev)
    previous('New pin',clearPin)
    next('Play this place',()=>jump(p.id))
    label.hidden=!p.own
  }else if(site){
    describe('3 of 3 · '+modes[mode],model.name,site.kind==='area'?footprint(site)+(size===pinPlan.side?' · '+effort:''):
      site.entry?'Confirmed entrance · '+coord(site.mark)+'\nKeep the exit, stairs and lift clear.':
      site.joins.length?selectionLabel(site)+' · '+site.joins.length+' fixed joins\n'+footprint(site):footprint(site))
    previous('Change type',confirmPin)
    label.hidden=false
  }
  const warning=site&&!p&&model.notices.find(q=>q.until>Date.now()&&intersectsPlace(site,q))
  restricted(el('siteNote'),notice||(warning?'Another builder started here. Their notice ends '+when(warning.until)+'. The first valid publication gets the spot.':''))
  controller?.invalidate()
  el('creatorMap').querySelector('.br-selection').scrollTop=0
}
function coordinates(){
  const [lon,lat]=model.point||model.controller.center
  panel('Location','Enter coordinates')
  function field(id,label,value){
    const l=node(body(),'label',label);l.htmlFor=id
    const input=node(body(),'input')
    input.id=id;input.autocomplete='off';input.value=value.toFixed(7)
    input.onfocus=()=>input.select()
    return input
  }
  const y=field('buildLat','Latitude (−85.05 to 85.05)',lat)
  const x=field('buildLon','Longitude (−180 to 180)',lon)
  const parse=input=>{const s=input.value.trim().replace('−','-').replace(',','.');return /^[+-]?\d+(\.\d+)?$/.test(s)?Number(s):NaN}
  command('Place pin',()=>{
    const ll=[parse(x),parse(y)]
    if(!ll.every(Number.isFinite)||Math.abs(ll[0])>180||Math.abs(ll[1])>85.05)return issue('Enter both coordinates in decimal degrees within the ranges above.')
    closePanel();selectionAt({ll})
  },true)
  command('Cancel',closePanel)
}
let loadingContext
const context=()=>loadingContext??=pack('context').catch(e=>{loadingContext=null;throw e})
// Catalog and publication checks stay in the build step. Browsing uses
// exactly the same public base, coordinates and viewport as the pin tool.
export async function prepareBrowse(){
  await Promise.allSettled([
    globe().then(v=>{model.earth=v}),
    pack('registry').then(v=>{if(v?.cities)model.atlas=v}),
    context().then(v=>{model.context=v})
  ])
}
export function drawBrowse(c,viewport,invalidate,settled){
  const {source,unavailable}=referenceMap(c,viewport,model,invalidate,settled)
  const title=unavailable?'Map unavailable · enter coordinates':source
  el('source').textContent=title
  const caption=el('browseCoverage')
  caption.hidden=title==='Natural Earth'
  caption.textContent=title+' · '
  el('naturalEarth').hidden=source!=='Natural Earth'
}
function showEvidence(host,e){
  const missing=e.status==='unavailable'
  host.replaceChildren()
  const label=node(host,'div','','br-reference-title')
  node(label,'strong','Included references')
  node(label,'span',missing?'Lookup failed':e.status==='installed'?'Game data':e.status==='doorway'?'Doorway':e.status==='layout only'?'Layout only':'Limited',missing?'br-missing':'')
  node(host,'div',evidenceCounts(e),'br-counts')
  for(const note of [e.approachWarning,e.densityWarning])if(note)node(host,'div',note,'br-box br-warn')
  node(host,'div',missing?'This does not mean the site is empty.':e.source,'br-source')
  node(host,'div','Aerial images · none supplied')
  node(host,'div','Heights · '+(e.heights.renderHints?e.heights.renderHints+' estimates, no measurements':'no measurements'))
  node(host,'div','Street-level photos · none verified')
  node(host,'div','Inferred · '+e.inferred,'br-inference')
  const more=node(host,'details')
  node(more,'summary','Sections and sources')
  node(more,'p','No confirmed street views in this kit. Spend the detail budget first where a licensed view can be verified. Use shared assets elsewhere.')
  for(const part of e.sections){
    const length=part.from?' · '+Math.round(Math.hypot(part.from[0]-part.to[0],part.from[1]-part.to[1]))+' m':''
    const section=node(more,'div',part.id+' · '+part.name+length,'br-subsection')
    const where=part.midpoint?part.midpoint[1]+', '+part.midpoint[0]+' · ':''
    node(section,'small',where+'Inferred finishes')
  }
  if(e.remainingSections)node(more,'div',e.remainingSections+' more in the source data · inferred finishes')
  node(more,'p',e.provenance+' '+e.license)
  node(more,'strong','Optional sources · coverage unchecked')
  for(const lead of e.leads){
    const a=node(more,'a',lead.title+' ↗')
    a.href=lead.url;a.target='_blank';a.rel='noopener noreferrer'
    node(more,'small',lead.license+' · '+lead.limits)
  }
}
async function setupKit(atlas,selection,name,edit,chosen=0){
  const site=siteFor(atlas,selection)
  panel(edit?'Update · v'+edit.rev:'Build Kit',name)
  paragraph(modes[site.kind]+' · '+coord(site.mark)+(site.kind==='area'?'\n'+footprint(site)+' · '+effort+' planned':''),'br-kit-place')
  const report=node(body(),'section','Checking references…')
  report.id='kitEvidence';report.setAttribute('aria-live','polite')
  const form=node(body(),'div')
  const label=node(form,'label','Location name')
  const input=node(form,'input')
  input.maxLength=48;input.value=name.slice(0,48);input.id='kitLocation';label.htmlFor=input.id
  const other=node(form,'label','Assistant')
  const engine=node(form,'select')
  other.htmlFor='kitEngine';engine.id=other.htmlFor
  for(const name of engines)node(engine,'option',name)
  engine.selectedIndex=chosen
  paragraph('The ZIP includes the offline game (about 9 MB). Give the ZIP to your assistant. Upload the one .br.json file it returns.','br-kit-note')
  const ownerPanel=panelId
  const prior=await drafts('get',startKey(selection)).catch(()=>null)
  if(panelId!==ownerPanel||!el('buildPanel').open)return
  paragraph(prior?(prior.until>Date.now()?'Aim to publish by '+when(prior.until)+' local time.':'Your 24-hour notice ended. Your draft is still safe.')+' Downloading again keeps the original deadline.':
    'Aim to publish within 24 hours. Others see a notice. The first valid publication gets the spot.','br-kit-note')
  const warning=model.notices.find(q=>q.until>Date.now()&&intersectsPlace(site,q))
  if(warning)paragraph('Someone else started here. Their notice ends '+when(warning.until)+'. You can still build here.','br-box br-warn')
  let running=false,reference
  async function create(acknowledge){
    if(running)return
    const id=panelId
    const present=()=>id===panelId&&el('buildPanel').open
    const primary=el('buildCommands').querySelector('.br-primary'),normal=primary.textContent
    running=true
    try{
      restricted(el('buildFeedback'))
      await prepare(acknowledge,present)
    }catch(e){
      if(present())issue((e.message||'The kit service did not respond.')+' Your location and footprint are unchanged.')
    }finally{
      primary.textContent=normal
      running=false
    }
  }
  async function prepare(acknowledge,present){
    const place=input.value.trim()
    if(!place||/[<>{}\n\r]|https?:|www\./i.test(place))return issue('Choose a short place name in plain text.')
    const selected=engine.value,current=edit?await readBuild(edit.id):null
    if(!present())return
    if(edit&&(!current.place.own||current.place.rev!==edit.rev))
      return issue('The published version changed. Reopen its link to get the latest kit.')
    const original=current?.pkg
    busy('Checking location…')
    const latest=await listPlaces().catch(()=>{throw Error('Shared build check unavailable. Retry this download.')})
    if(!present())return
    model.live=latest.places;model.notices=latest.notices
    const overlap=conflictOf(site,model.live,edit?.id)
    if(overlap)return issue('This location overlaps '+overlap.name+'. Choose another location.')
    // Recheck ownership/overlap at export, keep the exact survey just
    // shown. Raster availability never authorizes a join or an interior.
    const map={...reference,nearby:nearbyPlaces(site,model.live)}
    const core=await call('core')
    if(!present())return
    busy('Including the offline game…')
    const snapshot=await viewerSnapshot(core,n=>{if(present())busy('Offline game · '+n+'%')})
    if(!present())return
    busy('Preparing your kit…')
    const result=await call('notice',{selection,edit:edit?.id,acknowledge})
    if(!present())return
    if(result.warning){
      panel('Overlapping build','Another builder is here')
      paragraph('Their courtesy notice lasts until '+when(result.until)+' local time. Both of you may build. The first valid publication gets the spot.')
      command('Get kit anyway',()=>create(true),true)
      command('Pick another place',closePanel)
      return
    }
    const deadline=when(result.until)
    const zip=makeKit({site,atlas,core,snapshot,map,engine:selected,deadline,name:place,original,edit})
    const save=()=>download(kitNames(place).kit,'application/zip',zip)
    const audit=evidence(site,map)
    const range=audit.sections.length>1?'S1–'+audit.sections.at(-1).id:'S1'
    const note=audit.source+'. '+range+' · no verified street photos. Inferred in the starter · '+audit.inferred+'.'
    await drafts('put',{id:startKey(selection),evidence:note,selection,name:place,until:result.until,kit:true,edit:edit?.id,revision:edit?.rev}).catch(()=>{})
    if(!present())return
    save()
    panel('Build Kit · '+place,'Your kit is ready')
    paragraph('Attach only this ZIP in '+selected+'. START.md contains the brief. Upload “'+kitNames(place).package+'” here.')
    paragraph((zip.byteLength/1000000).toFixed(1)+' MB · Offline game included. The kit supports local desktop and touch checks.','br-kit-note')
    paragraph(result.until>result.now?'Aim to publish by '+deadline+' local time. The notice lasts 24 hours and gives everyone the same chance to publish first.':
      'Your original notice expired on '+deadline+'. Your draft is still available and you can still publish if the spot is free.','br-box')
    if(result.also)paragraph('Another builder has an overlapping notice until '+when(result.also)+'.','br-box br-warn')
    if(map.lookup==='unavailable')paragraph('Coordinates only · geometry lookup failed. Verify the layout independently. The starter is marked approximate.')
    else if(map.sparse)paragraph((map.remoteUnavailable?'Remote geometry unavailable. The kit contains a limited local extract. ':map.lookup==='installed'?'Only the existing side of this join is surveyed. ':'The map returned limited geometry here. ')+'The starter is marked approximate. Playability and join checks still apply.')
    else if(map.lookup==='openfreemap')paragraph('Map references from OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors.')
    else if(map.lookup==='regional')paragraph('Malmö OSM snapshot · widths, façades and planting are estimates.')
    else if(map.lookup==='local')paragraph('Bundled OpenStreetMap extract. Verify current conditions independently.')
    command('Upload package',()=>fileChooser({selection}),true)
    command('Download kit again',save)
    command('Back to map',closePanel)
  }
  const present=()=>panelId===ownerPanel&&el('buildPanel').open
  async function check(){
    if(running||!present())return
    el('buildCommands').replaceChildren()
    command('Cancel',closePanel)
    report.textContent='Checking references…'
    report.setAttribute('aria-busy','true')
    try{
      const [ctx,earth]=await Promise.all([
        site.city?context():null,globe().catch(()=>emptyEarth)])
      if(!present())return
      reference=await collectMap(site,atlas,ctx,model.live,earth.places,earth.extracts)
      if(!present())return
      const audit=evidence(site,reference)
      showEvidence(report,audit)
      el('buildCommands').replaceChildren()
      if(audit.status==='unavailable'){
        command('Retry geometry',check,true)
        command('Use coordinates only',()=>create(!!warning))
      }else command(warning?'Download anyway':'Download kit',()=>create(!!warning),true)
      command('Cancel',closePanel)
    }catch{
      if(!present())return
      report.textContent='Geometry check unavailable. Your pin and footprint are unchanged.'
      el('buildCommands').replaceChildren()
      command('Retry geometry',check,true)
      command('Back to map',closePanel)
    }finally{report.removeAttribute('aria-busy')}
  }
  await check()
}
function gotoSearch(q){
  el('findResults').hidden=true
  el('findAddress').value='';el('findAddress').blur()
  if(q.place)return showPlace(q.place)
  if(q.city){model.controller.fit(q.city);return clearPin()}
  selectionAt({ll:q.ll})
}
function find(){
  const target=el('findResults'),input=el('findAddress')
  if(!model.lookup)return
  const options=model.lookup.find(input.value,model.live)
  target.replaceChildren();target.hidden=!input.value
  for(const q of options){
    const b=btn(target,q.label,()=>gotoSearch(q),'br-result')
    if(q.place||q.selection)node(b,'small',q.place?'Shared · '+short(q.place):modes[q.selection.kind])
  }
  if(!options.length&&input.value)node(target,'p','Try a nearby city, a map point or latitude, longitude.')
  return options
}
let release=()=>{},active,draft,openToken=0
export function bindStudio(cancel){
  release=cancel
  const modal=el('creatorMap')
  const back=()=>{modal.close();el('expandMap').setAttribute('aria-expanded','false')}
  el('creatorBack').onclick=back
  modal.addEventListener('close',()=>{openToken++;
    const done=model.returnView;model.returnView=null
    model.controller?.unmount()
    done?.()
    el('expandMap').setAttribute('aria-expanded','false')})
  // Keep the walk map underneath intact. Escape closes one layer at a time.
  for(const id of ['creatorMap','buildPanel'])el(id).addEventListener('keydown',e=>e.stopPropagation())
  el('closeBuildPanel').onclick=closePanel
  el('buildList').onclick=()=>showDrafts().catch(e=>issue(e.message))
  el('allBuilds').onclick=()=>sharedPlaces().catch(e=>issue(e.message))
  el('findAddress').oninput=find
  el('siteSearch').onsubmit=e=>{e.preventDefault();const hits=find();if(hits?.length)gotoSearch(hits[0])}
  modal.addEventListener('pointerdown',e=>{if(!e.target.closest('#siteSearch'))el('findResults').hidden=true})
  for(const id of ['malmo','stockholm'])el(id==='malmo'?'atlasMalmo':'atlasStockholm').onclick=()=>{
    if(!model.controller)return
    model.controller.fit(id);clearPin()
  }
  el('atlasWorld').onclick=()=>{model.controller?.showWorld();clearPin()}
  el('atlasPlus').onclick=()=>model.controller?.zoom(.5)
  el('atlasMinus').onclick=()=>model.controller?.zoom(2)
  for(const b of document.querySelectorAll('[data-create]'))b.onclick=()=>{
    if(model.stage==='choose'&&model.point)chooseType(b.dataset.create)
  }
  el('atlasCoordinates').onclick=coordinates
  el('kitButton').onclick=()=>{
    if(model.ready&&model.site)setupKit(model.atlas,model.site.selection,model.name,model.published).catch(e=>issue(e.message))
  }
  el('uploadBuild').onclick=()=>fileChooser()
  el('buildBadge').onclick=()=>{
    if(!active)return
    release()
    if(active.draft&&draft)review(draft)
    else published(active)
  }
}
export function identify(place,pending){
  active=place;draft=pending
  const badge=el('buildBadge')
  badge.hidden=!place
  if(!place)return
  const label=(place.draft?((draft?.repairs?.length?'Join fixed · ':'')+(draft?.trial?'Review example':'Review & publish')):'Share place')+(place.detail==='approximate'?' · Approx.':'')
  badge.querySelector('span').textContent=label
  badge.setAttribute('aria-label',label+' · '+place.name)
}
export function afterStart(){
  const params=new URLSearchParams(location.search)
  if(params.get('publish')==='1'&&draftId&&draft&&active?.draft){
    review(draft)
    if(world.signed&&!world.profile)publish(draft)
  }else if(active&&!active.draft&&params.get('saved')==='1')published(active,true)
  else if(guestPreview()&&['fix','fault','overlap'].includes(params.get('trial')))trial(params.get('trial')).catch(e=>issue(e.message))
  else if(params.has('create'))openStudio({mode:params.get('create'),door:params.get('door')?{slot:params.get('door')}:null})
  if(params.has('publish')||params.has('saved')){
    params.delete('publish');params.delete('saved');history.replaceState(null,'','/?'+params)
  }
}
// Opt-in examples only in the isolated guest preview. A deliberate click
// goes through the real upload, overlap and local-draft path. These make
// no public claims, kit notices, profile requests or upload events.
async function trial(test){
  await openStudio({mode:test==='overlap'?'infill':'extension'})
  if(!el('creatorMap').open||!model.ready)return
  let pkg
  if(test==='overlap'){
    const item=model.live.find(row=>row.sample&&row.id==='garden-radio')
    if(!item)throw Error('Example unavailable. Choose a place to try your own package.')
    showPlace(item)
    pkg=(await readBuild(item.id)).pkg
  }else{
    const open=model.lookup.marks.extension.find(row=>!conflictOf(siteFor(model.atlas,row.selection),model.live))
    if(!open)throw Error('These street ends are all occupied.')
    select(open.selection)
    pkg=template(model.site,'Street join study')
    pkg.joins[0].x+=test==='fix'?.12:1.57
  }
  panel('Preview example',({fix:'A 12 cm gap',fault:'A 1.57 m gap',overlap:'An occupied garden'})[test])
  paragraph(test==='overlap'?'Try to place a second build on the garden radio. Check that the published garden stays intact and your file is still available.':
    'The new street edge is offset from the existing street. Check the join using the same validator as a normal upload.')
  paragraph('This saves an example draft only on this device.','br-box')
  command('Check example',()=>upload(new File([JSON.stringify(pkg)],'example.br.json'),{trial:true}),true)
  command('Back to map',closePanel)
}
export function studioOpen(){return el('creatorMap').open||el('buildPanel').open}
// The catalog depends on the shared DB. Neither the drawing surface nor
// selecting coordinates depends on that request, network tiles, or a login.
function loadStudio({door,showActive=false}={}){
  const token=++openToken
  const same=()=>el('creatorMap').open&&token===openToken
  model.pending=true;model.problem='';model.ready=false
  const c=model.controller
  render()
  const base=globe().then(earth=>{
    if(!same())return
    model.earth=earth;model.lookup=lookup(model.atlas,earth.places);c.invalidate()
  }).catch(()=>{}) // coordinate mode is usable even without the bundled atlas
  context().then(data=>{if(same()){model.context=data;c.invalidate()}}).catch(()=>{
    // Detailed reference geometry is mandatory for a city kit. The kit
    // retries it explicitly, without discarding the selected door or joins.
    if(same()){model.context=null;c.invalidate()}
  })
  const registry=pack('registry').then(atlas=>{
    if(!same())return
    if(!atlas?.cities?.malmo||!atlas.cities.stockholm||!atlas.pin)throw Error('Missing boundary registry')
    model.atlas=atlas;model.lookup=lookup(atlas,model.earth.places);c.invalidate()
  })
  const catalog=listPlaces().then(result=>{
    if(!same())return
    if(!Array.isArray(result?.places)||!Array.isArray(result.notices))throw Error('Missing shared catalog')
    model.live=result.places;model.notices=result.notices;c.invalidate()
  })
  return Promise.allSettled([registry,catalog,base]).then(([reg,cat])=>{
    if(!same())return
    model.pending=false
    if(reg.status==='rejected'||cat.status==='rejected'){
      model.problem=(reg.status==='rejected'?'Playable boundaries unavailable.':'Shared build check unavailable.')+
        ' Keep placing your pin and retry before export.'
      el('retryServices').onclick=()=>loadStudio({door,showActive})
      return render()
    }
    model.ready=true
    if(model.request)return chooseType(model.request)
    if(model.stage==='place'){
      if(door)return select({kind:'interior',city:'malmo',key:door.slot})
      const shared=showActive&&model.live.find(p=>p.id===active?.id)
      if(shared)return showPlace(shared)
    }
    render()
  })
}
export async function openStudio({ll,door,city,mode,point,size,scale,viewport,pin,onReturn}={}){
  const modal=el('creatorMap')
  if(!modal)return
  release()
  if(!modal.open)modal.showModal()
  el('expandMap').setAttribute('aria-expanded','true')
  el('findAddress').value='';el('findResults').hidden=true
  event('expand')
  const c=model.controller??=chart(el('plan'),model,selectionAt)
  model.pin=pin||freshPin()
  model.returnView=onReturn
  c.mount(viewport)
  resetStep(model.point?'pin':'place')
  if(viewport){
    // The same Viewport already has the correct centre and scale. Changing
    // the drawer dimensions may crop the view, never recenter on a polygon.
    render()
  }else if(point){
    if(permittedSize.includes(size))model.size=size
    selectionAt({ll:point})
  }
  else if(ll)c.go(ll,scale||2.1)
  else if(mode==='area')c.showWorld()
  else c.fit(city||'malmo')
  await loadStudio({door,showActive:!!active&&!active.draft&&!ll&&!city&&!mode&&!viewport})
}
