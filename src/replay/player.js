// Owner dashboard only. Reconstruct from validated packets, never from live
// gameplay, the visitor's DOM, external URLs or their private build files.
import {expandFrames,decodeEvent,validateChunk,maxParts,version} from './wire.js'
import {sceneView,sceneSummary,car,person} from './scene-wire.js'
import {outcomes,failure,linkedSteps,linkedFailure} from '../creator/check-codes.js'

const screens={game:'Game',help:'Help',map:'World map',build:'Builder',preview:'Private preview',
  share:'Sharing',feedback:'Feedback',account:'Account',knockout:'Recovery',redacted:'Private view',
  trailer:'Trailer',loading:'Loading',hidden:'Page hidden',leave:'Page left',unknown:'Screen unreported'}
const names={opt_in:'Replay allowed',ready:'Game ready',move:'Moved',look:'Looked around',down:'Knocked down',
  dual:'Two controls',map_exit:'Map closed',ko:'Knocked out',label:'City selected',drive:'Entered vehicle',
  kit_start:'Kit requested',kit:'ZIP offered',upload_open:'Upload opened',upload:'File chosen',
  preview:'Private preview',publish_start:'Publish requested',publish:'Published',feedback_sent:'Feedback sent',
  leave:'Page left',hidden:'Page hidden',resume:'Page resumed',unavailable:'Sharing unavailable'}
const title=s=>s?.replaceAll('_',' ').replace(/^./,c=>c.toUpperCase())
const city=s=>s==='malmo'?'Malmö':title(s)
const clock=t=>String(Math.floor(t/60000)).padStart(2,'0')+':'+((t%60000)/1000).toFixed(3).padStart(6,'0')
const join=(...a)=>a.filter(Boolean).join(' · ')
// Render only sampled flags. Wear is a quantized game value, not a damage
// percentage or an exact reconstruction of the crumpled exterior.
function activity(view){
  const selected=view.people.find(p=>p.bits&person.selected)
  const target=view.vehicles.find(v=>v.bits&car.selected)
  const ride=view.vehicles.find(v=>v.bits&car.occupied)
  const focus=selected?(selected.bits&person.officer?'Officer selected':'Character selected'):target?'Vehicle selected':''
  const falling=view.people.filter(p=>p.bits&person.fall).length
  const state=ride&&['impact','slide','spin','air','inverted','brakes','reverse','total','wreck']
    .filter(k=>ride.bits&car[k]).map(k=>({total:'totaled',air:'airborne'}[k]||k)).join(', ')
  const zones=ride&&Object.entries(ride.wear).filter(([,n])=>n).map(([side,n])=>side+' '+n+'/15').join(', ')
  return join(focus,falling&&'Falling or down '+falling,state&&title(state),zones&&'Wear · '+zones)
}
const sizes={empty:'Empty',to96k:'≤96 KiB',to1m:'≤1 MiB',to16m:'≤16 MiB',over16m:'>16 MiB'}
const isInput=e=>['press','drag','release','cancel','tap','pinch','sticks','button','key','point','map_gesture'].includes(e.kind)
const isBuilder=e=>e.kind==='screen'?['map','build','preview'].includes(e.screen):
  ['builder','check','upload_open','upload','kit_start','kit','map','map_exit','map_gesture','select','resize','label',
    'preview','publish','publish_start','reserve','renew','unreserve','search','signin','signin_needed'].includes(e.feature||e.kind)
