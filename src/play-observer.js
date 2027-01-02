import {actionName} from './play-events.js'
import {nearbyStop} from './play-places.js'
import {EQUIPMENT} from './play/catalog.js'

const commands={
  KeyW:'forward',ArrowUp:'forward',KeyS:'back',ArrowDown:'back',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',
  KeyH:'interact',KeyP:'alternate',Space:'jump',KeyM:'map',KeyQ:'switch',KeyZ:'aim',Equal:'zoom_in',Minus:'zoom_out',
  ShiftLeft:'sprint',ShiftRight:'sprint'
}
const buttons={
  help:'help',reset:'reset',fullscreen:'fullscreen',globe:'map',expandMap:'map',guideMap:'map',
  primaryHint:'primary',alternateHint:'secondary',leaveCar:'exit',exit:'exit',profileButton:'profile',
  shareRoof:'share',shareHere:'share',shareBuild:'share',invite:'share',copyHere:'copy',copyMoment:'copy',playNow:'spawn',
  guideFeedback:'feedback',guideFeature:'feature',knockoutFeedback:'feedback',knockoutFeature:'feature',
  knockoutShare:'share',knockoutRespawn:'respawn',knockoutCity:'change_city',restoreGuides:'controls',cityPlay:'spawn',
  buildMode:'build',modeBuild:'build',modePlay:'map',builderCard:'profile',continueBuild:'build',buildList:'build',allDrafts:'build',
  chooseAnother:'upload',uploadRevision:'upload',uploadExisting:'upload',downloadAgain:'download',downloadSaved:'download',needHelp:'help',
  atlasPlus:'zoom',atlasMinus:'zoom',uploadBuild:'upload',uploadFinished:'upload',publishBuild:'publish',reserveCity:'reserve',releaseCity:'release',
  creatorBack:'close',closeSheet:'close',closeBuildPanel:'close',cityDownload:'download',kitButton:'download',cityKit:'download',cityBlock:'block',cityDistrict:'district',buildProgress:'build',edgeBuild:'build',
  closer:'zoom',further:'zoom',touchMode:'controls',keyboardMode:'controls',soloView:'controls',dualView:'controls'
}
const norm=(a,b)=>Math.max(0,Math.min(1000,Math.round(a*1000/b)))
const angle=x=>((Math.round(x*180/Math.PI)%360+540)%360)-180
const toolOf=id=>!id?'empty':Object.hasOwn(EQUIPMENT,id)?id:'other'
const kmh=v=>Math.min(500,Math.round(Math.abs(v||0)*3.6))
function subject(c,id){
  const t=c?.target
  if(!t)return 'none'
  if(t.armed?.police||t.responseGuard)return 'officer'
  if(t.limbs||id==='hug'||id==='plead')return 'person'
  if(t.bike||t.boat||t.vx!=null||id==='board'||id==='exit')return 'car'
  if(id==='activity')return 'activity'
  if(id==='purchase')return 'shop'
  if(id==='pet')return 'animal'
  if(id?.startsWith('gear:'))return 'weapon'
  if(id==='take'||id==='claim'||id==='pickup')return 'item'
  if(id==='door'||t.door)return 'door'
  if(t.glass||t.window)return 'window'
  if(t.wall)return 'wall'
  return 'object'
}
function transport(car){
  if(car?.boat)return 'boat'
  if(car?.bus)return 'bus'
  if(car?.bike)return 'bike'
  if(car?.police||car?.kind==='patrol')return 'patrol'
  return ['cart','truck','heavy'].includes(car?.kind)?car.kind:'car'
}
export function observePlay(track){
  const totals=track.progress
  const skip=()=>{}
  if(!totals)return {frame:skip,key:skip,stat:skip,action:skip,attempt:skip,contact:skip,spawn:skip,hit:skip}
  const action=id=>track('action',{verb:actionName(id)})
  const isOn=track.enabled
  let focussed,command,serial=0,focusCooldown=0
  const targets=new WeakMap()
  function targetOf(t){
    if(!t||typeof t!=='object')return 0
    if(!targets.has(t))targets.set(t,++serial)
    return targets.get(t)
  }
  function hit(person,id){
    if(isOn())track('hit',{what:subject({target:person}),tool:toolOf(id),target:targetOf(person)})
  }
  // Only game command IDs. Do not inspect any form fields, text nodes,
  // user content, editor data or arbitrary keypresses.
  globalThis.document?.addEventListener('pointerdown',e=>{
    if(!isOn()||!['touch','mouse','pen'].includes(e.pointerType))return
    const button=e.target?.closest?.('button')
    if(!button||button.disabled||button.closest('#feedbackDialog,#traceInvite,#journeyChoice,form'))return
    if(track.replay&&!Object.hasOwn(buttons,button.id))return
    const ui=Object.hasOwn(buttons,button.id)?buttons[button.id]:button.classList.contains('close')?'close':'other'
    track('button',{ui,x:norm(e.clientX,innerWidth),y:norm(e.clientY,innerHeight),input:e.pointerType})
  },{capture:true,passive:true})
  const held=new Set()
  function key(e,down){
    if(!isOn()||e.isComposing||e.metaKey||e.altKey||e.ctrlKey||e.target?.isContentEditable||
      /^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName)||!Object.hasOwn(commands,e.code))return
    if(!down&&!held.has(e.code))return
    if(down)held.add(e.code);else held.delete(e.code)
    track('key',{key:commands[e.code],down})
  }
  function stat(stat,delta,total){
    if(stat==='cash')totals[delta>0?'earned':'spent']+=Math.abs(delta)
    track('stat',{stat,delta,total})
  }
  function attempt(c,id){
    if(isOn())track('attempt',{what:subject(c,id),verb:actionName(id),target:targetOf(c?.target)})
  }
  function refused(id,reason){
    if(!track.replay||!isOn())return
    const verb=actionName(id)
    const feature=verb==='board'||verb==='drive'||verb==='try_door'?'drive':verb==='shoot'?'shoot':
      verb==='aim'?'aim':verb==='break'?'damage':'interact'
    track('feature',{feature,stage:'failure',reason})
  }
  function contact(kind,speed){
    const type=kind==='drift'||kind==='slide'?kind:'crash'
    track(type,{kind,speed:kmh(speed)})
  }
  let drive=false,room=false,onRoof=false,onVault=false,playing=false,store=false,two=false,looking=false,scope=false
  let equipped,firing=false,lastPitch,viewZoom=0,heat=0,totalTime=0,driving=0,walking=0,dual=0,solo=0,metres=0
  let timer=0,frames=0,slow=0,reading=0,lastX,lastZ,lastView,first=true
  function spawn(city){
    drive=room=onRoof=onVault=playing=store=two=looking=scope=false
    equipped=lastPitch=undefined;firing=false;heat=viewZoom=0
    focussed=command=undefined
    held.clear()
    first=true
    track('spawn',{city})
  }
  function snapshot(){
    totals.active=Math.round(totalTime*1000);totals.metres=Math.round(metres)
    totals.driveMs=Math.round(driving*1000);totals.walkMs=Math.round(walking*1000)
    totals.dualMs=Math.round(dual*1000);totals.soloMs=Math.round(solo*1000)
  }
  track.beforePacket=snapshot
  function frame(dt,p,city,v,rail,inside,roof,g,view,stars,hp,c,aim,zoom,vault,active,shop,distance,look,tool,automatic,pitch=0){
    const vehicle=!!(v.driving||rail?.driving)
    if(drive!==vehicle){
      drive=vehicle
      if(drive){
        action('drive')
        track('drive',{vehicle:rail?.driving?'train':transport(v.occupied)})
      }else track('exit')
    }
    if(!room&&inside)track('interior')
    if(!onRoof&&roof)track('roof')
    if(!onVault&&vault)action('vault')
    if(!playing&&active)track('challenge')
    if(!store&&shop)track('shop')
    if(!looking&&look)track('look')
    if(!scope&&aim||!viewZoom&&zoom)track('zoom',{aim:+aim})
    if(isOn()){
      if(scope!==aim)track('aim',{on:+aim})
      if(equipped!==tool){equipped=tool;track('gear',{tool:toolOf(tool)})}
      if(firing!==!!automatic){firing=!!automatic;track('fire',{tool:toolOf(tool),held:+firing})}
    }
    room=!!inside;onRoof=roof;onVault=vault;playing=active;store=shop;looking=look;scope=aim;viewZoom=zoom
    if(heat!==stars){heat=stars;track('pursuit',{stars})}
    const both=!!(g.left&&g.right)
    if(!two&&both)track('dual',{mode:drive?'drive':'walk'})
    two=both
    focusCooldown-=dt
    if(isOn()&&focusCooldown<=0&&(c?.target!==focussed||command!==c?.primary?.id)){
      focusCooldown=.15
      focussed=c?.target;command=c?.primary?.id
      track('focus',{what:subject(c,command),verb:actionName(command),target:targetOf(focussed)})
    }
    // Accumulate scalars only between samples. Ignore map jumps, resets
    // and teleports instead of counting those as walking or driving.
    totalTime+=dt
    if(!first&&distance<=dt*(vehicle?120:22)+.35)metres+=distance
    if(vehicle)driving+=dt
    else if(distance>.001&&distance<=dt*22+.35)walking+=dt
    if(both)dual+=dt
    else if(g.left||g.right)solo+=dt
    timer+=dt;reading+=dt;frames++
    if(dt>.05)slow++
    if(timer<1&&!first)return
    const fps=Math.min(300,Math.round(frames/timer))
    if(timer>=1){
      totals.fpsSum+=fps;totals.fpsSamples++;totals.slow+=slow
      if(reading>=10){
        track('pulse',{active:Math.round(totalTime*1000),fps,slow})
        reading=0
      }
      timer=frames=slow=0
    }
    snapshot()
    track.changed()
    if(isOn()&&!track.replay){
      const gx=Math.round(p.x*10),gz=Math.round(p.z*10),yaw=angle(view)
      const elevation=angle(pitch)
      if(first||lastPitch!==elevation||lastView!==yaw){
        track('camera',{pitch:elevation,view:yaw});lastPitch=elevation
      }
      if(first||lastX!==gx||lastZ!==gz||yaw!==lastView||!reading){
        const stop=!inside&&nearbyStop(city,p.x,p.z)
        if(stop&&!totals.places.includes(stop))totals.places.push(stop)
        track('state',{city,mode:rail?.active?'train':vehicle?'drive':v.active?'ride':inside?'indoor':p.swimming?'swim':'walk',
          gx,gz,height:Math.round((p.level||0)*10),dir:angle(p.angle),view:yaw,speed:kmh(v.speed)*(v.occupied?.speed<0?-1:1),
          metres:totals.metres,hp,wanted:stars})
        lastX=gx;lastZ=gz;lastView=yaw
      }
    }
    first=false
  }
  return {frame,key,stat,action,attempt,contact,spawn,hit,refused}
}