function flag(e){
  if(e.kind==='crash'||e.kind==='ko'||e.kind==='surface'&&e.broken)return 'impact'
  if(e.kind==='gap'||e.kind==='missing')return 'gap'
  if(['error','blocked','feedback_error','unavailable'].includes(e.kind)||e.stage==='failure'||
    e.kind==='check'&&(failure(e.step)||e.step==='chooser.cancel')||e.kind==='builder'&&linkedFailure(e.step))return 'failure'
  return ''
}
function screenInfo(e){
  if(!e)return ''
  return join(['map','build'].includes(e.screen)&&'Zoom '+e.zoom,e.scale!=='none'&&title(e.scale))
}
function describe(e){
  const name=names[e.kind]||title(e.kind)
  switch(e.kind){
    case 'missing':return e.label
    case 'gap':return e.count+' dropped samples'
    case 'screen':return join(screens[e.screen],screenInfo(e))
    case 'builder':return join(linkedSteps[e.step],e.flow,e.scope!=='unknown'&&e.scope)
    case 'check':return join(outcomes[e.step][0],e.flow,e.scope!=='unknown'&&e.scope,
      e.file!=='unknown'&&e.file.replace('_','.'),sizes[e.size],e.version!=='unknown'&&e.version)
    case 'feature':return join(title(e.feature),e.stage,e.reason!=='none'&&e.reason)
    case 'error':return join(name,e.stage,e.reason)
    case 'press':case 'drag':case 'release':case 'cancel':case 'tap':case 'pinch':
      return join(title(e.side),e.kind,e.input,e.ms!=null&&e.ms+' ms',e.change!=null&&e.change+'%')
    case 'point':return join(title(e.role)+' '+e.id,e.phase)
    case 'key':return join(title(e.key),e.down?'pressed':'released')
    case 'button':return join(title(e.ui),'button',e.input)
    case 'sticks':return join('Steer '+e.turn+'%','Power '+e.power+'%')
    case 'view':return 'Viewport '+(e.ratio/1000).toFixed(2)+'∶1'
    case 'label':return join(name,e.playable?'playable':'not playable')
    case 'surface':return join(title(e.surface),e.broken?'broken':'struck',e.source)
    case 'crash':case 'slide':case 'drift':return join(name,e.impact,e.speed+' km/h')
    case 'focus':case 'attempt':return join(name,e.verb,e.what)
    case 'pulse':return join(e.fps+' FPS',e.slow+' slow frames')
    case 'pursuit':return join(name,e.stars+' stars')
    case 'stat':return join(title(e.stat),(e.delta>0?'+':'')+e.delta)
    case 'aim':return join(name,e.on?'on':'off')
    case 'fire':return join(name,e.tool,e.held?'held':'released')
    default:return join(name,e.verb,e.gesture,e.vehicle,e.tool,e.cause,e.scale,e.source,e.category,city(e.city))
  }
}

// Binary searches always return the last observation at or before the cursor.
// A seek never borrows controls or HUD state from a later sample.
function indexAt(rows,t){
  let lo=0,hi=rows.length
  while(lo<hi){
    const i=(lo+hi)>>1
    if(rows[i].t<=t)lo=i+1
    else hi=i
  }
  return lo-1
}
const at=(rows,t)=>rows[indexAt(rows,t)]
const stale=1100
function prepare(session,chunks){
  if(session?.v!==version||!Array.isArray(chunks)||chunks.length>maxParts)return
  const frames=[],events=[],extra=[],cuts=[],views=[],states=[],visibility=[],hands=new Map(),sticks=[]
  let prev=0,lost=0,lastEnd=0
  for(const packet of [...chunks].sort((a,b)=>a.part-b.part)){
    const {part,...chunk}=packet
    if(!Number.isInteger(part)||part<=prev||part>maxParts||!validateChunk(chunk)||chunk.start<lastEnd)return
    if(part!==prev+1||chunk.lost){
      const label=join(part!==prev+1&&'Missing packet',chunk.lost&&chunk.lost+' lost samples')
      extra.push({kind:'missing',t:chunk.start,label})
      if(prev)cuts.push({t:lastEnd+1})
      lost+=chunk.lost
    }
    events.push(...chunk.events.map(decodeEvent))
    frames.push(...expandFrames(chunk))
    prev=part;lastEnd=chunk.end
  }
  if(!events.length&&!frames.length)return
  const start=Math.min(events[0]?.t??Infinity,frames[0]?.t??Infinity)
  const end=Math.max(events.at(-1)?.t??0,frames.at(-1)?.t??0)
  if(session.part>prev)extra.push({kind:'missing',t:end,label:'Later packets unavailable'})
  if(session.lost>lost)extra.push({kind:'missing',t:end,label:'Additional losses reported'})
  let screen
  for(const e of [...events,...extra].sort((a,b)=>a.t-b.t)){
    if(e.kind==='screen'){
      if(e.screen!==screen)cuts.push(e)
      screen=e.screen;states.push(e)
    }
    if(['hidden','leave','resume'].includes(e.kind))visibility.push(e)
    if(['hidden','leave','resume','spawn','respawn','reset','gap','missing'].includes(e.kind))cuts.push(e)
    if(e.kind==='view')views.push(e)
    if(e.kind==='sticks')sticks.push(e)
    if(!isInput(e)||e.x==null)continue
    // A pinch can hand a remaining contact back to the right stick. The
    // recorder counts live contacts before a lift. A single contact thus
    // supersedes any old role, even when its last sample was a drag.
    if(e.count===1&&['press','drag','release','cancel'].includes(e.kind)){
      for(const role of ['left','right','zoom','aim','mouse']){
        const previous=hands.get(role)
        if(previous&&role!==e.side&&!previous.at(-1).up)previous.push({t:e.t,up:true,clear:true})
      }
      if(e.kind==='release'||e.kind==='cancel')sticks.push({t:e.t,clear:true})
    }
    const role=e.kind==='point'?e.role+' '+e.id:e.kind==='map_gesture'?'map':
      ['tap','button','pinch'].includes(e.kind)?e.kind:e.side
    if(!hands.has(role))hands.set(role,[])
    const rows=hands.get(role),phase=e.phase||e.kind
    const up=['release','cancel','up','tap','pinch','button','map_gesture'].includes(phase)
    const down=['press','down'].includes(phase)||rows.at(-1)?.up?e.t:rows.at(-1)?.down??e.t
    rows.push({...e,phase,up,down})
  }
  cuts.sort((a,b)=>a.t-b.t)
  // A quiet menu can last minutes. Only mark long holes while a camera
  // stream was expected, and never animate through a missing packet.
  for(let i=0;i<frames.length;i++){
    const a=frames[i],b=frames[i+1],t=a.t+stale
    if((b?.t??end)>t&&sceneSummary(a.scene)?.x!=null&&(!states.length||at(states,t)?.screen==='game')&&
      (at(cuts,t)?.t??0)<=a.t)extra.push({kind:'missing',t,label:'Camera samples unavailable'})
  }
  const rows=[...events,...extra].sort((a,b)=>a.t-b.t),markers=rows.filter(flag)
  return {frames,events,rows,markers,views,states,visibility,hands,sticks,cuts,start,end,lost}
}

function pointerLayer(canvas,data,t,since){
  const width=canvas.clientWidth,height=canvas.clientHeight
  if(!width||!height)return ''
  const dpr=Math.min(2,window.devicePixelRatio||1)
  const w=Math.round(width*dpr),h=Math.round(height*dpr)
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const c=canvas.getContext('2d')
  if(!c)return ''
  c.setTransform(dpr,0,0,dpr,0,0)
  c.clearRect(0,0,width,height)
  const notes=[],X=e=>e.x*width/1000,Y=e=>e.y*height/1000
  let driving=false
  for(const [role,rows] of data.hands){
    const i=indexAt(rows,t),p=rows[i]
    if(!p||p.clear||p.t<since||p.up&&t-p.t>300)continue
    const color=role==='left'?'#8ff2cf':role==='right'?'#ffca7c':'#b7dcff'
    c.fillStyle=color
    for(let j=i-1;j>=0&&j>=i-12&&!rows[j].up&&rows[j].t>=Math.max(p.down,since,t-650);j--){
      c.globalAlpha=.75-(t-rows[j].t)/1000
      c.beginPath();c.arc(X(rows[j]),Y(rows[j]),3,0,2*Math.PI);c.fill()
    }
    c.globalAlpha=1
    c.beginPath();c.arc(X(p),Y(p),11,0,2*Math.PI)
    c.fillStyle='#081a24de';c.fill()
    c.strokeStyle=color;c.lineWidth=2.5;c.setLineDash(p.up?[3,3]:[]);c.stroke()
    c.textAlign='center';c.textBaseline='middle';c.font='bold 12px system-ui'
    c.fillStyle=color;c.fillText(p.id||role[0].toUpperCase(),X(p),Y(p))
    const action=p.up?p.phase:((t-Math.max(p.down,since))/1000).toFixed(1)+'s'
    notes.push(title(role)+(role!==action?' '+action:''))
    if(!p.up&&p.mode==='drive')driving=true
  }
  const drive=at(data.sticks,t)
  if(driving&&drive?.t>=since&&!drive.clear)notes.push(describe(drive))
  return notes.join(' · ')
}

// A release mismatch must never quietly substitute today's streets. Draw
// only the measured game positions, with no basemap or inferred geometry.
function schematic(canvas,view){
  const c=canvas.getContext('2d')
  if(!c)return
  const {x,z,camera,people,vehicles}=view,side=canvas.width
  c.clearRect(0,0,side,side)
  c.save()
  c.translate(side/2,side/2)
  const scale=side/54
  c.strokeStyle='#305058';c.lineWidth=1
  for(let i=-25;i<=25;i+=5){
    const px=(i-x%5)*scale,pz=(i-z%5)*scale
    c.beginPath();c.moveTo(px,-side/2);c.lineTo(px,side/2);c.moveTo(-side/2,pz);c.lineTo(side/2,pz);c.stroke()
  }
  const dot=(p,r,color)=>{
    c.fillStyle=color;c.beginPath();c.arc((p.x-x)*scale,(p.z-z)*scale,r,0,2*Math.PI);c.fill()
  }
  for(const p of people)dot(p,6,'#b5d8fe')
  c.fillStyle='#ffca7c'
  for(const v of vehicles){
    c.save();c.translate((v.x-x)*scale,(v.z-z)*scale);c.rotate(-v.yaw)
    c.fillRect(-8,-16,16,32);c.restore()
  }
  dot(camera,6,'#f5fafc');dot(view,9,'#8ff2cf')
  c.restore()
}

function add(parent,tag,name,label){
  const el=document.createElement(tag)
  if(name)el.className='rp-'+name
  if(label!=null)el.textContent=label
  if(tag==='button')el.type='button'
  parent.append(el)
  return el
}
function set(el,text){
  if(el.textContent!==text)el.textContent=text
}
function select(parent,name,label,options){
  const el=add(parent,'select',name)
  el.setAttribute('aria-label',label)
  for(const [value,text] of options)add(el,'option','',text).value=value
  return el
}
function jump(parent,name,e,seek){
  const button=add(parent,'button',name)
  button.dataset.kind=e.kind;button.dataset.ms=e.t;button.dataset.flag=flag(e)
  button.onclick=()=>seek(e.t,e)
  return button
}

function eventList(parent,data,seek){
  const head=add(parent,'div','list-head')
  add(head,'strong','','Timeline')
  const choices=[
    ['actions','Actions',e=>!['view','pulse','drag','focus','sticks'].includes(e.kind)&&e.phase!=='move'],
    ['flags','Flags ('+data.markers.length+')',flag],['builder','Builder',isBuilder],
    ['input','Controls',isInput],['all','All samples',()=>true]
  ]
  const filter=select(head,'filter','Filter timeline',choices)
  const feed=add(parent,'div','events')
  feed.setAttribute('role','region');feed.setAttribute('aria-label','Jump to a recorded event')
  // Page in blocks to keep the DOM bounded even on repeated drag samples.
  const block=60
  let rows,base,selected,current,buttons
  function render(t,event){
    const selectedIndex=event?rows.indexOf(event):-1
    const i=selectedIndex>=0?selectedIndex:indexAt(rows,t),start=Math.floor(Math.max(0,i)/block)*block
    if(base===start&&selected===i)return
    if(base!==start){
      base=start;buttons=[];feed.replaceChildren()
      if(!rows.length)add(feed,'small','','No matching events in this recording.')
      if(start)jump(feed,'more',rows[start-1],seek).textContent='↑ Earlier events'
      for(const e of rows.slice(start,start+block)){
        const button=jump(feed,'event',e,seek)
        add(button,'time','',clock(e.t))
        add(button,'span','',describe(e))
        buttons.push(button)
      }
      if(rows[start+block])jump(feed,'more',rows[start+block],seek).textContent='↓ Later events'
    }
    selected=i;current?.removeAttribute('aria-current')
    current=buttons[i-start]
    if(!current)return
    current.setAttribute('aria-current','true')
    const top=current.offsetTop
    if(top<feed.scrollTop||top+current.offsetHeight>feed.scrollTop+feed.clientHeight)
      feed.scrollTop=Math.max(0,top-feed.clientHeight*.4)
  }
  return (t,event)=>{
    if(!rows||filter.value!==filter.dataset.shown){
      filter.dataset.shown=filter.value
      rows=data.rows.filter(choices.find(c=>c[0]===filter.value)[2]);base=null
    }
    render(t,event)
  }
}

export function mountPlayer(host,{session,currentRelease,chunks}={}){
  const root=document.createElement('section')
  root.className='rp-player';root.setAttribute('aria-label','Private session replay')
  host.replaceChildren(root)
  let data
  try{data=prepare(session,chunks)}catch{}
  if(!data){
    add(root,'p','warning',session?.v!==version?'Unsupported replay version.':
      Array.isArray(chunks)&&!chunks.length?'No replay samples received.':'Replay packet unavailable or invalid.')
    return {destroy(){root.remove()},seek(){}}
  }
  const {frames,events,start,end,markers}=data
  const native=typeof currentRelease==='string'&&!!currentRelease&&session.release===currentRelease
  // Consent, viewport and HUD metadata often precede the first camera by
  // one tick. Open on that frame, leaving all earlier events seekable.
  const first=frames[0]?.t
  const intro=first>start&&first-start<=500&&events.every(e=>e.t>=first||
    ['opt_in','view','ready','spawn','playable'].includes(e.kind)||e.kind==='screen'&&e.screen==='game'||
    e.kind==='feature'&&['shown','eligible'].includes(e.stage))
  // A UI-only visit can have several seconds of preamble with no game
  // view. Land on its first reported panel and keep the preamble seekable.
  const panelTime=data.states.find(s=>s.screen!=='game'&&s.screen!=='loading')?.t
  const opening=intro?first:!frames.length&&panelTime!=null?panelTime:data.states[0]?.t<=start+100&&first!==start?data.states[0].t:start
  let time=opening,progress=time,playing=false,destroyed=false,raf,lastStep,nextFrame,rate=1,selected
  let stage,frameWindow,stageTimeout,failed=false,stageMismatch=false,seen,sample,drawn,ratio,lastRender
  const grid=add(root,'div','grid'),panel=add(grid,'div','panel')
  const head=add(panel,'div','head'),screen=add(head,'strong','screen'),status=add(head,'span','status')
  const box=add(panel,'div','view'),surface=add(box,'div','surface')
  const plan=add(surface,'canvas','plan')
  plan.width=plan.height=480;plan.hidden=true;plan.setAttribute('aria-hidden','true')
  const placeholder=add(box,'div','placeholder'),heading=add(placeholder,'strong'),info=add(placeholder,'span')
  const pointers=add(surface,'canvas','pointers')
  pointers.setAttribute('aria-hidden','true')
  const interaction=add(panel,'div','touch')
  const track=add(panel,'div','track')
  const slider=add(track,'input','seek')
  slider.type='range';slider.min=start;slider.max=end;slider.step=1;slider.value=start
  slider.disabled=start===end;slider.setAttribute('aria-label','Replay time since page opened')
  const marks=add(track,'div','markers')
  // Nearby flags share one target on the ruler. Every event remains
  // individually accessible in Timeline → Flags.
  let trackWidth=-1
  function placeMarkers(){
    if(trackWidth===marks.clientWidth)return
    trackWidth=marks.clientWidth
    const groups=[]
    for(const e of markers){
      const f=(e.t-start)/Math.max(1,end-start),last=groups.at(-1)
      if(last&&(f-last.f)*trackWidth<28)last.more++
      else groups.push({f,e,more:0})
    }
    marks.replaceChildren()
    for(const {f,e,more} of groups){
      const marker=jump(marks,'marker',e,ms=>{
        aside.querySelector('.rp-filter').value='flags'
        seek(ms,e)
      })
      marker.style.left=(100*f)+'%'
      marker.title=join(clock(e.t),describe(e),more&&'+'+more+' nearby')
      marker.setAttribute('aria-label',marker.title)
    }
  }
  const controls=add(panel,'div','controls'),play=add(controls,'button','play','Play')
  play.disabled=start===end
  for(const n of [-5,5]){
    const btn=add(controls,'button','skip',n<0?'−5s':'+5s')
    btn.setAttribute('aria-label',(n<0?'Back':'Forward')+' 5 seconds')
    btn.onclick=()=>seek(time+n*1000)
  }
  const speed=select(controls,'speed','Playback speed',[.25,.5,1,1.5,2,4].map(n=>[n,n+'×']))
  speed.value='1'
  const stamp=add(controls,'span','clock')
  const note=add(panel,'small','note'),aside=add(grid,'div','list')
  const list=eventList(aside,data,seek)
  const details=add(aside,'div','details'),available=add(details,'div','available'),situation=add(details,'div','state')
  const coverage=add(root,'small','coverage')
  coverage.textContent=join(frames.length+' frames',events.length+' events',Math.max(data.lost,session.lost||0)+' reported losses',
    'Times since page opened',!events.some(e=>e.kind==='leave')&&'No page exit recorded',
    !native&&'Release mismatch',markers.length&&'Flags include impacts, failures and gaps')
  const ready=()=>{
    lastRender=null
    if(!destroyed&&!document.hidden&&root.getClientRects().length)render()
  }
  function failedStage(){
    failed=true;ready()
  }
  function stageReady(){
    if(frameWindow?.brReplayStage)clearTimeout(stageTimeout)
    failed=false;ready()
  }
  function loadStage(){
    if(stage||failed||destroyed||document.hidden||!root.getClientRects().length)return
    stage=document.createElement('iframe')
    stage.className='rp-stage';stage.title='Approximate game camera'
    stage.tabIndex=-1;stage.referrerPolicy='no-referrer'
    stage.onload=()=>{
      if(destroyed)return
      try{
        // An owner tab may have stayed open across a deployment. Check
        // the actual loaded document too, before passing it any samples.
        const win=stage.contentWindow
        frameWindow=null
        stageMismatch=win.document.querySelector('meta[name="br-replay-release"]')?.content!==session.release
        if(stageMismatch){
          clearTimeout(stageTimeout);failedStage();return
        }
        win.addEventListener('brReplayReady',stageReady)
        frameWindow=win
        stageReady()
      }catch{failedStage()}
    }
    stage.onerror=failedStage
    stage.style.visibility='hidden';stage.src='/admin-stage'
    stageTimeout=setTimeout(failedStage,15000)
    surface.prepend(stage)
  }
  function render(){
    if(destroyed)return
    const i=indexAt(frames,time),a=frames[i],b=frames[i+1],k=indexAt(data.cuts,time)
    const since=data.cuts[k]?.t??0,until=data.cuts[k+1]?.t??Infinity
    const state=at(data.states,time),life=at(data.visibility,time)
    const inactive=life&&life.kind!=='resume'
    const present=a&&a.t>=since&&time-a.t<stale
    const name=inactive?life.kind:state?.screen||(present?'game':'unknown')
    if(present&&name==='game'&&seen!==a){seen=a;sample=sceneView(a.scene)}
    const view=present&&name==='game'?sample:null
    const camera=view?.camera
    const aspect=camera?.aspect||at(data.views,time)?.ratio/1000
    if(ratio!==aspect){
      ratio=aspect
      surface.style.setProperty('--rp-ratio',String(ratio||1))
    }
    let badge='UI events',message='Only selected in-game events are recorded here.'
    let main=screens[name],sub=screenInfo(state)||'Screen contents are omitted.'
    let showNative=false,showPlan=false,limits
    if(camera){
      const next=b&&b.t<until&&b.t-a.t<=650&&b.scene.length>3&&b.scene[1]===a.scene[1]&&b.scene[2]===a.scene[2]
      const alpha=next?(time-a.t)/(b.t-a.t):0
      if(native){
        loadStage()
        try{
          const api=!failed&&frameWindow?.brReplayStage
          if(api){
            clearTimeout(stageTimeout)
            if(lastRender?.a!==a||lastRender.alpha!==alpha)
              lastRender={a,alpha,limits:api.show(a.scene,next?b.scene:null,alpha)}
            limits=lastRender.limits
            showNative=api.rendered===true
            badge=api.interpolated?'Interpolated':time===a.t?'Recorded pose':'Last sampled pose'
            message=join('Approximate reconstruction',limits)
          }
        }catch{failed=true}
      }
      if(!showNative){
        showPlan=true
        badge='Position sketch'
        message=join(!native||stageMismatch?'Different game release':failed?'Camera renderer unavailable':limits||'Camera loading',
          'Last measured positions on a 5 m grid. Mint player, white camera, blue people, gold vehicles.')
        if(drawn!==a){schematic(plan,view);drawn=a}
      }
      main=join(city(view.city),title(view.mode),['drive','ride'].includes(view.mode)&&view.speed+' km/h')
    }else if(name==='game'&&view){
      main=view.mode==='hidden'?'Private or unsupported scene':title(view.mode)
      sub='No camera or character poses recorded.'
      badge='Events only'
    }else if(name==='game'||name==='unknown'){
      main='No camera sample'
      sub=b?'Next scene sample at '+clock(b.t):'No later scene sample.'
      badge='Gap';message='No view reconstructed across this interval.'
    }else if(inactive){
      sub='No activity is inferred beyond this point.'
      badge='Page event'
    }
    if(!camera)lastRender=null
    if(stage)stage.style.visibility=showNative?'visible':'hidden'
    plan.hidden=!showPlan
    placeholder.hidden=showNative||showPlan
    set(screen,camera?main:screens[name]);set(status,badge)
    set(heading,main);set(info,sub);set(note,message)
    const protectedView=inactive||['account','feedback','redacted','preview'].includes(name)||view&&!camera
    pointers.hidden=!!protectedView
    const touches=protectedView?'':pointerLayer(pointers,data,time,since)
    set(interaction,join(touches,!ratio&&touches&&'Viewport ratio unknown')||'No active input sample')
    set(available,camera?join(view.actions.length&&'Prompts · '+view.actions.map(title).join(', '),
      view.available.length&&'Available · '+view.available.join(', '))||'No controls listed':join(screens[name],!inactive&&screenInfo(state)))
    set(situation,camera?join(view.hp+' HP','Wanted '+view.wanted+'/5','People '+view.people.length,'Vehicles '+view.vehicles.length,
      view.damage.length&&'Damage marks '+view.damage.length,activity(view)):'')
    slider.value=time
    const label=clock(time)
    set(stamp,label+' / '+clock(end))
    slider.setAttribute('aria-valuetext',label+' since page opened')
    list(time,selected)
  }
  function pause(){
    playing=false;cancelAnimationFrame(raf);set(play,'Play')
  }
  function tick(now){
    if(!playing||destroyed)return
    if(document.hidden||!root.getClientRects().length){pause();return}
    if(now>=nextFrame){
      nextFrame=Math.max(nextFrame+1000/24,now)
      progress+=(now-lastStep)*rate
      time=Math.min(end,Math.round(progress));lastStep=now
      render()
      if(time===end){pause();return}
    }
    raf=requestAnimationFrame(tick)
  }
  function seek(ms,event){
    if(destroyed||!Number.isFinite(ms))return
    pause();selected=event;time=progress=Math.max(start,Math.min(end,Math.round(ms)));render()
  }
  play.onclick=()=>{
    if(playing){pause();return}
    if(time===end)seek(start)
    playing=true;selected=null;set(play,'Pause')
    lastStep=performance.now();nextFrame=lastStep+1000/24;raf=requestAnimationFrame(tick)
  }
  speed.onchange=()=>{rate=Number(speed.value)}
  slider.oninput=()=>seek(Number(slider.value))
  slider.onkeydown=e=>{
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault()
      seek(time+(['ArrowLeft','ArrowDown'].includes(e.key)?-1:1)*(e.shiftKey?1000:100))
    }
  }
  aside.querySelector('.rp-filter').onchange=()=>list(time,selected)
  const visibility=()=>document.hidden?pause():ready()
  document.addEventListener('visibilitychange',visibility)
  window.addEventListener('pagehide',pause)
  const observer=new ResizeObserver(()=>{placeMarkers();ready()})
  observer.observe(surface);observer.observe(marks)
  placeMarkers();render()
  return {seek,destroy(){
    destroyed=true;pause();clearTimeout(stageTimeout);observer.disconnect()
    document.removeEventListener('visibilitychange',visibility)
    window.removeEventListener('pagehide',pause)
    frameWindow?.removeEventListener('brReplayReady',stageReady)
    if(stage)stage.onload=stage.onerror=null
    stage=frameWindow=lastRender=null
    root.remove()
  }}
}
