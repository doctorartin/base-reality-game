import {bindStudio,openStudio,identify,afterStart,studioOpen} from './creator/studio.js'
import {sharedMap} from './creator/runtime.js'
import {draftViews,inspectionTools} from './creator/views.js'
import {requested,classic} from './creator/store.js'
import {fieldPose} from './central/field-motion.js'
import {crowdPass} from './central/crowd-pass.js'
import {travellerPose} from './central/avatar.js'
import {prepareStation,stationWeather} from './central/render-station.js'
import {routines} from './daily.js'
import {evasion,escapeEncounter,escapeHearts} from './evasion.js'
import {radar} from './radar.js'
import {sound} from './soundscape.js'
import {gestures} from './gestures.js'
import {propPlay} from './prop-play.js'
import {downpipes} from './downpipes.js'
import {terrain} from './terrain.js'
import {vaulting} from './vault.js'
import {grapple} from './grapple.js'
import {bindCommunity,controlsUsed,event,entryPlan,journey,sharingLoop,shared,escapeTest} from './community.js'
import {action,choice,personChoice,actionHints} from './interaction.js'
import {actionLabel,mapShortcut} from './input-context.js'
import {vistaPlay} from './vista-play.js'
import {patrols} from './patrol.js'
import {descent} from './descent.js'
import {objectActions,actionPose} from './art-actions.js'
import {clearArt} from './mesh-load.js'
import {expansionLife} from './expansion-life.js'
import {enableStreets} from './areas.js'
enableStreets()
import historic from '../studio/ebbas/historical.zip'
import {enableEbbasCandidate} from './ebbas-candidate.js'
import {rundelen} from './malmo/ellenbogen.js'
enableEbbasCandidate(true,historic,false,rundelen)
import {offerStreet} from './neptuni-entry.js'
offerStreet()
import {offerStreetReferences} from './reach-evidence.js'
offerStreetReferences()
import {cityOpening,openingPose} from './city-opening.js'
import {litterBin} from './litter-bin.js'
import {inkSurface} from './ink.js'
import {createDog,walkDog,releaseLead} from './station-dog.js'
import {approachStep} from './approach.js'
import {intersects} from './layout.js'
import { seating } from './seat.js'
import {arcade,ranged} from './arcade.js'
import { wallet } from './wallet.js'
import {splash} from './splash.js'
import { ride } from './ride.js'
import {play} from './play-options.js'
import {outline,chooseContact,focusAngle} from './focus.js'
import { contributions } from './contributions.js'
import { collisionBoxes, spawn } from './quay-profile.js'
import { atQuayEdge, quay, inQuay } from './quay.js'
import * as cue from './cue.js'
import { bridgeDive, walkingBoxes, moveOutside, swimWalls, swimLevel, fallingPose } from './canal.js'
import { PlayerLook } from './head.js'
import { visit, measure, reporting } from './playtest.js'
import { FrameSample } from './sample.js'
import { actor, pose } from './people.js'
import { keepsakes } from './keepsakes.js'
import { advance, dist, social, orbit, interactionView, reach, arcadeReach, vistaReach, clearTag, unobstructed } from './motion.js'
import { controls } from './controls.js'
import { Budget, density, stairs } from './crowd.js'
import { limits } from './draft.js'
import { station, junction, credit, inJunction } from './blocks.js'
import { onBlock, built, installFootprint } from './exterior.js'
import {buildableAt,stationPaving} from './districts.js'
import {nearEdge,installedStreet,streets,corridors,stationPart} from './areas.js'
import {StreetRepair} from './street-repair.js'
import { stageStreet } from './stage-street.js'
import { makeMap } from './map.js'
import * as T from 'three'
import { appendQuay, outdoors, shellPalette, waitingRoom } from './world.js'
import { atStation } from './station-approaches.js'
import { attachStationExterior } from './station-exterior.js'
import { slot,validate } from './layout.js'
import { cityEntrances,closestDoor,sightDoor } from './entrances.js'
import {interiorKit} from './interior-kit.js'
import {windowPlay} from './window-play.js'
import {roofWalk,ebbaPerch} from './roof-walk.js'
import {landingHealth,landing,lookout,furnishLobby} from './loft.js'
import {streetPlay} from './street-play.js'

import {liftAt,otherFloor} from './stockholm/skywalk.js'
import {edgeDistance} from './stockholm/streets.js'
import {vehicleMargin} from './playable.js'
import {pedestrians} from './malmo/life.js'
import {parking,copyVehicle} from './malmo/parking.js'
import {southMap} from './malmo/cartography.js'
import {market} from './malmo/stall.js'
import {district as makeMalmo} from './malmo/model.js'
import {pin as malmoPin,edge as malmoEdge} from './malmo/places.js'
import {S,stockholmStop,nearestStop,landingAt} from './stockholm/places.js'
import {districtPlay,bounds as stockholmBounds,ground as stockholmFloor} from './stockholm/play.js'
import portraits from './residents.webp'
import study from './character-study.webp'
import {residentAtlas} from './resident-skin.js'
import {playHealth} from './play-health.js'
import {version} from '../package.json'
import {names,prizes} from './cameos.js'
const el = (id) => document.getElementById(id)
const canvas = el('view'),
  editor = el('editor'),
  guide = el('guide')
let acquired = false
let stopInput
measure(() => stopInput?.())
function finishLoading(){
  const screen=el('loadingScreen')
  screen.hidden=true
  screen.replaceChildren()
}
async function start() {
  journey.begin()
  residentAtlas(portraits,study)
  el('gameVersion').textContent='Base Reality · v'+version
  // Only the standalone Stockholm playtest supplies a fallback. Hosted links
  // keep their original query and the normal default landing.
  let initialStock=stockholmStop(entryPlan.area)
  el('loadPhase').textContent=initialStock?'Building Stockholm…':'Building Malmö Junction…'
  const renderer = new T.WebGLRenderer({ canvas, stencil:true, antialias: true, powerPreference: 'high-performance' })
  acquired = true
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const camera = new T.PerspectiveCamera(65, 1, 0.045, 130)
  camera.rotation.order = 'YXZ'
  await prepareStation()
  const outside = outdoors(true),
    player = actor(outside.scene, 0, -6, 10, Math.PI - 0.57)
  const localLight=stationWeather(outside);localLight(player)
  const account=requested?null:bindCommunity(player)
  const created=sharedMap(outside,player,identify,bindStreet)
  let creatorTarget=null,enteringPlace=false
  const dogWalker=outside.people.find(p=>p.studyBag&&p.head)
  const dog=dogWalker&&createDog(dogWalker,outside.scene)
  let dogDown=0,dogGround=0
  outside.dogTarget=dog
  outside.hitDog=()=>{
    if(!dog||dogDown||!dog.visible)return
    dogDown=.001;dogGround=dog.position.y;releaseLead(dogWalker,true)
    balance.social(false);updateStats();reactions.claim(dogWalker)
  }
  const stationExterior = attachStationExterior(outside.block, shellPalette)
  if (stationExterior) outside.boxes.push(...stationExterior.userData.barriers)
  const stationGround = (x,z) => !!stationExterior && (atStation(x,z)||stationPaving(x,z))
  // A restored context has empty GPU targets. Repaint the cached sun map once
  // the actual street is visible, even if restoration occurred in Atlas.
  let restoreSun = false
  const balance = wallet(play.wallet)
  const rewards=prizes(outside,player,balance,notify,updateStats)
  const props=play.wallet && keepsakes(outside.scene,player,balance,outside.people,outside.boxes)
  const bins=[[-66,-8,'armor'],[-46,4,'coins'],[-18,4,'kit'],[14,6,'armor'],[34,-8,'coins'],[50,4,'kit'],[62,6,'armor'],[-34,4],[26,4]].map(([x,z,reward])=>{
    const model=litterBin()
    model.position.set(x,0,z)
    outside.scene.add(model)
    return {x,z,w:.55,d:.55,h:1.05,kind:'bin',reward,model,lid:model.getObjectByName('Lid')}
  })
  outside.boxes.push(...bins)
  props?.leaves.park([],bins)
  el('wallet').hidden = !play.wallet
  const glass=windowPlay(player,outside),roof=roofWalk(player,outside),deck=landing(outside.scene)
  const streetFX=streetPlay(outside,player)
  const vista=props?.rooftop(0,-100,0),vistaFX=vistaPlay(outside)
  const artActions=objectActions()
  const hook=grapple(outside,player)
  let routeFocus=null,artFocus,roomArt,sitePlan,falling=null
  let pane,pipe,pet,selectedProp,scenery,high,trip,oldRoom
  function leaveRoof(){
    gesture.reset()
    hook.reset()
    vault.reset();lowerStep.reset();drains.reset()
    roof.reset()
    deck.show(null)
    high=trip=oldRoom=falling=null
    room?.lift(0,0)
    pipe=pane=scenery=null
    player.rooftop=false
    player.g.visible=true
    player.level=0
  }
  const seat=seating(player),spray=splash(outside.scene)
  let pickup=false,order=null
  const populate=expansionLife(outside)
  const vehicle = play.car && ride(outside,player,notify,(car,occupied)=>{
    if(!toys.crash(car))return false
    if(occupied){
      hp=0;player.action='down';player.g.visible=true;player.t=0;release();hud()
      notify('Fatal crash · Tap Reset',Infinity)
    }
    return true
  },camera)
  let board = false, playful=null
  // The station and installed quay share the same walkable ground guard.
  const vault=vaulting(player),groundMesh=terrain(outside.block,outside.boxes)
  const lowerStep=descent(player,groundMesh)
  const drains=downpipes(outside,player,groundMesh)
  const toys=arcade(outside,player,safeStep,vehicle,vistaFX,p=>{
    reactions.witness(p);balance.social(false,p);props.drop(p,false);updateStats()
  },artActions.box)
  el('carHelp').hidden = !play.car
  el('canalHelp').hidden = !play.dive
  el('leaveCar').onclick = leaveVehicle
  function leaveVehicle() {
    if (!paused() && vehicle && vehicle.exit()) release()
  }
  const pavements = walkingBoxes(outside.boxes)
  const outsideCount=outside.boxes.length, walkingCount=pavements.length
  const exteriorBarriers=[]
  let detach, installed
  const gaze = new PlayerLook(player.trunk)
  const stall=props?market(outside.scene,player,balance,props,el,release,updateStats):null
  let stallTarget=false
  const picker = el('picker')
  let north,stockActive=false,stockHome,malmo,loadingSouth
  // Seeing a landmark across the harbour must not increase arcade reach.
  const actionRange=()=>stockActive?720:high?.district?Math.hypot(player.level,130):130
  function respectKits(){
    if(!malmo)return
    const units=streets.filter(u=>u.loaded)
    if(installed)units.push(quay)
    malmo.cover(units)
  }
  async function loadSouth(){
    malmo=outside.malmo=await (loadingSouth??=makeMalmo(outside))
    if(!malmo.registered&&props){props.leaves.park([],malmo.items.bins);malmo.registered=true}
    malmo.life??=pedestrians(malmo,outside)
    respectKits()
    if(vehicle&&!malmo.fleet){
      const bays=parking(malmo,outside,vehicle,[exteriorBarriers,outside.boxes,pavements])
      exteriorBarriers.push(...bays)
      outside.boxes.push(...bays)
      pavements.push(...bays)
    }
    map.south=await southMap()
  }
  const stockLift=el('stockLift')
  function liftAction(){
    if(!stockActive||inside||!hp||falling||player.action||seat.active||vehicle.active||
      input.pinching||overview>.1||lens||order||balance.picking||gesture.active)return null
    const end=liftAt(player.x-S,player.z-S,player.level)
    return end&&!outside.people.some(p=>p.angry)?end:null
  }
  stockLift.onclick=()=>{
    if(paused())return
    const here=liftAction()
    if(!here)return
    const dest=otherFloor(here)
    if(!arriveStockholm({...dest,spawn:[dest.x+S,dest.z+S]})){
      notify('Landing busy · Try again in a moment',1800)
      return
    }
    stockLift.hidden=true
    notify(dest.name+(dest.y>0?' · Lookout':' · Street level'),1700)
  }
  function leaveStockholm(){
    if(!stockActive)return
    stockActive=false;stockHome=null;stockLift.hidden=true
    north.select(false);map.invalidate()
  }
  function arriveStockholm(stop){
    const landing=north.landing(stop)
    if(!landing)return false
    leaveRoof();seat.reset();release();gaze.reset()
    pickup=board=false;near=null;lens=zoomed=overview=0;opening=unbuilt=false
    displayYaw=yaw=stop.yaw;pitch=stop.pitch
    Object.assign(player,landing)
    stockActive=true;stockHome=stop
    localLight(player)
    north.select(true)
    map.invalidate()
    return true
  }
  async function startStockholm(stop,first=false){
    try{
      if(!north){
        if(!first)await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
        north=await districtPlay(outside,camera,vehicle,map)
        exteriorBarriers.push(...north.apron)
        outside.boxes.push(...north.apron)
        pavements.push(...north.apron)
      }
      return arriveStockholm(stop)
    }catch(error){
      console.error('Stockholm setup',error)
      health.issue('frame','.stockholm')
      return false
    }
  }
  const map = await makeMap(outside.scene,function spawnHere(x,z){
    // Spawn at a tested landing in the selected block. A green roof,
    // canal boundary or moved car never becomes a spawn point.
    if(inside||falling||vehicle.active||balance.picking||player.action||!hp||
      outside.people.some(p=>p.angry))return false
    const stop=landingAt(x,z)
    if(stop){
      if(entryPlan.play&&stop.id==='STO-SERGELS-TORG'){
        const target={...stop,...openingPose({city:'stockholm'})}
        const meet=ok=>{if(ok)startMeeting('stockholm');return ok}
        return north?meet(arriveStockholm(target)):startStockholm(target).then(meet)
      }
      return north?arriveStockholm(stop):startStockholm(stop)
    }
    const stopM=malmoPin(x,z)
    if(!stopM&&!onBlock(x,z)&&!installedStreet(x,z)&&!(installed&&inQuay(x,z)))return false
    if(!malmo)return loadSouth().then(()=>spawnHere(x,z))
    if(stopM&&!malmo.nav.safe(x,z))return false
    const atCentral=entryPlan.play&&x===-6&&z===10
    if(atCentral){const pose=openingPose({city:'malmo'});x=pose.x;z=pose.z}
    const target={x,z,w:.76,d:.76}
    if(pavements.some(b=>!b.broken&&intersects(target,b))||
       outside.people.some(p=>Math.hypot(x-p.x,z-p.z)<.78))return false
    leaveStockholm()
    leaveRoof();seat.reset();release();gaze.reset()
    pickup=board=false;near=null;zoomed=overview=0;opening=false
    displayYaw=yaw=stopM?.yaw??installedStreet(x,z)?.viewYaw ?? (inQuay(x,z)?-2.65:-.57)
    pitch=stopM?.pitch??installedStreet(x,z)?.viewPitch??.12
    Object.assign(player,{x,z,level:0,angle:yaw+Math.PI,pace:0,dive:0,swimming:false})
    if(atCentral){placeOpening(openingPose({city:'malmo'}));startMeeting('malmo')}
    return true
  })
  map.places=created
  canvas.addEventListener('webglcontextrestored', () => { restoreSun = true;map.invalidate() })
  player.nwField='player'
  const resident=outside.people[3]
  if(resident?.home[0]===-17&&resident?.home[1]===8)resident.nwField='walker'
  const startPatrol=outside.people.length
  const patrol=patrols(outside,player)
  const testPatrol=escapeTest?outside.people.slice(startPatrol):null
  let encounter=null
  const drawPeople=crowdPass(outside,camera,player,renderer)
  const routinesToday=routines(outside,vehicle)
  const dodge=evasion(player,outside.scene)
  const hearts=escapeTest?escapeHearts(el('hp'),player,camera):null
  let armor=0
  const compass=radar(map,player,outside.people)
  const reactions = social(player, outside.people, outside.boxes, (attacker,bullet=false,arcade=false) => {
    if(attacker)compass.warn(attacker)
    if(bullet&&!dodge.fire(attacker,arcade))return null
    const loss=arcade?(bullet?10:5):20
    if(armor>0){
      armor=Math.max(0,armor-loss);hud();sound.play('armor')
      notify(armor?'Armor absorbed the hit':'Armor depleted',800)
      return null
    }
    if(hp<=loss||balance.item?.id!=='wallet')balance.cancel()
    hp = Math.max(0, hp - loss)
    hud()
    if(!hearts||!hp)notify(hp ? 'Hit!  −20 health' : 'Knocked out. Tap Reset.', hp ? 850 : Infinity)
    return hp === 0
  },(hug,person,special,origin)=>{
    const moment=tour?.contact(hug,person,special,gesture.kind==='slam',origin)
    if(!moment)journey.action(hug?'hug':gesture.kind==='slam'?'slam':special&&ranged(balance.equipped)?'shoot':'attack')
    health.discover(hug?'hug':'attack')
    if(!hug&&special&&ranged(balance.equipped))health.discover('shoot')
    balance.social(hug,person)
    // A wallet next to the key ring competes for the same tap.
    const droppedKeys=moment?.endsWith('-punch')
    if(!hug&&props&&!droppedKeys){
      const trick=special&&ranged(balance.equipped)
      if(trick)toys.impact(balance.equipped,person)
      const item=props.drop(person,special&&!trick)
      if(item?.id==='pop')notify('Sund pistol dropped · Look by their feet',1200)
      else if(!item&&props.carrier(person))notify('No space to drop here',950)
    }
    updateStats()
    // Let witnesses react before they rush the single pickup lane.
    if(droppedKeys)return {alertDelay:3}
  },notify)
  const meets=new Map()
  let tour=null,tourTarget=null,gestureVerb=''
  function startMeeting(city,moment=''){
    if(tour&&tour.city!==city)tour.leave()
    if(!meets.has(city))meets.set(city,cityOpening(city,outside,player,vehicle,pavements,rewards,id=>{
      journey.action(id)
      sharingLoop.payoff(id)
    },notify))
    tour=meets.get(city)
    tour.start(moment)
    tourTarget=null
    sharingLoop.city(city,true)
  }
  const gesture=gestures(player)
  const views=new WeakMap()
  function framedView(frame){
    if(!views.has(frame)){
      const probe=new T.Vector3()
      const clear=(from,to)=>{
        if(!unobstructed(from,to,boxes,null,to.y))return false
        probe.copy(to)
        const guard=stockActive?north.city.nav:groundMesh
        guard.protect(from.x,from.y,from.z,probe)
        if(!stockActive)malmo?.nav.protect(from.x,from.y,from.z,probe)
        return probe.distanceToSquared(to)<1e-6
      }
      views.set(frame,interactionView(frame,displayYaw,player.level||0,camera.aspect,clear))
    }
    return views.get(frame)
  }
  const objects=propPlay({p:player,outside,gesture,seat,vehicle,streetFX,props,balance,reactions,notify,updateStats,
    boxes:pavements,safe:safeStep,heal(){hp=Math.min(100,hp+8);hud()}})
  function perform(kind,point,effect,opts){
    if(gesture.start(kind,point,inside?boxes:pavements,effect,opts))release()
    else notify('Step closer for a clear approach',1100)
  }
  let lastStreet=[-6,10]
  let unbuilt = false,
    overview = 0,
    displayYaw = 0
  const doors=cityEntrances()
  const layouts=new Map()
  let doorway,editing
  let room,
    inside = false,
    returnPose,
    boxes = outside.boxes
  const clamp = T.MathUtils.clamp
  let scale = 1
  function resize() {
    const w = innerWidth,
      h = innerHeight
    camera.aspect = w / h
    camera.fov = clamp(72 / Math.sqrt(camera.aspect), 60, 91)
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5, Math.sqrt(1450000 / (w * h))) * scale)
    renderer.setSize(w, h, false)
  }
  const full=el('fullscreen')
  function syncFullscreen(){
    const active=!!(document.fullscreenElement||document.webkitFullscreenElement)
    full.title=active?'Exit fullscreen':'Enter fullscreen'
    full.setAttribute('aria-label',full.title)
    full.setAttribute('aria-pressed',String(active))
    resize()
  }
  full.onclick=async()=>{
    try{
      if(document.fullscreenElement||document.webkitFullscreenElement)
        await (document.exitFullscreen||document.webkitExitFullscreen).call(document)
      else{
        const root=document.documentElement
        if(root.requestFullscreen)await root.requestFullscreen({navigationUI:'hide'})
        else await root.webkitRequestFullscreen()
      }
      syncFullscreen()
    }catch{notify('Fullscreen unavailable here. Try opening the game in Chrome or adding it to your Home Screen.',4200)}
  }
  document.addEventListener('fullscreenchange',syncFullscreen)
  document.addEventListener('webkitfullscreenchange',syncFullscreen)
  window.addEventListener('resize', resize)
  resize()
  let yaw,
    pitch,
    hp,
    near,
    noticeUntil = 0
  const keys = new Set(),
    budget = new Budget()
  let lens=0,inspect=0,shade=0
  const reticle=document.createElement('div')
  reticle.id='reticle'
  reticle.hidden=true
  canvas.after(reticle)
  const freePulse={free:true}
  const lookVector=new T.Vector3()
  let zoomed = 0,
    opening = false
  const paused = () =>
    studioOpen() || stall?.open || reporting() || el('playerCard').open || !picker.hidden || editor.open || guide.open || opening || document.hidden
  const health=playHealth(canvas,version,event,{paused})
  sound.onFailure(()=>health.issue('audio'))
  function zoom(delta) {
    if (inside || roof.active || high || player.action || vehicle.active) return
    order=null
    zoomed = clamp(zoomed + delta, 0, 1)
  }
  function turn(dx) {
    yaw -= dx * (+el('sense').value / 100) * 0.0175
    if (!player.action) player.angle = yaw + Math.PI
  }
  const zoomScale=()=>1+inspect*2.35+(balance.equipped==='vista'?6.5:1.45)*lens
  let interaction=null, aim=null, pointed=false
  const hints=actionHints(el)
  const openAction=action('open','Open door'), buildAction=action('build',classic?'Edit room':'Build interior')
  const propUse=op=>['sit','polish','spin','fruit','clean','locate'].includes(op.id)
  function menuForTarget(){
    if(!hp||order||player.action||gesture.active||trip||falling||balance.picking||hook.moving||
      dodge.rolling||lowerStep.active||drains.moving||vault.active||vehicle.active||seat.active)return null
    if(creatorTarget)return creatorTarget.menu
    if(stallTarget)return stall.menu
    if(tourTarget)return tour.menu(tourTarget)
    if(routeFocus){
      const inspect=action('inspect','Inspect')
      if(routeFocus==='hook')return choice(hook.highlight,action('hook',hook.down?'Rappel':'Grapple up'),inspect)
      if(routeFocus==='return')return choice(deck.mesh,action('return','Return to lobby'),inspect)
      const lift=routeFocus==='lift'
      const other=lift?action('tag','Tag lift',-1):action('slide','Slide rail')
      return sitePlan?choice(routeFocus,action('up',lift?'Ride lift':'Climb stairs'),other):choice(routeFocus,other)
    }
    if(artFocus){
      const m=artFocus,b=artActions.physical(m),rule=m.userData.rule
      if(b)return {...objects.actions({object:b}),target:m,note:rule.name}
      const help=artActions.action(m,false)
      if(m.userData.damaged)return choice(m,action('repair','Repair',balance.rewardAvailable(m)?1:0),null,rule.name)
      const verb=help==='request'?'Request green':help[0].toUpperCase()+help.slice(1)
      const damage=help==='request'?action('disable','Disable',-1):action('break','Break',-1)
      return choice(m,action(help,verb),damage,rule.name)
    }
    if(pipe)return choice(pipe,action('climb',high?'Climb down':'Climb up'),action('inspect','Inspect'))
    if(pet){
      const armed=ranged(balance.equipped)
      const hit=armed?action('shoot','Fire',balance.equipped==='puff'?0:-1):action('kick','Kick',-1)
      const pat=action('pet','Pet dog')
      return armed?choice(pet,hit,dist(player,dog.position)<2.33?pat:null):choice(pet,pat,hit)
    }
    if(pane){
      if(pane.broken)return choice(pane,action('repair','Repair'),action('rattle','Rattle'))
      return choice(pane,action('knock',balance.equipped==='bat'?'Crack':'Knock'),action('wave','Wave'))
    }
    if(doorway)return choice(doorway,openAction,doorway.placeRoof?null:created.roomKey(doorway.slot)?action('build','View build'):buildAction,doorway.label)
    if(pickup){
      const p=pickup
      if(p.shrub&&!p.claimed)return choice(p,action('search',p.bin?'Search bin':'Search leaves'))
      const take=action('take',p.id==='wallet'?'Take wallet':p.supply?'Collect '+p.label:'Equip '+p.label,p.find||p.claimed?0:-1)
      if(p===vista&&high&&dist(player,high)<1.12)return choice(p,take,action('return','Return to lobby'))
      return choice(p,take,p.find?null:action('give','Return',1))
    }
    if(board?.tesla&&board.locked)return choice(board,action('tryDoor','Try door'),null,'Tesla · Locked')
    if(board?.tesla)return choice(board,action('board','Drive Tesla'),null,'Roadster · Impact flip')
    if(board)return choice(board,action('board',board.bike?'Ride bike':board.bus?'Board bus':
      board.pilot?'Take car':'Drive car',board.pilot?-1:0))
    if(near){
      const weapon=ranged(balance.equipped)?'Fire '+balance.equipment.label:balance.equipment?.branch?'Swing branch':
        balance.equipped==='bat'?'Bat bonk':''
      if(player.rooftop)return choice(near,action('attack',weapon,balance.equipped==='puff'?0:-1))
      const note=near.guest?names[near.guest]:dist(player,near)>=reach&&!ranged(balance.equipped)?'Walk to pedestrian':''
      return personChoice(near,weapon,reactions.asked,balance.rewardAvailable(near)?1:0,note,balance.equipped==='puff')
    }
    if(selectedProp)return objects.actions(selectedProp)
    const drop=canDrop()&&!lens?action('drop','Drop '+balance.equipment.label):null
    if(playful){
      const hit=playful!==freePulse&&playful!==toys.floor
      return choice(playful,action('fire',balance.equipped==='puff'?'Pulse':'Fire',hit?-1:0),hit?null:drop)
    }
    return drop?choice(balance.equipment,drop):null
  }
  // An unmarked stretch of ground has no standing selection. Reuse the
  // surface ray only on press, never as a full-scene raycast every frame.
  function offer(point){
    if(interaction)return interaction
    if(!point||point.secondary||scenery!==streetFX||balance.equipped||order||player.action||gesture.active)return null
    if(!Object.hasOwn(point,'surface')){
      point.surface=null
      streetFX.act(camera,true,point,(p,water,b,n)=>{
        if(b)point.surface={...objects.actions({object:b}),target:b}
        else {
          const wall=!water&&Math.abs(n.y)<.24&&p.y>.42&&p.y<2.6+(player.level||0)
          const key=[water?'water':wall?'wall':'paving',Math.round(p.x*2),Math.round(p.y*2),Math.round(p.z*2)].join('/')
          point.surface=water?choice(key,action('touch','Touch water'),action('splash','Splash')):
            wall?choice(key,action('tag','Tag',-1),action('clean','Clean')):choice(key,action('draw','Draw'))
        }
      })
    }
    return point.surface
  }
  function aimAt(p,press=false){
    aim=p&&!lens&&!zoomed&&(!inside||created.current)&&!player.rooftop&&!vehicle.active?
      {x:2*p.x/innerWidth-1,y:1-2*p.y/innerHeight,until:p.mouse?Infinity:performance.now()+470}:null
    if(press){
      targets(0)
      // Tapping the thumb zone keeps the facing target. A direct touch on
      // another eligible object explicitly selects that object.
      if(aim&&!pointed&&!p.mouse){aim=null;targets(0)}
    }
  }
  function flick(x,y){
    if(inside||high||roof.active||player.swimming||vehicle.active||vault.active||lowerStep.active||
      gesture.active||seat.active||balance.picking||trip||drains.moving||player.action||!hp||!dodge.alert)return false
    if(!dodge.begin(x,y,displayYaw))return false
    order=null;lens=0;health.discover('dodge');journey.action('dodge');sound.play('roll');return true
  }
  const input = controls(canvas, {
    immediate:()=>!!lens&&playful===freePulse,
    cue,
    driving:()=>vehicle.active,
    flick,
    begin(driver) {
      driver.yaw = driver.target = -yaw
      driver.face = driver.heading = Math.PI - player.angle
      driver.pitch = 0.074 - pitch
      driver.scoped=!!lens
      driver.precision = (input.precise&&!lens?.69:1)/zoomScale()
      driver.sensitivity = +el('sense').value / 100
    },
    steer(driver) {
      driver.scoped=!!lens
      driver.precision = (input.precise&&!lens?.69:1)/zoomScale()
      driver.sensitivity = +el('sense').value / 100
      displayYaw = yaw = -driver.yaw
      pitch = clamp(0.074 - driver.pitch, lens?-Math.PI/2:inside?-.19:-.58,lens?Math.PI/2:1.18)
    },
    zoom,
    magnify(delta){
      if(zoomed||inside||vehicle.active||player.swimming||seat.active)return
      if(!balance.equipped){
        inspect=clamp(inspect+delta,0,1)
        if(inspect<.03)inspect=0
        return
      }
      if(!ranged(balance.equipped))return
      order=null
      lens=clamp(lens+delta,0,1)
      if(lens<.03)lens=0
    },
    paused,
    look(dx, dy) {
      if(vehicle.active)return vehicle.look(dx,dy)
      const gain=Math.min(1,.17+Math.hypot(dx,dy)*.065)/zoomScale()*(input.precise&&!lens?.69:1)
      yaw -= dx * (+el('sense').value / 100) * 0.0175*gain
      pitch = clamp(pitch - dy * 0.006*gain, lens?-Math.PI/2:inside?-.19:-.58,lens?Math.PI/2:1.18)
    },
    exit: leaveVehicle,
    aim:aimAt, offer,
    movingAim:()=>encounter?.active,
    runningTap: focus => (encounter?.active&&board&&focus===board) || focus===freePulse || (focus===playful&&!!focus) || (focus===near&&!!near&&(encounter?.active||ranged(balance.equipped))),
    act(op,point) {
      const id=op.id
      if(paused()||dodge.rolling||lowerStep.active||gesture.active||drains.moving||vault.active||vehicle.active||player.action||balance.picking||!hp||order||trip||falling||hook.moving)return
      if(creatorTarget&&(id==='make'||id==='change')){
        const target=creatorTarget,asset=created.current,other=id==='change'
        if(target.native&&asset){
          const done=()=>{
            if(!other){
              asset.signal(target.o.next)
              balance.social(false);updateStats()
            }
            journey.action('object');health.discover('object')
          }
          if(target.ink){
            if(other)return perform('brush',target,()=>{target.ink.reset();sound.play('click');done()},{stationary:true})
            const ink=target.ink.stroke(player)
            return perform('tag',ink.center,done,{distance:.49,reach:1.47,ink})
          }
          if(!other&&!target.broken)return perform(actionPose('break'),target,()=>{
            target.break();sound.play('metal',target);done()
          },{distance:.88,reach:1.68})
          return
        }
        const verb=other?target.o.alternate:target.o.primary
        if(!verb||!asset)return
        gestureVerb=verb.motion
        return perform(verb.motion,target,()=>{
          asset.act(target,other,notify,(name,at)=>sound.play(name,at))
          journey.action('object');health.discover('object')
        },{stationary:true})
      }
      if(stallTarget){
        if(id==='browse')stall.show()
        return
      }
      gestureVerb=id
      if(tourTarget){
        tour.act(tourTarget,id)
        return
      }
      if(routeFocus){
        if(routeFocus==='hook'){
          if(id==='inspect')return perform('inspect',hook.highlight.position,()=>{}, {stationary:true})
          const heading=hook.launch()
          if(heading!==undefined){
            journey.action('grapple')
            release();lens=0;displayYaw=yaw=heading;player.angle=heading+Math.PI;pitch=.21
          }
          return
        }
        if(id==='tag'){
          room.tag??=inkSurface(room.scene,{x:.934,signY:1.41,z:-1.185,normal:new T.Vector3(0,0,1),inkWidth:.761,inkHeight:.55,attach:room.tagDoor})
          const ink=room.tag.stroke(player)
          return perform('tag',ink.center,()=>{balance.social(false);updateStats()},{distance:.49,reach:1.47,ink})
        }
        if(id==='slide')return perform('railSlide',{x:-.56,z:-.49},()=>{sound.play('metal')},{distance:.15,reach:1.66})
        if(!sitePlan)return notify('Out of order · No walkable roof',1500)
        if(id==='inspect'){
          return perform('inspect',high,()=>{},{stationary:true})
        }
        if(routeFocus==='return')return descend()
        return ascend(routeFocus)
      }
      if(artFocus){
        const m=artFocus,damage=id==='disable'||id==='break'
        const b=artActions.physical(m)
        if(b){
          objects.act({object:b},propUse(op),inside?{scene:room.scene,boxes}:null)
          if(gesture.active)release()
        }else{
          const pos=m.getWorldPosition(new T.Vector3())
          perform(actionPose(id),pos,()=>{
            artActions.play(m,!damage)
            if(damage||id==='repair'){balance.social(!damage,m);updateStats()}
          },{stationary:player.rooftop||pos.y>2.1,distance:.64,reach:1.55})
        }
        return
      }
      if(pipe){
        if(id==='inspect')return perform('inspect',pipe.mesh?.position||ebbaPerch,()=>{},{stationary:true})
        if(!pipe.museum&&!roof.active){
          drains.start(pipe,!!high);if(drains.moving)journey.action('climb');release();lens=0;return
        }
        if(roof.act(true)){journey.action('climb');high=null;hook.reset();release();lens=0}
        return
      }
      if(pet){
        if(id==='shoot'&&ranged(balance.equipped)){
          const id=balance.equipped
          if(toys.impact(id,{x:dog.position.x,z:dog.position.z,level:dog.position.y-.62})){
            player.angle=Math.atan2(dog.position.x-player.x,dog.position.z-player.z)
            player.pulse=.32
            journey.action('shoot')
            if(id!=='puff')outside.hitDog()
          }
          return
        }
        if(dist(player,dog.position)>=2.33)return notify('Step closer to pet the dog',900)
        perform(id,pet.position,()=>{
          if(id==='pet')dogWalker.dog.wag=1.6
          else{
            dogWalker.dog.startle=.42
            balance.social(false);updateStats();reactions.claim(dogWalker)
          }
        },{dog:dogWalker.dog,distance:id==='kick'?.95:.83,reach:1.13})
        return
      }
      if(pane){
        const strike=id==='knock'||id==='rattle'
        perform(strike?'drum':'wipe',pane.mid,()=>glass.act(strike,balance.equipped),{stationary:true})
        return
      }
      if(scenery&&!near&&!board&&!pickup&&(selectedProp||doorway||!playful&&!balance.equipped)){
        if(doorway){
          openRoom(id==='open')
        }else if(selectedProp){
          objects.act(selectedProp,propUse(op))
          if(gesture.active)release()
        }else{
          const clean=propUse(op)||id==='splash'
          const note=streetFX.act(camera,clean,point,(p,water,b,n)=>{
            if(b)return objects.act({object:b},clean)
            if(!water&&Math.abs(n?.y)<.24&&p.y>.42&&p.y<2.6+(player.level||0))return objects.act({p,n},clean)
            perform(water?'touch':clean?'brush':'draw',p,()=>streetFX.respond(p,n,!clean,null,water),
              {distance:.49,stationary:water})
          })
          if(typeof note==='string'&&note)notify(note,1050)
        }
        return
      }
      if(id==='drop'){
        if(canDrop()&&balance.drop(player)){
          journey.action('drop')
          release()
          notify('Item dropped',850)
        }
        return
      }
      if(pickup){
        if(id==='return'&&pickup===vista&&high&&Math.hypot(high.x-player.x,high.z-player.z)<1.12)return descend()
        if(player.rooftop&&pickup===vista){
          if(balance.start('claim',vista)){pickup=false;release()}
          return
        }
        if(pickup.shrub&&!pickup.claimed){
          if(props.leaves.focus(leafView,pickup,pickup)!==pickup)return
          release()
          order={search:pickup,left:2.2,probe:{w:.64,d:.64}}
          return
        }else if(props.closest(dropX,pickup)!==pickup)return
        if(balance.start(id==='give'?'return':'claim',pickup)){pickup=false;release()}
        return
      }
      if(board){
        const guest=board.pilot?.guest
        const occupied=!!board.pilot
        if(vehicle.enter(bikeOffset)){
          if(occupied){balance.social(false);updateStats()}
          if(guest)notify(names[guest]+' · Midnight electric',2600)
          if(!board.tesla||!board.locked)event("drive")
          board=false
          release()
        }
        return
      }
      if(playful===freePulse){
        if(!ranged(balance.equipped))return
        camera.getWorldDirection(lookVector)
        const kind=balance.equipped
        if(!toys.canPlay(kind))return notify('Recharging…',350)
        const hit=(lens||kind==='vista')?vistaFX.pick(camera,actionRange(),kind!=='puff'):null
        if(hit&&kind==='puff'?toys.impact(kind,hit.p):toys.spark(kind,camera.position,lookVector,actionRange(),hit)){
          journey.action('shoot')
          health.discover('shoot')
          if(kind!=='puff'&&toys.result==='tyre')notify('Tyre hit',750)
          if(hit&&kind!=='puff'&&toys.result==='actor'){
            vistaFX.hit(hit);reactions.witness(hit.p)
            balance.social(false,hit.p);props.drop(hit.p,false);updateStats()
          }
          player.pulse=.32
          player.angle=displayYaw+Math.PI
        }
        return
      }
      if(playful){
        if(seat.active||player.swimming)return
        if(!toys.canPlay('puff'))return notify('Recharging…',450)
        if(playful!==toys.floor&&carOffset(playful)===null)return
        if(playful===toys.floor)camera.getWorldDirection(lookVector)
        if(playful===toys.floor?toys.spark('puff',camera.position,lookVector,actionRange()):toys.impact('puff',playful,displayYaw)){
          journey.action('shoot')
          player.pulse=.32
          if(playful!==toys.floor){balance.social(false);updateStats();reactions.claim(null)}
        }
        return
      }
      if(near)interact(id==='hug'||id==='plead')
    },
  })
  function canDrop(){
    return balance.equipped && !inside && !zoomed && !opening && overview<.32 &&
      !player.action && !balance.picking && !order && !seat.active && !player.swimming && hp>0
  }
  function release() {
    order=null
    input.reset()
    inspect=0
    keys.clear()
    interaction=null
  }
  function notify(message, ms = 2000) {
    el('toast').textContent = actionLabel(message,controlsUsed.touch)
    el('toast').hidden = !message
    noticeUntil = performance.now() + ms
  }
  function updateStats(){
    el('cash').textContent=balance.cash>=1000000?Math.floor(balance.cash/1000000)+'M'+(balance.cash%1000000?'+':''):balance.cash
    el('cash').title='$'+balance.cash.toLocaleString('en-US')
    el('karma').textContent=(balance.karma>0?'+':'')+balance.karma
    el('karma').className=balance.karma<0?'minus':balance.karma>0?'plus':''
    if(play.wallet)el('balance').textContent=balance.summary
  }
  function hud() {
    el('armorMeter').hidden=!armor
    el('armor').textContent=armor
    if(hearts)hearts.sync(hp)
    else el('hp').textContent = hp
    updateStats()
    el('street').textContent = inside ? editing.label : 'Skeppsbron'
    el('city').textContent = inside ? 'Private preview' : 'Malmö Central'
    el('exit').hidden = !inside
  }
  stopInput = release
  function reset() {
    leaveRoof();objects.reset();artActions.reset();streetFX.reset();glass.reset()
    created.primary?.asset?.street?.reset()
    visit.restart()
    release()
    inside = false
    boxes = outside.boxes
    reactions.reset()
    vistaFX.reset();toys.reset();playful=null;lens=player.pulse=0
    seat.reset();pickup=false
    if (vehicle) vehicle.reset()
    board = false
    player.dive = player.bridgeSide = 0
    player.swimming = false
    gaze.reset()
    outside.scene.add(player.g)
    zoomed = overview = 0
    opening = false
    near = null
    unbuilt = false
    yaw = -0.57
    pitch = 0.074
    displayYaw = yaw
    room?.tag?.reset();dodge.reset();armor=0
    if(dog){dog.rotation.z=dogDown=0;releaseLead(dogWalker,false)}
    hp = 100
    hearts?.reset(hp)
    stall?.reset();stallTarget=false
    balance.reset()
    rewards.reset()
    props?.reset()
    if(stockActive&&!arriveStockholm(stockHome))leaveStockholm()
    if(tour){
      tour.reset()
      if(!stockActive&&!tour.stock)placeOpening(openingPose({city:'malmo'}))
    }
    if(encounter&&!stockActive)startEscape()
    sharingLoop.dismiss()
    hud()
    notify('')
  }
  reset()
  bindStudio(release)
  el('reset').onclick = ()=>{reset();if(created.primary)arriveBuild(created.primary)}
  el('loadPhase').textContent='Connecting shared streets…'
  await (account??bindCommunity(player))
  await contributions({resolve:map.open.resolve,
    release,notify,
    checkShellPlacement(unit){
      const at=unit.label+' at X/Z '+unit.center.join(', ')+' m'
      if(!unit.shellScope||!streets.includes(unit)||unit.loaded)
        throw new StreetRepair(at+' · Expected an empty approved parcel, found an unavailable parcel.')
      const bounds=ring=>{
        const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1])
        const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...zs),bottom=Math.max(...zs)
        return {x:(left+right)/2,z:(top+bottom)/2,w:right-left,d:bottom-top}
      }
      const parcel=bounds([...unit.corners,...(unit.neighbors||[]).flatMap(n=>n.footprint)])
      if(outside.boxes.some(box=>intersects(parcel,box))||
        // A pinned child can reference this bundled road while waiting for startup.
        streets.some(other=>other!==unit&&!(unit.bundled&&other.lockedBase===unit&&!other.loaded)&&intersects(parcel,bounds(other.corners))))
        throw new StreetRepair(at+' · Expected an empty parcel, found an existing collision volume or reserved street.')
      // The base also contains scenery without collision boxes. Reject a parcel
      // touching its rendered envelope before allocating or attaching a shell.
      const baseBounds=new T.Box3().setFromObject(outside.block)
      if(parcel.x+parcel.w/2>=baseBounds.min.x && parcel.x-parcel.w/2<=baseBounds.max.x &&
         parcel.z+parcel.d/2>=baseBounds.min.z && parcel.z-parcel.d/2<=baseBounds.max.z)
        throw new StreetRepair(at+' · Expected a separate parcel, found existing rendered scenery.')
    },
    addStreet(unit,mesh,groundRing,barriers=[]){
      const draw=()=>stageStreet(renderer,outside,map,camera,unit,mesh)
      if(unit.stage)unit.stage(outside,barriers,draw)
      else draw()
      if(unit.attached)for(const {group,ids,barriers} of outside.block.userData.bankScenery){
        if(!ids.includes(unit.id))continue
        group.removeFromParent()
        for(const wall of barriers){wall.broken=true;wall.w=wall.d=0}
      }
      if(mesh.userData.shrubs)props?.leaves?.park(mesh.userData.shrubs,mesh.userData.searchBins)
      if(groundRing)unit.corners=groundRing
      drains.add(mesh)
      groundMesh.invalidate()
      artActions.add(mesh,barriers)
      populate(unit,mesh,barriers,vehicle)
      if(mesh.userData.localFleet){
        vehicle?.attachFleet?.(mesh.userData.localFleet,barriers)
        // Pedestrians on the museum street and by the open bike rack, outside the
        // main path between the spawn, the façade and the parked cars.
        for(const [i,u,v] of [[6,24,2],[9,-1.7,-2.83]]){
          const p=actor(outside.scene,i,470.2983-.5216698*u+.8531475*v,-288.9649+.8531475*u+.5216698*v,1.14)
          p.additional=true
          outside.people.push(p)
        }
      }
      exteriorBarriers.push(...barriers)
      pavements.push(...barriers)
      outside.boxes.push(...barriers)
      for(const [i,d] of (mesh.userData.entrances||[]).entries())
        doors.push({...d,label:d.label||unit.label,slot:unit.id+'.entry.'+i})
      unit.loaded=true
      if(unit.cityReach)unit.bundledNeptuni=!!mesh.userData.bundledNeptuni
      respectKits()
      map.invalidate()
      window.dispatchEvent(new Event('quaychange'))
    },
    install(scene,studio){
      const affected=!inside && inQuay(player.x,player.z)
      if(studio || installed?.studio)restoreSun=true
      detach?.()
      installed=studio?{...scene,studio:true}:scene
      detach=studio?studio.attach(outside.block):scene?appendQuay(outside.block,scene):null
      groundMesh.invalidate()
      outside.boxes.length=outsideCount
      pavements.length=walkingCount
      outside.boxes.push(...exteriorBarriers)
      pavements.push(...exteriorBarriers)
      if(scene){
        const walls=collisionBoxes(scene).concat(studio?.barriers || [])
        if(studio)walls.splice(1,1) // The scene now owns the tree at [68,40].
        walls[studio?2:3].seat=Math.PI
        outside.boxes.push(...walls)
        pavements.push(...walls)
      }
      props?.leaves?.planters(studio?.barriers)
      installFootprint(scene?quay:null)
      respectKits()
      map.invalidate()
      window.dispatchEvent(new Event('quaychange'))
      if(affected)reset()
    },
    enter(stationOnly=false,landing=spawn){
      leaveStockholm()
      if(stationOnly)return reset()
      leaveRoof()
      release()
      inside=false
      boxes=outside.boxes
      outside.scene.add(player.g)
      reactions.reset()
      vistaFX.reset();toys.reset();playful=null;lens=player.pulse=0
      seat.reset();pickup=false
      if (vehicle) vehicle.reset()
      board = false
      balance.cancel()
      player.dive=0
      player.swimming=false
      gaze.reset()
      zoomed=overview=0
      opening=false
      near=null
      unbuilt=false
      const stop=malmoPin(...landing)
      displayYaw=yaw=stop?.yaw??installedStreet(...landing)?.viewYaw ?? -2.65
      pitch=stop?.pitch??installedStreet(...landing)?.viewPitch??.12
      Object.assign(player,{x:landing[0],z:landing[1],level:0,angle:yaw+Math.PI,pace:0})
      if(!hp)hp=100
      hud()
    }
  })
  function placeOpening(pose){
    displayYaw=yaw=pose.yaw;pitch=pose.pitch
    Object.assign(player,{x:pose.x,z:pose.z,level:0,angle:pose.angle,pace:0})
  }
  function startEscape(){
    encounter=escapeEncounter(player,testPatrol,outside.boxes,groundMesh,malmo?.nav,vehicle,dodge,notify,outside.people)
    placeOpening(encounter.origin)
    reactions.rehearse(encounter)
  }
  const destination=await created.source()
  if(destination?.site?.city==='stockholm')initialStock=stockholmStop('STO-SERGELS-TORG')
  const planPose=!requested&&entryPlan.play?openingPose(entryPlan):null
  if(initialStock&&!location.hash?.startsWith('#return/')){
    el('loadPhase').textContent='Opening '+initialStock.label+'…'
    if(await startStockholm(planPose?{...initialStock,...planPose}:initialStock,true))event('spawn',initialStock.id)
    else notify('Stockholm could not load · You’re in Malmö',4500)
  }
  if(!stockActive&&destination?.site?.kind!=='area'){
    el('loadPhase').textContent='Opening Malmö…'
    await loadSouth()
  }
  // Explicit map, building, saved draft and sign-in destinations own their
  // landings. A normal entry has exactly one starting pose per city.
  if(planPose&&(initialStock?stockActive:player.x===-6&&player.z===10)){
    if(!stockActive)placeOpening(planPose)
    startMeeting(entryPlan.city,entryPlan.moment)
  }
  if(entryPlan.missing)notify('That moment is no longer available. You’re in '+(stockActive?'Stockholm.':'Malmö.'),6500)
  if(escapeTest)startEscape()
  for (const [id, d] of [
    ['closer', -0.5],
    ['further', 0.5],
  ])
    el(id).onclick = () => {
      zoom(d)
      guide.close()
    }
  window.onblur = release
  document.addEventListener('visibilitychange', release)
  window.addEventListener('resize', release)
  el('globe').onclick = () => {
    if (paused() || inside || input.pinching) return
    release()
    if(created.remote){
      const {site,place}=created.current
      openStudio(place.draft||place.study?{ll:site.mark,point:site.mark,size:site.selection.size,mode:'area'}:{})
    }
    else map.open(player.x, player.z, true)
    event('map')
    health.discover('map')
  }
  if(location.hash?.startsWith('#return/'))map.open(player.x,player.z,true)
  const useDistricts=corridors.length>0&&streets.some(r=>r.cityReach)&&!corridors.some(r=>r.catalog)
  let lastEdge
  function nearbyExpansion(x,z){
    if(stockActive)return null
    if(useDistricts){
      if(!unbuilt)return null
      if(lastEdge&&!lastEdge.zone.unit?.loaded&&Math.hypot(x-lastEdge.x,z-lastEdge.z)<.45)return lastEdge
      const zone=buildableAt(x,z,streets.some(a=>a.cityReach&&a.loaded&&!a.world))
      if(zone)return lastEdge={zone,x,z,label:zone.label}
    }
    const edge=nearEdge(x,z)
    if(useDistricts&&edge?.contract)return true
    return edge
  }
  el('edgeBuild').onclick = () => {
    const edge=nearbyExpansion(player.x,player.z)||(!installed&&atQuayEdge(player.x,player.z))
    if (paused() || input.pinching || inside || !hp || !edge) return
    release()
    if(!classic)return openStudio({city:stockActive?'stockholm':'malmo',mode:'extension'})
    map.open(player.x, player.z, true, edge)
  }
  el('here').onclick = () => {
    if (input.pinching) return
    release()
    opening = true
  }
  window.onkeydown = (e) => {
    if (paused() || input.pinching) return
    if (mapShortcut(e)) {
      e.preventDefault()
      el('globe').click()
      return
    }
    if (!e.repeat) {
      if(e.code==='Space'&&encounter?.active){
        const x=keys.has('KeyD')-keys.has('KeyA'),y=keys.has('KeyW')-keys.has('KeyS')
        if(flick(x,y||(!x?1:0)))e.preventDefault()
        return
      }
      if (e.code === 'KeyH' || e.code === 'KeyP') interact(e.code === 'KeyH')
      if (e.code === 'Equal' || e.code === 'Minus') zoom(e.code === 'Equal' ? -0.25 : 0.25)
    }
    if(/^Key[WASD]$|^Arrow/.test(e.code))aim=null
    keys.add(e.code)
  }
  window.onkeyup = (e) => keys.delete(e.code)
  const soloText=el('moveDirections').textContent
  for(const dual of [false,true])el(dual?'dualView':'soloView').onclick=()=>{
    el('soloView').setAttribute('aria-pressed',String(!dual))
    el('dualView').setAttribute('aria-pressed',String(dual))
    el('moveExample').classList.toggle('dual',dual)
    el('moveDirections').textContent=dual?'Hold left to walk. Drag right to look.':soloText
  }
  function showControls(touch) {
    el('keyboardMode').setAttribute('aria-pressed',String(!touch))
    el('touchMode').setAttribute('aria-pressed',String(touch))
    el('guide').dataset.controls=touch?'touch':'keyboard'
  }
  el('touchMode').onclick=()=>showControls(true)
  el('keyboardMode').onclick=()=>showControls(false)
  el('guideMap').onclick=()=>{
    guide.close()
    el('globe').click()
  }
  el('help').onclick = () => {
    release()
    sharingLoop.describe()
    showControls(controlsUsed.touch)
    el('guideMap').hidden=inside
    guide.showModal()
    guide.scrollTop=0
    event('help')
  }
  const trial = new FrameSample()
  el('perf').onclick = () => {
    trial.reset()
    el('fps').textContent = trial.label()
    el('fps').hidden = !el('fps').hidden
    el('perf').textContent = el('fps').hidden ? 'Show performance' : 'Hide performance'
    guide.close()
  }
  for (const b of document.querySelectorAll('.close')) b.onclick = () => b.closest('dialog').close()
  function interact(hug) {
    if (input.pinching || paused() || (player.rooftop&&hug)) return
    if (inside || seat.active || balance.picking || vehicle.active || player.swimming || !hp) return visit.action(hug, 'unavailable')
    if (player.action||vault.active) return visit.action(hug, 'busy')
    if(order||near&&contactAngle(near)===null)return
    if(near&&dist(player,near)>=reach&&(hug||!ranged(balance.equipped))){
      if(hug&&near.angry&&reactions.asked)return
      release()
      order={person:near,hug,left:Math.max(2.55,dist(player,near)/3.45+.4),probe:{w:.64,d:.64}}
      return
    }
    if(hug&&near?.angry){
      if(reactions.plead(near)){journey.action('plead');release()}
      else if(reactions.asked)notify('Already pleaded this pursuit',850)
      return
    }
    if(!hug&&near&&ranged(balance.equipped)&&!toys.canPlay(balance.equipped))return notify('Recharging…',450)
    if(!hug&&near&&balance.equipped==='puff'){
      if(toys.impact('puff',near)){journey.action('shoot');player.pulse=.32;visit.action(false)}
      return
    }
    if (!reactions.start(near, hug, balance.equipped==='vista'?'vista':ranged(balance.equipped)?'pop':balance.equipped))
      return visit.action(hug, outside.people.some((p) => p.angry) ? 'chase' : 'no_target')
    if(!hug&&ranged(balance.equipped))player.pulse=.32
    visit.action(hug)
    if(hug||!ranged(balance.equipped))release()
  }
  const kit=interiorKit(editor,preview)
  function arriveBuild(res){
    const site=res.site
    if(site.city==='stockholm'&&!stockActive)throw Error('Stockholm did not load. Reload to try this street.')
    if(site.entry){
      const d=site.entry,yawIn=Math.atan2(d.nx,d.nz)
      const off=d.lip+.64
      Object.assign(player,{x:d.x+d.nx*off,z:d.z+d.nz*off,level:0,angle:yawIn+Math.PI,pace:0})
      yaw=displayYaw=yawIn;pitch=.12
      malmo.update(player,camera,0,true)
      editing=malmo.access.catalog.get(d.slot)||doors.find(o=>o.slot===d.slot)
      if(!editing||editing.district?.covered)throw Error('This door is unavailable. You’re outside the building.')
      preview(JSON.stringify({version:1,slot:d.slot,items:[]}),res)
    }else{
      const asset=res.asset
      displayYaw=yaw=asset.startYaw;pitch=.118
      Object.assign(player,{x:asset.startX,z:asset.startZ,level:0,angle:yaw+Math.PI,pace:0})
      map.invalidate()
    }
    created.tick(0,inside)
  }
  async function openRoom(enter){
    if(input.pinching||!doorway||inside||!hp||vehicle.active||editor.open)return
    release()
    editing=doorway
    const slot=editing.slot
    if(editing.placeRoof)return preview(JSON.stringify({version:1,slot,items:[]}))
    if(!enter&&!classic&&(/^(mma\.|city\.|malmo-c\.|MMA-(?:EBBAS-HUS|REACH-NEPTUNIGATAN-1)\.entry\.)/.test(slot))){
      return openStudio({door:editing})
    }
    if(enter&&created.roomKey(slot)){
      if(enteringPlace)return
      enteringPlace=true
      try{
        const res=await created.room(slot)
        if(inside||!hp||vehicle.active||paused()||doorway?.slot!==slot)return
        return preview(JSON.stringify({version:1,slot,items:[]}),res)
      }catch{notify('Unable to load this interior · Try again',2500);return}
      finally{enteringPlace=false}
    }
    kit.open(editing,layouts.get(editing.slot))
    if(enter&&editor.open)el(el('roomResume').hidden?'try':'roomResume').click()
  }
  function preview(raw,sharedRoom=null) {
    let result
    try {
      result = validate(raw.raw||raw,editing.slot)
    } catch (e) {
      el('error').textContent = e.message
      return
    }
    const start = performance.now()
    room ??= furnishLobby(waitingRoom())
    if(room.tagSlot!==editing.slot){room.tag?.reset();room.tag=null;room.tagSlot=editing.slot}
    artActions.remove(roomArt)
    roomArt?.removeFromParent()
    if(!sharedRoom&&layouts.get(editing.slot)!==raw)clearArt(layouts.get(editing.slot)?.group)
    roomArt=raw.group
    if(roomArt){room.scene.add(roomArt);artActions.add(roomArt,raw.walls,true)}
    sitePlan=editing.placeRoof?editing.placeRoof():editing.district?malmo.access.landing(editing,malmo):lookout(editing,outside.block,groundMesh)
    room.lift(0,0)
    room.route(!!sitePlan,null)
    room.assemble(result.items)
    const chamber=created.furnish(sharedRoom,room)
    el('exit').textContent=editing.placeRoof||sharedRoom&&!sharedRoom.place.draft?'Exit to street':'Exit preview'
    if(!sharedRoom&&!editing.placeRoof)layouts.set(editing.slot,raw)
    boxes = result.boxes.map((b,i) => ({ ...b, x: b.x - 4, z: 3 - b.z,
      seat:result.items[i].id==='bench'?Math.PI-result.items[i].rotation*Math.PI/180:undefined }))
    if(sharedRoom)boxes.push(...chamber.blocks)
    boxes.push(...(raw.walls||[]))
    boxes.push({x:-1.34,z:-1.82,w:1.75,d:2.33},{x:1.34,z:-2.62,w:2.14,d:.76})
    returnPose = { x: player.x, z: player.z, angle: player.angle, yaw, pitch, zoomed }
    overview = zoomed = 0
    Object.assign(player, { x: 0, z: .42, angle: Math.PI, pace: 0 })
    room.scene.add(player.g)
    yaw = 0
    pitch = 0.12
    displayYaw = 0
    journey.action('enter')
    event('interior')
    visit.add('room_entered')
    inside = true
    editor.close()
    release()
    hud()
    notify('')
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        console.info('Preview to frame (ms)', Math.round(performance.now() - start))
      }),
    )
  }
  function ascend(mode){
    if(!inside||trip||seat.active)return
    const site=sitePlan
    if(!site)return notify('Roof unavailable above this door')
    release()
    trip={mode,site,t:0,x:player.x,z:player.z}
    yaw=displayYaw=0;pitch=.12
  }
  function descend(){
    if(!player.rooftop||player.action||balance.picking||falling)return
    release()
    lens=0
    if(roof.perched){roof.act(true);player.g.visible=true;return}
    inside=true;player.rooftop=false;room.lift(0,0)
    room.scene.add(player.g)
    player.g.visible=true
    boxes=oldRoom
    high=null;hook.reset();deck.show(null)
    Object.assign(player,{x:0,z:.42,angle:Math.PI,level:0,pace:0})
    yaw=displayYaw=0;pitch=.195
    hud()
  }
  function arrive(site){
    journey.action('roof')
    event("roof")
    high=site
    if(site.district)hook.reset()
    else hook.mount(site)
    deck.show(site)
    oldRoom=boxes;boxes=outside.boxes
    inside=false;trip=null
    outside.scene.add(player.g)
    Object.assign(player,{x:site.x,z:site.z,level:site.level,angle:site.yaw+Math.PI,pace:0})
    yaw=displayYaw=site.yaw;pitch=site.pitch??.32
    hud()
  }
  function offerVista(){
    if(high&&!high.museum&&vista&&vista.state==='ground'){
      Object.assign(vista,{x:player.x-1.28*Math.sin(yaw),z:player.z-1.28*Math.cos(yaw),level:player.level,age:1})
    }
  }
  el('exit').onclick = () => {
    if(trip)return
    gesture.reset();seat.reset()
    release()
    inside = false
    boxes = outside.boxes
    outside.scene.add(player.g)
    ;({ yaw, pitch, zoomed } = returnPose)
    displayYaw = yaw
    Object.assign(player, { x: returnPose.x, z: returnPose.z, angle: returnPose.angle, pace: 0 })
    hud()
    notify('Back outside · '+editing.label,1200)
  }
  function districtStep(x,z){
    const allowed=created.clear(x,z)
    if(allowed!==null)return allowed
    if(!malmo)return onBlock(x,z)||stationGround(x,z)||installedStreet(x,z)||(installed&&inQuay(x,z))
    if(malmo.nav.safe(x,z,player.level||0))return true
    // Remote community builds retain their own closed walking envelope.
    // Overlapping legacy parcels cannot punch an exit through the city rim.
    if(malmoEdge(x,z)<.29&&malmoEdge(player.x,player.z)>=0)return false
    const unit=installedStreet(x,z)
    return !!(unit&&!unit.connected)||!!(installed&&inQuay(x,z))
  }
  function safeStep(x,z){
    if(stockActive)return created.clear(x,z)??north.safe(x,z,player.level)
    return !(x>71.16&&x<98.84&&z>-43&&z<59&&(z<12.35||z>31.65))&&districtStep(x,z)
  }
  let jam=0
  function move(dt) {
    dodge.tick(dt)
    if(dodge.rolling&&hp){
      vehicle.idle(dt)
      dodge.move(dt,pavements,(x,z)=>safeStep(x,z)&&!groundMesh.solid(x,z,player.level,.26)&&
        (encounter?.active||!outside.people.some(q=>q.g.visible&&Math.hypot(q.x-x,q.z-z)<.59)),
        encounter?.active?encounter.sweep:null)
      return
    }
    if(gesture.active){
      if(!inside)vehicle.idle(dt)
      const kind=gesture.kind,before=gesture.contacted
      gesture.move(dt)
      // Count the contact once, even if the pose subsequently gets interrupted.
      // Several real actions reuse the same hand animation. Sitting resets on contact.
      const hit=!before&&(gesture.contacted||(kind==='sit'&&!gesture.active&&seat.active))
      if(hit&&!player.action&&kind!=='slam')journey.action(gestureVerb||kind)
      if(!gesture.active&&!player.action&&kind!=='inspect'){
        health.discover('object')
        if(['tag','pet','sit'].includes(kind))health.discover(kind)
      }
      return
    }
    if(drains.moving){
      drains.move(dt,site=>{
        high=site
        if(high){hook.mount(site);yaw=displayYaw=site.yaw;pitch=.25}
        else {hook.reset();player.level=0}
      })
      return
    }
    if(lowerStep.active){
      lowerStep.move(dt)
      if(!lowerStep.active&&high){
        if(player.level<=1.7){hook.reset();roof.abandon();high=null;player.rooftop=false;deck.show(null)}
        else if(hook.lower&&Math.abs(hook.lower.level-player.level)<.25)high=hook.land()
      }
      return
    }
    if(vault.active){vault.move(dt);return}
    if(order&&(player.action||!hp||input.pinching||inside||player.swimming||opening))order=null
    if(vehicle && !inside)vehicle.idle(dt)
    if(seat.active && player.action)seat.reset()
    if(trip){
      const step=trip.mode==='stairs'
      const t=trip.t=Math.min(1,trip.t+dt/(step?2.45:3.85))
      const smooth=(a,b)=>T.MathUtils.smoothstep(t,a,b)
      const walk=smooth(0,step?.52:.36)
      player.x=trip.x+((step?-1.34:1.34)-trip.x)*walk
      player.z=trip.z+((step?-.61:-.63)-trip.z)*walk-(step?1.98*smooth(.52,1):1.41*smooth(.28,.53))
      const travel=smooth(.68,1)
      if(!step)room.lift(smooth(.12,.29)-smooth(.53,.67),travel)
      player.level=step?1.72*smooth(.52,1):.08*smooth(.3,.5)+travel*2.35
      player.angle=Math.PI;player.pace=step||t<.53?.75:0;player.stride+=dt*8
      if(t===1){arrive(trip.site);offerVista()}
      return
    }
    if(high&&!falling){
      const moving=hook.moving,arrival=hook.update(dt)
      if(arrival){
        high=arrival
        yaw=displayYaw=arrival.yaw;player.angle=yaw+Math.PI
        pitch=.27;release()
        notify(hook.top?'Upper deck · Return at the rappel post':'Back on the lower roof',1500)
      }
      if(moving)return
    }
    if(falling){
      const f=falling
      f.t+=dt
      player.x+=f.dx*dt;player.z+=f.dz*dt
      player.level=Math.max(0,f.height-5.8*f.t*f.t)
      const surface=groundMesh.roofAt(player.x,player.z,f.height-.34)
      if(surface>1.7&&player.level<=surface+.055&&groundMesh.room(player.x,player.z,surface+.055)){
        player.level=surface+.055;falling=null
        if(hook.lower&&Math.abs(player.level-hook.lower.level)<.4)high=hook.land()
        return
      }
      if(hook.top&&player.level<=hook.lower.level&&hook.lower.supports(player.x,player.z)){
        high=hook.land();player.level=high.level;falling=null
        hud();notify('Landed on the lower roof',1200);return
      }
      if(!player.level){
        hook.reset()
        hp=landingHealth(f.height,hp)
        const shallow=hp>0
        if(shallow)lowerStep.land()
        high=falling=null;player.rooftop=false;roof.abandon()
        player.action=shallow?'':'down';player.t=0
        player.pace=0;deck.show(null);hud()
        notify(shallow?'Hard landing · '+hp+' HP':'Fell from the roof · Tap Reset',shallow?1800:Infinity)
      }
      return
    }
    if(high){
      if(balance.picking||!hp||player.action)return
      const [x,z]=input.motion(dt)
      const speed=keys.has('ShiftLeft')?1:.52
      const side=x+speed*(keys.has('KeyD')-keys.has('KeyA')),forward=z+speed*(keys.has('KeyW')-keys.has('KeyS'))
      const pace=5/Math.max(1,Math.hypot(side,forward))
      const dx=(side*Math.cos(yaw)-forward*Math.sin(yaw))*pace,dz=(-side*Math.sin(yaw)-forward*Math.cos(yaw))*pace
      const stepX=dx*dt,stepZ=dz*dt,beforeX=player.x,beforeZ=player.z
      const floor=(x,z,level,reach)=>high.district?high.tread(x,z,level,reach):high.platform&&high.supports(x,z)?high.level:groundMesh.tread(x,z,level,reach)
      const base=floor(player.x,player.z,player.level,.48)
      if(base!==null)player.level=base
      if(!high.platform&&lowerStep.start(stepX,stepZ,true,pavements,safeStep)){lowerStep.move(dt);return}
      if(!lens&&Math.hypot(side,forward)>.18&&!high.platform){
        const ahead=floor(player.x+stepX,player.z+stepZ,player.level,.27+Math.hypot(stepX,stepZ)*1.6)
        const approach=groundMesh.solid(player.x+stepX,player.z+stepZ,player.level,.33)
        if(approach||ahead===null){
          const ledge=groundMesh.climb(player,stepX,stepZ)
          if(ledge&&vault.climb(ledge)){vault.move(dt);return}
          if(Math.abs(player.level-high.level)<.15){
            const hop=hook.hop(stepX,stepZ)
            if(hop&&vault.begin(dx,dz,[],null,hop)){vault.move(dt);return}
          }
        }
      }
      // Substeps keep the feet on a sloping plane across a ridge. Slide
      // along vertical walls and allow movement out of a tight corner.
      const count=Math.max(1,Math.ceil(Math.hypot(stepX,stepZ)/.085))
      const canMove=(x,z)=>{
        if(high.district){
          const h=high.tread(x,z,player.level,.29)
          if(h===null){
            if(inspectAsset&&!inspectReject)inspectReject={at:inspectAsset.here(x,z),reason:high.reason?.()||'unsupported level'}
            return false
          }
          player.level=h;return true
        }
        if(hook.post(x,z))return false
        const h=floor(x,z,player.level,.29)??player.level
        if(groundMesh.solid(x,z,h,.19)){
          if(!groundMesh.solid(player.x,player.z,player.level,.19)||groundMesh.solid(x,z,h,.065))return false
        }
        player.level=h
        return true
      }
      for(let i=0;i<count;i++){
        const u=stepX/count,v=stepZ/count
        // Test the diagonal first. Axis-only probes catch on a diagonal
        // ridge or a thin decorative lip even when the path is clear.
        if(u&&v&&canMove(player.x+u,player.z+v))advance(player,u,v,[],dt/count)
        else{
          const ux=u&&canMove(player.x+u,player.z)?u:0
          const uz=v&&canMove(player.x+ux,player.z+v)?v:0
          advance(player,ux,uz,[],dt/count)
        }
      }
      cue.walkedStep(beforeX,beforeZ,player,stepX,stepZ)
      jam=!high.platform&&Math.hypot(stepX,stepZ)>.01&&Math.hypot(player.x-beforeX,player.z-beforeZ)<.003?jam+dt:0
      if(jam>.34){
        jam=0
        const place=groundMesh.unstick(player,dx,dz,hook.post)
        if(place){
          const k=Math.min(1,.17/Math.hypot(place.x-player.x,place.z-player.z))
          const x=player.x+(place.x-player.x)*k,z=player.z+(place.z-player.z)*k
          const level=floor(x,z,player.level,.44)
          if(level!=null&&!groundMesh.solid(x,z,level,.06)){player.x=x;player.z=z;player.level=level}
        }
      }
      if(!lens)hook.discover(groundMesh,dx||dz?Math.atan2(dx,dz):yaw+Math.PI)
      if(floor(player.x,player.z,player.level,.43)===null){
        const lower=groundMesh.roofAt(player.x,player.z,player.level)
        if(lower>1.7&&player.level-lower<3.12){
          player.level=lower+.055
          if(hook.lower&&Math.abs(hook.lower.level-player.level)<.25)high=hook.land()
          return
        }
        const k=1.18/(Math.hypot(dx,dz)||1)
        falling={height:player.level,dx:dx*k,dz:dz*k,t:0}
        player.pace=0;lens=0;release()
      }
      return
    }
    if(roof.active){
      const was=roof.perched
      if(roof.active)roof.update(dt)
      if(!was&&roof.perched){
        const h=groundMesh.roofAt(player.x,player.z,ebbaPerch.level+.32)
        if(h>2.3){
          player.level=h+.055
          high={...ebbaPerch,museum:true,pitched:true,level:player.level,yaw:ebbaPerch.angle-Math.PI,
            supports:(x,z)=>groundMesh.tread(x,z,h,.5)!=null}
          hook.mount(high)
        }
        yaw=displayYaw=ebbaPerch.angle-Math.PI
        pitch=.41
        offerVista()
      }
      if(!roof.active&&!high){
        yaw=displayYaw=ebbaPerch.angle
        pitch=.12
      }else if(was||high)input.motion(dt)
      return
    }
    if (balance.picking) return
    if (!hp || ['hug', 'strike','plead'].includes(player.action)) return
    if (input.mapPinching || opening) return
    if (vehicle.active) {
      const [x,y] = input.motion(dt,true)
      let steer=x+keys.has('KeyD')-keys.has('KeyA'),power=y+keys.has('KeyW')-keys.has('KeyS')
      if(unbuilt&&vehicle.driving&&(x||y)){
        const delta=vehicle.yaw-displayYaw+Math.atan2(x,y)
        const error=Math.atan2(Math.sin(delta),Math.cos(delta))
        const reverse=Math.abs(error)>2.24
        steer=clamp((reverse?Math.sign(error)*Math.PI-error:error)*1.45,-1,1)
        power=Math.min(1,Math.hypot(x,y))*(reverse?-1:1)*(.49+.51*Math.abs(Math.cos(delta)))
      }
      const carStep=vehicle.driving&&vehicle.occupied?.tesla&&!vehicle.occupied.stunt
      const x0=player.x,z0=player.z
      vehicle.update(dt,steer,power)
      if(carStep&&vehicle.driving&&power)cue.walkedStep(x0,z0,player,power,0)
      if (!vehicle.active) release()
      return
    }
    if (keys.has('ArrowLeft') || keys.has('ArrowRight'))
      turn(140 * dt * (keys.has('ArrowRight') - keys.has('ArrowLeft')))
    const [sx, sz] = input.motion(dt,unbuilt)
    const strength = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1 : 0.52
    const right = sx + strength * (keys.has('KeyD') - keys.has('KeyA'))
    const forward = sz + strength * (keys.has('KeyW') - keys.has('KeyS'))
    const canalWalk=!inside&&!stockActive&&malmo?.nav.ground(player.x,player.z)!=null
    const stairsWalk=canalWalk||!inside&&Math.abs(player.x)<4.4&&player.z>.58&&player.z<5.68
    const speed = ((inside || player.swimming ? 2.45 : stairsWalk?2.16:5 + overview * 4) * dt) / Math.max(1, Math.hypot(right, forward))
    const dx = speed * (right * Math.cos(yaw) - forward * Math.sin(yaw))
    const dz = speed * (-right * Math.sin(yaw) - forward * Math.cos(yaw))
    if(encounter?.active){encounter.dx=dx;encounter.dz=dz}
    const [l, r, t, b] = stockActive?stockholmBounds:inside ? [-3.61, 3.61, -2.61, 2.61] : limits
    const { x, z } = player
    const collisions = inside || player.swimming
      ? boxes
      : [
          ...(stockActive?north.apron.filter(b=>Math.abs(player.level-(b.floor||0))<.75&&
              Math.abs(b.x-x)<12&&Math.abs(b.z-z)<12):
            pavements.filter(b=>!player.level||b.vehicle||b.channel||b.h>player.level+.075||!b.h||b.kind||b.rack||b.rail)),
          ...outside.people
            .filter((p) => p.g.visible && !p.walker && p.action !== 'fall' && (!stockActive||Math.abs(p.level-player.level)<.65))
            .map((p) => ({ x: p.x, z: p.z, w: 0.49, d: 0.49 })),
        ]
    const streetClear=inside||player.swimming?null:(u,v)=>{
      const ground=stockActive?safeStep(u,v):districtStep(u,v)
      const okay=ground&&!collisions.some(o=>!o.broken&&Math.abs(o.x-u)<o.w/2+.3&&Math.abs(o.z-v)<o.d/2+.3)
      if(inspectAsset&&!okay&&!inspectReject){
        inspectReject={at:inspectAsset.here(u,v),reason:ground?'occupied':inspectAsset.contact(u,v)}
      }
      return okay
    }
    if(order&&Math.hypot(right,forward)>.01)order=null
    if(order){
      const {search}=order
      const valid=search?pickup===search&&props.leaves.focus(leafView,search,search)===search:near===order.person
      const status=!valid?'Lost focus':
        approachStep(order,player,outside.people,pavements,safeStep,p=>!!search||contactAngle(p)!==null,dt)
      if(status==='walking'){
        advance(player,order.dx,order.dz,collisions,dt,streetClear)
        if(visit.enabled)visit.step(x,z,player.x,player.z)
        return
      }
      const {hug}=order
      order=null
      if(status==='ready'&&search){
        if(balance.start('claim',search)){if(search.bin)sound.play('bin',search);pickup=false;release()}
      }else if(status==='ready')interact(hug)
      else notify(status,760)
      return
    }
    const walking=!inside&&!player.swimming&&!seat.active&&!lens&&overview<.1
    const force=Math.hypot(right,forward)
    if(!stockActive&&!inside&&!seat.active&&!player.swimming&&!stairsWalk&&lowerStep.start(dx,dz,false,collisions,safeStep)){lowerStep.move(dt);return}
    if(!stockActive&&walking&&!stairsWalk&&force>.36){
      const dive=force>.79&&bridgeDive(player,dx,dz,collisions)
      const clearVault=(x,z)=>safeStep(x,z)&&!groundMesh.solid(x,z,player.level+1.4,.21,true)
      if(vault.begin(dx,dz,collisions,clearVault,dive)){vault.move(dt);return}
      const landing=(x,z,h)=>safeStep(x,z)&&!collisions.some(b=>!b.broken&&
        (!b.h||b.vehicle||b.channel||b.h>h+.12)&&intersects({x,z,w:.52,d:.52},b))
      if(vault.climb(groundMesh.ledge(player,dx,dz,landing))){vault.move(dt);return}
    }
    if(seat.update(dt,dx,dz,inside?boxes:stockActive?collisions:malmo?.nearby(x,z,pavements)||pavements,
      inside?[]:stockActive?outside.people.filter(p=>Math.abs(player.level-(p.level||0))<.75):outside.people,
      !player.action&&!player.swimming&&overview<.1&&(inside||!outside.people.some(p=>p.angry))))return
    if(!inside&&(stockActive||created.added)){
      advance(player,dx,dz,collisions,dt,streetClear)
      cue.walkedStep(x,z,player,dx,dz)
      if(visit.enabled)visit.step(x,z,player.x,player.z)
      player.reverse=false
      return
    }
    const step = inside ? advance : moveOutside
    let u=clamp(x + dx, l, r) - x,v=clamp(z + dz, t, b) - z
    if(!inside&&!player.swimming&&!canalWalk){
      const blocked=(x,z)=>groundMesh.solid(x,z,player.level,.235,true)||
        groundMesh.height(x,z,player.level+1.79)>player.level+.245
      if(u&&blocked(x+u,z))u=0
      if(v&&blocked(x+u,z+v))v=0
    }
    step(player,u,v,collisions,dt,streetClear)
    cue.walkedStep(x,z,player,u,v)
    if (!inside && visit.enabled) visit.step(x, z, player.x, player.z)
    player.reverse = false
  }
  const limitNotice=el('playLimit')
  function showLimit(x,z){
    const gap=vehicle.occupied?.place?vehicleMargin(vehicle.occupied):Infinity
    const d=vehicle.occupied?.place&&(gap<1||vehicle.occupied.speed<0)?gap:
      created.added?created.current.distance(x,z,displayYaw):stockActive?edgeDistance(x-S,z-S):malmoEdge(x,z)
    limitNotice.hidden=!!(inside||!hp||player.swimming||seat.active||d>(vehicle.active?24:11)||d<-.01||!vehicle.active&&!created.added&&created.nearMouth(x,z))
    if(limitNotice.hidden)return
    const city=created.remote?created.current.pkg.name:stockActive?'Stockholm':'Malmö'
    const distance=Math.max(0,Math.floor(vehicle.occupied?(vehicle.occupied.place?gap:vehicleMargin(vehicle.occupied)):d-.28))
    const msg=city+' · '+(distance>0?'Play area ends in '+distance+' m':'Edge of the play area')
    if(limitNotice.lastElementChild.textContent!==msg)limitNotice.lastElementChild.textContent=msg
  }
  const point=new T.Vector4(),sight=new T.Vector3()
  function offset(p,y,halfHeight,ignoreVehicle){
    point.set(p.x,y,p.z,1).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix)
    if(point.w<=0||Math.abs(point.z)>point.w||Math.abs(point.x)>=point.w||Math.abs(point.y)>=point.w)return null
    if(player.rooftop)return clearTag(player,p,outside.boxes)?focusAngle({x:point.x/point.w,y:point.y/point.w,w:point.w},camera,halfHeight,aim):null
    if(stockActive?!north.sight(camera.position,p,y):!inside&&malmo&&!malmo.nav.sight(camera.position,p,y,p.box?.districtProp))return null
    if(!unobstructed(player,p,outside.boxes,ignoreVehicle)||
       !unobstructed(camera.position,p,outside.boxes,ignoreVehicle,y))return null
    point.x/=point.w
    point.y/=point.w
    return focusAngle(point,camera,halfHeight,aim)
  }
  const highlight=play.outline?outline(outside.scene,renderer):null
  // Compare only candidates already declared reachable by their own subsystem.
  function centre(p,y=1.16,half=.66){
    point.set(p.x,y,p.z,1).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix)
    if(point.w<=0||Math.abs(point.x)>point.w)return Infinity
    point.x/=point.w;point.y/=point.w
    return focusAngle(point,camera,half,aim)
  }
  const contactAngle=p=>{
    if(encounter?.active&&!ranged(balance.equipped)&&dist(player,p)>=reach)return null
    const a=offset(p,p.level+1.26,.53)
    if(a===null)return null
    if(lens&&a>.037)return null
    if(!p.angry&&!lens){
      // A distant bystander at the edge of the view is not an implicit
      // request to walk across the square. Direct pointing keeps full reach.
      const distance=dist(p,player)
      // A passer-by further down a new street can line up exactly with
      // the backpack. Don't advertise a walk-up the player cannot see.
      // Keep direct pointing, close contact and legacy targets unchanged.
      if(p.southRoute&&distance>=reach&&!aim&&!ranged(balance.equipped)&&player.g.visible){
        const c=camera.position,u=p.x-c.x,v=p.z-c.z
        const t=((player.x-c.x)*u+(player.z-c.z)*v)/(u*u+v*v)
        if(t>0&&t<1&&(player.x-c.x-t*u)**2+(player.z-c.z-t*v)**2<.24**2&&
           c.y+t*(p.level+1.26-c.y)<player.level+1.83)return null
      }
      if(distance>8.5&&a>((aim||ranged(balance.equipped)) ? .13 : .04))return null
      if(distance>=reach&&!aim&&!ranged(balance.equipped)&&a>.14)return null
    }
    return a
  }
  const dropX=item=>offset(item,item.level+(item.find?.52:.12),.14)
  const leafView=p=>offset(p,p.item.bin?.73:(p.y??1.05),.45)
  const carOffset=m=>offset(m,1,.65,m)
  const bikeOffset=m=>{
    if(m.bus&&m.doorSide){
      // A 17.56 m bus is wider than a phone viewport at either end.
      // Let the actual boarding door compete under the crosshair.
      const portal=vehicle.kerb(m)
      if(!portal)return null
      return offset(portal,1.21,.97,m)??offset(m,1.3,1.17,m)
    }
    return offset(m,m.bike&&m.dock ? .94 : .81,.36,m)
  }
  let threatOutline
  function targets(dt) {
    pointed=false
    if(aim&&(performance.now()>aim.until||lens||zoomed||(inside&&!created.current)||vehicle.active||input.looking||input.pinching))aim=null
    const { x, z } = player
    const chasing = outside.people.some((p) => p.angry)
    const street = !inside && overview < 0.32 && hp
    const available=street && !dodge.rolling && !lowerStep.active && !gesture.active && !drains.moving && !vault.active && !falling && !hook.moving && !seat.active && !balance.picking && !vehicle.active && !player.swimming && !player.action
    const aloft=player.rooftop
    const ground=!aloft&&!roof.active
    tourTarget=null;stallTarget=false;creatorTarget=null
    const choicePlace=created.current&&ground&&!vehicle.active&&!gesture.active&&!balance.equipped&&!trip&&!high&&!seat.active&&!zoomed&&!lens&&!chasing&&created.current.focus(player,camera,displayYaw,aim)
    const previous=near,lastPickup=pickup
    const escaping=encounter?.active&&chasing&&ground&&available&&!zoomed&&!lens&&!order
    const fine=ground&&available&&(!chasing||escaping&&!!aim)&&!zoomed&&!lens&&!order
    const focusedDoor=d=>centre(d,d.sill+d.height*.5,d.height*.48)
    near = available && !lens && balance.equipped!=='vista' && (ground||aloft&&ranged(balance.equipped)) ? chooseContact(outside.people,player,previous,chasing,contactAngle,play.chaseFocus,
      balance.equipped==='puff'&&!zoomed?actionRange():fine||!zoomed&&ranged(balance.equipped)?arcadeReach:reach) : null
    const cityDoors=!stockActive&&malmo&&ground?malmo.access.nearby(player,doors):doors
    const addedDoors=created.current?.street?.doors
    const localDoors=addedDoors?.length?cityDoors.concat(addedDoors):cityDoors
    const previousDoor=doorway
    doorway=available&&ground&&!chasing&&!zoomed&&!lens&&!order?
      closestDoor(localDoors,player,displayYaw,(a,b)=>unobstructed(a,b,outside.boxes),fine?focusedDoor:null):null
    let drain=available&&ground&&!lens&&!zoomed&&!order&&!chasing?drains.focus(high,roof):null
    let aimedProp=null,aimedArt=null,aimedVehicle=null,previewDoor=null
    if(fine){
      if(aim)sight.set(aim.x,aim.y,.5).unproject(camera).sub(camera.position).normalize()
      else camera.getWorldDirection(sight)
    }
    const hitDoor=fine&&sightDoor(localDoors,player,camera.position,sight,
      (eye,to,y)=>unobstructed(eye,to,outside.boxes,null,y))
    if(hitDoor){
      // A distant inspection must not grant remote entry. Keep the same
      // physical approach, except on the continuous station staircase.
      const close=closestDoor([hitDoor],player,displayYaw,(a,b)=>unobstructed(a,b,outside.boxes))
      const stairs=inspect&&hitDoor.slot===slot&&player.z>1&&player.z<=5.4&&Math.abs(player.x)<2.05
      if(close||stairs)doorway=hitDoor
      else if(inspect){doorway=null;previewDoor=hitDoor}
    }
    if(fine){
      // Compare reachable things against the same pointing ray. A real hit
      // on a door wins over proximity, including during a cross-traffic pass.
      const hit=streetFX.focus(camera,true,aim)
      const prop=tour?tour.poleTarget(hit,centre,aim):hit,b=prop?.object
      const art=artActions.select(outside.scene,camera,player,pavements,true,aim)
      const loose=props?.closest(dropX,lastPickup,true)
      const plant=props?.leaves?.focus(leafView,lastPickup)
      const windowPick=!ranged(balance.equipped)&&glass.focus(camera,balance.equipped,aim)
      // A distant Roadster cannot win while aiming at a guest or post.
      // Skip its boarding probe entirely until the input can select it.
      const carRange=tour?dist(player,tour.car):Infinity
      const demo=carRange<5.85&&(aim?tour.pointsAtCar(camera,aim):carRange<2.57||tour.driveNext)
      const vehiclePick=balance.equipped!=='puff'&&vehicle.choose(true,
        m=>m.tesla&&!demo?null:bikeOffset(m),true)
      const candidates=[]
      function offer(key,angle){
        if(Number.isFinite(angle))candidates.push({key,angle})
      }
      if(choicePlace)offer('creator',centre(choicePlace,choicePlace.y,.54))
      const local=tour&&!balance.equipped&&!inspect?tour.select(offset,camera,aim):null
      if(local)offer('opening',local.score)
      if(!stockActive&&!inspect&&stall)offer('stall',stall.select(centre,aim,displayYaw))
      if(loose)offer('loose',dropX(loose))
      if(plant)offer('plant',plant.score)
      if(windowPick)offer('pane',centre(windowPick.mid,windowPick.mid.y,.52))
      if(!dogDown&&dog?.visible&&dist(player,dog.position)<(ranged(balance.equipped)?arcadeReach:2.33))
        offer('pet',offset(dog.position,dog.position.y+.46,.32))
      if(prop?.p)offer('prop',centre(prop.p,prop.p.y,.14))
      if(hitDoor&&(hitDoor===doorway||previewDoor))offer('door',-1)
      else if(doorway)offer('door',focusedDoor(doorway))
      if(drain)offer('pipe',centre(drain))
      if(near)offer('person',contactAngle(near))
      if(vehiclePick){
        const score=bikeOffset(vehiclePick)
        if(vehiclePick.tesla&&score!==null){
          // From the central aisle the nearer people win. A pointer on the
          // hood or the doors can address the wider, parked body directly.
          const nearDoor=dist(player,vehiclePick)<2.57
          if(aim&&demo)offer('vehicle',.034)
          else if(!aim&&(nearDoor||tour?.driveNext))offer('vehicle',score-(nearDoor?.045:0))
        }else offer('vehicle',score)
      }
      if(b)offer('prop',b===tour?.lamp?
        centre(b,1.56,1.53)+(aim?0:.062):centre(b,Math.min(1,b.h*.54),Math.min(.66,b.h*.5)))
      if(art){
        const p=art.getWorldPosition(new T.Vector3())
        offer('art',centre(p,Math.min(1.16,p.y),.4))
      }
      const winner=candidates.sort((a,b)=>a.angle-b.angle)[0]
      pointed=!!winner&&winner.angle<.055
      const best=aim&&aim.until===Infinity&&!pointed?null:winner?.key
      if(best==='opening')tourTarget=local.item
      stallTarget=best==='stall'
      if(best==='creator'||choicePlace&&!best&&!aim)creatorTarget=choicePlace
      pickup=best==='loose'?loose:best==='plant'?plant:false
      pane=best==='pane'?windowPick:null
      pet=best==='pet'?dog:null
      if(best!=='vehicle')vehicle.choose(false)
      if(best!=='door')doorway=previewDoor=null
      if(best!=='person')near=null
      if(best==='prop')aimedProp=prop
      if(best==='art')aimedArt=art
      if(best==='vehicle')aimedVehicle=vehiclePick
      if(best!=='pipe')drain=null
    }
    if(doorway!==previousDoor&&doorway)visit.add('door_approached')
    const canBuild=!!doorway
    if(canBuild)near=null
    const free=ground&&available&&!canBuild&&!chasing&&!zoomed
    board=fine?aimedVehicle:vehicle&&vehicle.choose(free&&!lens&&balance.equipped!=='puff'&&(!near||dist(player,near)>=reach),bikeOffset)
    if(board)near=null
    if(fine)pipe=drain
    else{
      if(ground&&available&&!canBuild&&!board&&!zoomed&&!near&&!ranged(balance.equipped))
        near=chooseContact(outside.people,player,previous,chasing,contactAngle,true,arcadeReach)
      const loose=ground&&!lens&&available&&!canBuild&&!board&&!zoomed&&props?.closest(dropX,pickup)
      if(loose&&(!near||loose.id==='wallet'||loose.age<1.55||(dist(player,near)>=reach&&!ranged(balance.equipped))||Math.abs(dropX(loose))-.08-(pickup===loose?.16:0)<Math.abs(contactAngle(near)))){
        near=null;pickup=loose
      }else pickup=false
      if(free&&!lens&&!order?.person&&!pickup){
        const plant=props?.leaves?.focus(leafView,lastPickup,order?.search)
        if(plant&&(order?.search||plant.score<(near?contactAngle(near):board?bikeOffset(board):Infinity))){pickup=plant;near=null;board=false}
      }
      pane=free&&!lens&&!order&&!board&&!pickup&&!ranged(balance.equipped)?glass.focus(camera,balance.equipped,aim):null
      pipe=roof.active?(!high||high.museum&&!lens&&!hook.moving&&Math.hypot(x-ebbaPerch.x,z-ebbaPerch.z)<1.02?roof.focus():null):available&&!lens&&!zoomed&&!order&&!chasing&&!board&&!pickup?
        ground?drain:drains.focus(high,roof):null
      if(canBuild||ground&&pipe&&near&&(contactAngle(near)??Infinity)+.004<centre(pipe))pipe=null
      if(pipe)pane=null
      pet=free&&!dogDown&&dog?.visible&&!order&&!pipe&&!pane&&!lens&&!board&&!pickup&&
        dist(player,dog.position)<(ranged(balance.equipped)?arcadeReach:2.33)&&offset(dog.position,dog.position.y+.46,.32)!==null&&
        (!near||dist(player,dog.position)<dist(player,near)+.12)?dog:null
      if(pipe||pane||pet)near=null
    }
    if(aloft&&available&&!lens&&vista?.state==='ground'&&Math.abs(vista.level-player.level)<1&&vista.age>.36&&dist(player,vista)<1.5){
      pickup=vista;near=null
    }
    scenery=available&&ground&&!chasing&&!zoomed&&!lens&&!order&&!previewDoor?(doorway||streetFX):null
    playful=null
    if(!lens&&ground&&!pipe&&!pane&&!pet&&!aimedProp&&!aimedArt&&available&&!canBuild&&!pickup&&!zoomed&&!order&&balance.equipped==='puff'&&!board){
      playful=toys.carFocus(carOffset,near?contactAngle(near):null,null,actionRange())
      if(playful)near=null
      else if(!near&&!lens)playful=toys.floor
    }
    if((ground||aloft)&&!pipe&&!pane&&!pet&&!canBuild&&!aimedProp&&!aimedArt&&available&&!zoomed&&!pickup&&!board&&!near&&!playful&&!order&&ranged(balance.equipped))playful=freePulse
    const streetTarget=fine?aimedProp:scenery===streetFX&&!pipe&&!pet&&!pane&&!board&&!pickup&&!playful?.mesh?streetFX.focus(camera):null
    if((streetTarget||pet)&&!playful?.mesh)playful=null
    if(!fine&&streetTarget?.object&&near&&!near.angry){
      const b=streetTarget.object,h=b.h||1.8
      const object=centre(b,Math.min(1,h*.54),Math.min(.66,h/2))+.006*dist(player,b)
      const person=(contactAngle(near)??Infinity)+.006*dist(player,near)
      if(object+(near===previous?.009:0)<person)near=null
    }
    if(escaping){
      // A direct hit keeps its normal Push 2 action. Otherwise compare
      // movement against the usable door, even when blocked by its sill.
      if(!pointed&&aim?.until!==Infinity){
        const {dx,dz}=encounter
        const enemy=chooseContact(outside.people,player,previous,true,contactAngle,true,
          ranged(balance.equipped)?actionRange():reach)
        const car=vehicle.choose(true,m=>{
          if(m.locked||m.bike||m.retired)return null
          const score=bikeOffset(m)
          if(score===null)return null
          const direction=(dx*(m.x-x)+dz*(m.z-z))/(Math.hypot(dx,dz)*dist(player,m)||1)
          return direction>.47?1-direction:enemy?null:1+score
        },true)
        board=car
        near=car?null:enemy
        if(car||enemy)pickup=pipe=pane=pet=playful=null
      }
    }else if(chasing&&available&&!zoomed&&!lens&&!order&&(ground||ranged(balance.equipped))){
      const enemy=chooseContact(outside.people,player,previous,true,contactAngle,true,ranged(balance.equipped)?(balance.equipped==='puff'?actionRange():24):arcadeReach)
      if(enemy){
        near=enemy
        pickup=board=pipe=pane=pet=playful=null
      }
    }
    // A punch starts a pursuit. Keep the dropped keys selectable while
    // still allowing a direct point at a pursuer or the vehicle.
    if(chasing&&ground&&available&&!zoomed&&!lens&&!order&&!balance.equipped){
      const drop=tour?.select(offset,camera,aim)
      if(drop&&(!aim||!near||drop.score<(contactAngle(near)??Infinity))){
        tourTarget=drop.item;pointed=true
        near=pickup=board=pipe=pane=pet=playful=null
      }
    }
    // A player with the keys can drive during a pursuit. Only the demo car,
    // a clear walk to its door, and a point away from the pursuing person.
    // Normal cars and pedestrian targeting keep the Push 2 rules.
    if(chasing&&ground&&available&&!zoomed&&!lens&&!order&&!balance.equipped&&
        !tourTarget&&tour?.driveNext&&dist(player,tour.car)<5.85){
      const score=bikeOffset(tour.car)
      if(score!==null&&(aim?tour.pointsAtCar(camera,aim):score<.105)&&
         (!near||(aim?.034:Math.max(.012,score-.115))<(contactAngle(near)??Infinity))){
        const pick=vehicle.choose(true,bikeOffset,true)
        if(pick===tour.car){
          board=pick;near=pickup=pipe=pane=pet=playful=null
          pointed=true
        }else vehicle.choose(false)
      }
    }
    const lift=liftAction()
    stockLift.hidden=!lift
    if(lift&&stockLift.textContent!==lift.label)stockLift.textContent=lift.label
    el('leaveCar').hidden = !vehicle.driving||!!vehicle.occupied?.stunt
    const leave=vehicle.bike?'Dismount':vehicle.bus?'Exit bus':'Exit car'
    if(el('leaveCar').textContent!==leave)el('leaveCar').textContent=leave
    let hint = ''
    if (seat.active) hint='Release, then move to stand'
    if (vehicle.active) hint = vehicle.phase==='water'?'In the canal · ↺ Reset to recover':vehicle.driving ?
      (vehicle.foot?'Foot down · Regaining balance':unbuilt?'Unbuilt map · Drive back or reset':vehicle.bus?'Wide turns · Double-tap to exit':vehicle.bike?'Double-tap to dismount':'Left sets speed · Double-tap to exit') :
      vehicle.phase==='diving'?'Rolling clear…':vehicle.phase==='tumble'?'Tumble · Getting up':vehicle.bus?(vehicle.phase==='entering'?'Boarding…':'Stepping out…') :
      vehicle.bike ? (vehicle.phase==='entering'?'Mounting…':'Dismounting…') :
      vehicle.phase === 'entering' ? 'Getting in…' : 'Getting out…'
    if(vehicle.occupied?.tesla){
      if(vehicle.occupied.stunt)hint=''
      else if(vehicle.phase==='trying')hint='Tesla locked · Jensen has the keys'
      else if(vehicle.phase==='approach')hint='Walking to the Tesla…'
      else if(vehicle.driving&&!unbuilt)hint=controlsUsed.touch?'Left sets speed · Double-tap to exit':'W S speed · A D steer · Double-click to exit'
    }
    if(chasing&&!encounter?.waiting&&!pickup&&!playful?.mesh&&!vehicle.occupied?.tesla)
      hint=player.action==='plead'?'Pleading…':player.action==='hug'?'Plea accepted':
        'Pursuit '+Math.ceil(reactions.remaining)+'s'+(player.action?' · Recovering…':near?'':' · Keep moving')
    if(order)hint='Walking closer · Move to cancel'
    if(player.action==='plead'&&reactions.verdict)hint=reactions.verdict>0?'Thumbs up':'Thumbs down'
    if (player.swimming) hint = play.dive ? (player.dive ? 'Entering water…' : player.bridgeSide?'Swim between bollards on the station bank to exit':'Swimming · ↺ Reset to leave the canal') : 'Swimming · Return to station bank or ↺ Reset'
    el('exit').hidden=!inside||!!trip
    if(roof.view)hint='Drag to look around'
    if(aloft&&!pickup&&!near&&!lens)hint=ranged(balance.equipped)?'Move freely · Spread two fingers on the right to scope':'Walk the roof · Watch the edge'
    if(trip)hint=trip.mode==='stairs'?'Climbing the stairs…':trip.t<.53?'Boarding lift…':'Lift to the roof…'
    if(falling)hint='Falling…'
    camera.updateMatrixWorld()
    artFocus=fine?(pickup||pane||pet?null:aimedArt):!canBuild&&!near?.angry&&!lowerStep.active&&!gesture.active&&!pipe&&!vault.active&&!drains.moving&&!trip&&!lens&&!falling&&!hook.moving&&!vehicle.active&&!seat.active&&!balance.picking&&hp?artActions.select(inside?room.scene:outside.scene,camera,player,inside?boxes:pavements):null
    if(escaping&&board)artFocus=null
    if(artFocus&&near&&!inside){
      const pos=artFocus.getWorldPosition(new T.Vector3())
      if((contactAngle(near)??Infinity)<=centre(pos,Math.min(1.16,pos.y),.4)+.008)artFocus=null
      else{
        near=null
      }
    }
    artActions.highlight(artFocus)
    routeFocus=null
    if(inside){
      if(!gesture.active&&!seat.active&&!artFocus&&!trip){
        const lift=player.x>0
        const dx=(lift?1.34:-1.34)-x,dz=(lift?-1.07:-.51)-z
        const r=Math.hypot(dx,dz)
        if(r<1.38&&(r<.6||-dx*Math.sin(yaw)-dz*Math.cos(yaw)>.42*r))routeFocus=lift?'lift':'stairs'
      }
      room.route(!!sitePlan,routeFocus)
    }else if(!pipe&&high&&available&&!lens&&(!pickup||hook.top||Math.hypot(high.x-x,high.z-z)>1.12)&&hook.focus()){
      routeFocus='hook'
    }else if(high&&!high.museum&&!high.drain&&Math.abs(player.level-high.level)<.65&&!hook.top&&!hook.moving&&!falling&&!lens&&!pickup&&!balance.picking&&Math.hypot(high.x-x,high.z-z)<1.12&&(!balance.equipped||pitch>.56)){
      routeFocus='return'
    }

    if(inside&&choicePlace&&(!routeFocus||aim))creatorTarget=choicePlace
    if(creatorTarget){pointed=true;routeFocus=null}
    deck.focus(routeFocus==='return')
    if(routeFocus&&!sitePlan)hint='Out of order · No walkable roof'
    else if(inside&&!routeFocus&&!trip&&!artFocus&&!seat.active)hint=sitePlan?'Approach the lift or stairs to go up':'Roof access unavailable'
    if(aloft&&!falling&&!lens&&!routeFocus&&!pickup&&balance.equipped)hint='Look down at the hatch to return · Spread to scope'
    if(high&&available&&!lens&&!routeFocus&&!pickup){
      if(hook.top)hint=hook.upper?'Find a higher anchor or return to the rappel post':'Return to the rappel post to descend'
      else if(!balance.equipped)hint=hook.upper?'Run at a low ledge · Grapple higher walls':'Run at a low ledge to climb'
    }
    if(hook.moving)hint=hook.down?'Returning to the roof…':'Grappling to the upper deck…'
    if(drains.moving)hint='Climbing the downpipe…'
    selectedProp=streetTarget&&!artFocus&&!near&&!pipe&&!pane&&!pet&&!doorway&&!pickup&&!board?streetTarget:null
    if(creatorTarget)hint=''
    interaction=previewDoor?null:menuForTarget()
    hints(interaction,controlsUsed.touch)
    if(previewDoor)hint=previewDoor.label+' · Move closer to enter'
    reticle.classList.toggle('entrySight',!!(inspect&&(doorway||previewDoor)))
    const target=creatorTarget?creatorTarget.root:stallTarget?stall.mesh:tourTarget?tourTarget.base:routeFocus==='hook'?hook.highlight:routeFocus==='return'?deck.mesh:
      artFocus||pipe?.mesh||pet||pane||near?.body||board?.mesh||pickup?.mesh||pickup?.container?.model||
      (pickup?.searchMask&&pickup)||playful?.mesh||
      selectedProp
    const active=!lens&&!trip&&!drains.moving&&!vault.active&&interaction
    const hostile=active&&near?.angry&&interaction.target===near
    if(hostile&&!threatOutline&&play.outline)threatOutline=outline(outside.scene,renderer,true)
    // Detach the old contour before attaching another to the same rig.
    if(!hostile)threatOutline?.(null)
    highlight?.(active&&!hostile&&!doorway&&!previewDoor?target||null:null,doorway||previewDoor)
    if(hostile)threatOutline?.(near.body)
    sharingLoop.city(stockActive?'stockholm':'malmo',!!tour&&dist(player,tour.aisle)<7)
    hint=actionLabel(hint,controlsUsed.touch)
    if(el('hint').textContent!==hint)el('hint').textContent=hint
    el('hint').hidden=!hint
    el('globe').hidden = inside
    showLimit(x,z)
    const edge=nearbyExpansion(x,z)
    const offer = ground && (!doorway||unbuilt) && !inside && hp && !seat.active && !player.swimming && !chasing && (edge||(!installed&&atQuayEdge(x, z)))
    if(offer){
      const title=el('edgeOffer').firstElementChild, name=edge?.label||'Börshuset Quay A'
      const action=el('edgeBuild')
      const caption='Build this part of the map'
      if(action.textContent!==caption)action.textContent=caption
      if(title.textContent!==name)title.textContent=name
    }
    el('edgeOffer').hidden = !offer
    if(useDistricts&&unbuilt)el('here').textContent='Build this part of the map'
    el('here').hidden = !!doorway || vehicle.active || offer || !unbuilt || inside || !hp
    el('credit').hidden = inside
    const atBuild=!!installed && !inside && inQuay(x,z)
    const surface=!inside&&installedStreet(x,z)
    const sharedHere=created.current?.place
    const label = sharedHere?.name || (stockActive?north.city.map.street(x-S,z-S,player.level):surface?surface.label:atBuild?'Börshuset quay':inside
      ? editing.label
      : unbuilt
        ? 'Malmö'
        : stationGround(x,z) ? 'Malmö Centralstation' : inJunction(x, z)
          ? 'Neptunigatan'
          : (!onBlock(x,z)&&malmo?malmo.street(x,z):'Skeppsbron'))
    if (el('street').textContent !== label) el('street').textContent = label
    const author = el('author')
    const contributor=surface&&shared(surface.id)
    const creditKey=(surface?.id||label)+(contributor?.handle||'')
    if (author.dataset.block !== creditKey) {
      author.dataset.block = creditKey
      const title=el('place')
      title.classList.remove('arrive')
      void title.offsetWidth
      title.classList.add('arrive')
      author.textContent = sharedHere?sharedHere.by:stockActive?'':surface?(contributor?.handle?'@'+contributor.handle:surface.by?'@'+surface.by:''):atBuild ? (installed.contributorDisplayName?'@'+installed.contributorDisplayName:'') : inside || unbuilt || !onBlock(x,z) ? '' : credit(inJunction(x, z) ? junction : station)
    }
    const caption = sharedHere?(sharedHere.draft?'Private preview':'Shared place')+(sharedHere.detail==='approximate'?' · Approximate layout':''):stockActive?'Stockholm':contributor?(contributor.status==='verified'?'Verified area':'Community · Unverified'):surface?(surface.bundled?'Snapperupsgatan':surface.catalog?'Street fixture':surface.world?surface.city:surface.shellScope||surface.cityReach?'Local area':'Surface test'):atBuild ? 'Quay A · Test' : inside ? 'Private preview' : unbuilt ? map.nearest : !onBlock(x,z)&&!stationGround(x,z)?'Malmö':'Malmö Central'
    if (el('city').textContent !== caption) el('city').textContent = caption
  }
  let last = performance.now(),
    sample = last,
    count = 0
  let active = false,
    rendered = false
  document.addEventListener('visibilitychange', () => {
    active = false
  })
  // Never replace a running simulation, including one with a file picker
  // open. Coalesce pending releases to the newest one for the next launch.
  let nextCheck=0,checking=false
  async function checkRelease(){
    if(document.body.dataset.playtest==='first-three')return
    checking=true
    try{
      const response=await fetch('/session-active',{cache:'no-store',credentials:'omit',
        referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6000)})
      if(!response.ok)return
      const next=await response.text()
      if(/^\d+\.\d+\.\d+$/.test(next))
        el('gameVersion').textContent='Base Reality · v'+version+(next===version?'':' · v'+next+' on next visit')
    }catch{}finally{checking=false}
  }
  // The Three callback runs before the next requestAnimationFrame is queued.
  // Leave the loop alive for transient faults and offer an explicit recovery
  // if the renderer is lost or the same scene keeps failing.
  const recovery=el('recovery')
  let failures=0,phase='input',contextLost=false
  function recoveryNotice(text){
    el('recoveryText').textContent=text
    recovery.hidden=false
  }
  canvas.addEventListener('webglcontextlost',()=>{
    contextLost=true;release();sound.pause()
    recoveryNotice('Graphics interrupted. Waiting for the browser to restore the scene…')
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    contextLost=false;failures=0;scale=.65;restoreSun=true;resize()
    recovery.hidden=true
  })
  el('retryScene').onclick=()=>{
    if(contextLost||failures>=3)return location.reload()
    failures=0;recovery.hidden=true;scale=.65;resize()
  }
  // Streets stream in and out with the city. Bind to the current actor,
  // vehicle and GPU pools and relinquish only resources this place owns.
  function bindStreet(asset){
    const remove=(array,item)=>{
      const i=array.indexOf(item)
      if(i!==-1)array.splice(i,1)
    }
    const car=parkStreetCar(asset)
    const targets=outside.creatorProps??=new Set()
    for(const b of asset.street.props)targets.add(b)
    return ()=>{
      for(const b of asset.street.props){
        targets.delete(b)
        b.releaseMask?.()
        objects.release(b)
      }
      for(const p of asset.walkers){
        drawPeople.release(p)
        remove(outside.people,p)
        p.g.removeFromParent()
        p.distant?.removeFromParent()
        p.distant?.geometry.dispose()
      }
      if(!car)return
      for(const wall of car.sections){
        remove(outside.boxes,wall)
        remove(pavements,wall)
      }
      remove(outside.fleet,car)
      car.mesh.removeFromParent()
      car.placeShadow?.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose()}})
    }
  }
  function parkStreetCar(asset){
    const car=asset?.street?.car
    if(!car||!vehicle)return
    const model=outside.fleet.find(m=>!m.place&&!m.bike&&!m.bus&&!m.lane&&!m.pilot&&!m.tesla&&!m.stock&&!m.retired)
    if(!model)throw Error('The installed car model is unavailable.')
    const mesh=new T.Group(),angle=asset.angle+car.turn*Math.PI/180,[x,z]=asset.world(car.x,car.z)
    mesh.name='Place · '+car.id
    copyVehicle(mesh,model.mesh)
    mesh.rotation.set(0,angle,0);mesh.position.set(x,0,z)
    const wall={x,z,w:4.5,d:1.93,h:1.54}
    const v={mesh,x,z,angle,id:mesh.name,bike:false,seat:.91,place:asset,wall}
    mesh.userData.vehicle={bike:false,proxy:wall}
    outside.scene.add(mesh)
    const barriers=[]
    vehicle.attachFleet({vehicles:[v]},barriers)
    outside.boxes.push(...barriers);pavements.push(...barriers)
    asset.attachCar(v)
    return v
  }
  if(destination?.site){
    try{
      created.load(destination)
      // Standalone V3 contexts are entirely visual. Do not extend movement,
      // interaction range, ownership, or a city's own camera settings.
      if(destination.site.kind==='area'&&destination.pkg.street?.version===3){
        camera.far=720;camera.near=.072;camera.updateProjectionMatrix()
        outside.sky.scale.setScalar(706/129)
      }
      // Standalone streets need the neighbor masks and non-walkable
      // background before the first draw. Normal city visits still load
      // their optional additions asynchronously.
      if(destination.pkg.street){
        el('loadPhase').textContent='Preparing the surrounding streets…'
        await created.refresh()
      }
      arriveBuild(destination)
      if(destination.draft?.repairs?.length)notify('Join fixed and checked · Review before publishing',4200)
      else if(destination.pkg.detail==='approximate')notify('Approximate layout · '+destination.place.by,3200)
    }catch(error){notify(error.message,6200)}
  }else if(destination?.error)notify(destination.error.message,5800)
  if(!destination?.pkg?.street)created.refresh()
  // The kit's isolated browser has this reserved non-routable origin.
  // Uploaded data can never select a camera or pause a live session.
  const inspection=location.origin==='https://draft.invalid'&&destination?.draft?.id==='kit-test'
  let inspectSkip=false,inspectReject=null,inspectAsset=null
  renderer.setAnimationLoop((now) => {
    if(inspection&&rendered)return
    if(contextLost||failures>=3)return
    phase='input'
    try{runFrame(now);failures=0}
    catch(error){
      failures++
      const at=String(error?.stack||'').match(/game\.js:(\d+):(\d+)/)
      const kind=['TypeError','RangeError','ReferenceError'].includes(error?.name)?error.name:'Error'
      health.issue('frame','.'+phase+'.'+kind+(at?'.L'+at[1]+'.C'+at[2]:''))
      console.error('Game frame',phase,error)
      if(failures>=3){
        health.pause();sound.pause();finishLoading()
        recoveryNotice('The scene stopped drawing. Reload the game to recover.')
      }
    }
  })
  function runFrame(now){

    const elapsed = (now - last) / 1000,
      dt = clamp(elapsed, 0, 0.08)
    last = now
    if(!document.hidden&&!checking&&now>nextCheck){
      nextCheck=now+75000
      checkRelease()
    }
    if (stall?.open || reporting() || el('playerCard').open || !picker.hidden || guide.open || editor.open || document.hidden) {
      active = false
      health.pause()
      sound.pause()
      trial.last = null
      sample = now
      count = 0
      return
    }
    health.frame(inside?'interior':vehicle.active?'vehicle':lens?'aim':high?'roof':gesture.active?'action':unbuilt?'edge':'street')
    if(vehicle.driving){const verb=vehicle.bike?'bike':vehicle.bus?'bus':'drive';journey.action(verb);health.discover(vehicle.bike?'bike':'drive')}
    if(inside)health.discover('interior')
    if(high||roof.perched)health.discover('roof')
    if(vault.active){journey.action('vault');health.discover('vault')}
    if(lens)health.discover('aim')
    if (active && visit.enabled) visit.frame(elapsed * 1000)
    active = true
    phase='motion'
    hearts?.tick(dt)
    move(dt)
    created.tick(dt,inside)
    artActions.update(dt)
    player.rooftop=!!high||roof.perched
    if(!trip&&!roof.active&&!high&&!vault.active&&!lowerStep.active&&!drains.moving){
      const onSteps=!inside&&Math.abs(player.x)<4.44&&player.z>.55&&player.z<5.56
      player.level = stockActive?stockholmFloor(player.x,player.z,player.level):onSteps?Math.min(.93,Math.max(0,(5.52-player.z)*.155/.36)):inside ? 0 : player.swimming ? swimLevel(player, outside.canal.position.y) :
      malmo?.nav.ground(player.x,player.z)??Math.max(stairs(player.x,player.z),groundMesh.height(player.x,player.z,(player.level||0)+.225))
    }
    phase='crowd'
    const afloat=vehicle.phase==='water'
    spray.update(dt,player.x,player.z,afloat?vehicle.level:player.level,outside.canal.position.y,
      !inside&&(player.swimming||afloat),afloat,afloat?vehicle.speed:player.entrySpeed||0)
    if (!inside) {
      budget.sample(elapsed)
      if(stockActive)north.update(player,dt)
      else malmo?.life.update(player,dt)
      patrol(dt,tour?.aisle)
      routinesToday()
      density(outside.people, player, yaw, budget.pressure)
      if(ranged(balance.equipped)&&lens)for(const p of outside.people){
        if(dist(p,player)<(balance.equipped==='pop'||balance.equipped==='burst'?vistaReach:actionRange())&&p.action!=='fall'){
          p.g.visible=true
          if(p.distant)p.distant.visible=false
        }
      }
      if (!opening) reactions.update(dt, hp > 0)
      if (visit.enabled) visit.chase(outside.people.some((p) => p.angry))
      outside.ripple.uniforms.time.value = now * 0.001
      outside.detail(budget.pressure)
    }
    player.heldArcade=ranged(balance.equipped)&&!inside&&!player.swimming&&!seat.active&&!vehicle.active&&!balance.picking?balance.equipped:null
    if(gesture.active||!player.heldArcade||!hp||hook.moving||falling||zoomed||opening||unbuilt&&!player.rooftop||roof.view)lens=0
    if(balance.equipped||inside||vehicle.active||vault.active||dodge.rolling||player.action||gesture.active||!hp||hook.moving||drains.moving||falling||zoomed||opening||player.swimming||balance.picking||seat.active||roof.view)inspect=0
    shade=inspect?Math.min(1,shade+dt*4.5):Math.max(0,shade-dt*6)
    player.pulse=Math.max(0,(player.pulse||0)-dt)
    if(!vehicle.active)player.g.visible=!(balance.equipped==='vista'&&lens)
    player.aimZoom=lens;player.aimPitch=pitch
    if((lens||inspect)&&!player.action)player.angle=displayYaw+Math.PI
    pose(player)
    const streetPose=!inside&&!high&&!seat.active&&!vehicle.active&&!vault.active&&!gesture.active&&!lowerStep.active&&!drains.moving&&!falling&&!dodge.alert&&!dodge.rolling&&!player.swimming&&!inspect&&!lens&&(stockActive||player.level===0) && !hook.moving && !trip && !balance.picking && !player.dive && !shade && !roof.view && hp>0
    if(!fieldPose(player,dt,streetPose))travellerPose(player,!inside&&!high&&!seat.active&&!vehicle.active&&!vault.active&&!gesture.active&&!lowerStep.active&&!drains.moving&&!falling&&!dodge.alert&&!dodge.rolling&&!player.swimming&&!inspect&&!lens&&(stockActive||player.level===0))
    if(!inside&&!high&&hp&&!player.swimming&&!seat.active&&!vehicle.active&&!vault.active&&!gesture.active&&!lowerStep.active)dodge.pose()
    const stationSteps=!inside&&!high&&!roof.active&&!vault.active&&!player.action&&!seat.active&&
      Math.abs(player.x)<4.44&&player.z>3.18&&player.z<5.54
    const canalSteps=!player.swimming&&!seat.active&&!vehicle.active&&!inside&&player.level<0&&player.level> -3.24
    if(stationSteps||canalSteps||trip?.mode==='stairs'&&trip.t>.52){
      const phase=canalSteps?player.level*Math.PI/.18:trip?player.level*Math.PI/.172:(5.54-player.z)*Math.PI/.36
      for(const l of player.limbs){
        const lift=Math.max(0,l.s*Math.sin(phase))*Math.min(1,player.pace*1.6)
        l.hip.rotation.x-=.4*lift;l.knee.rotation.x+=.66*lift
        if(l.foot)l.foot.rotation.x-=.26*lift
      }
    }
    roof.pose()
    vault.pose();drains.pose();lowerStep.pose(falling)
    if(hook.moving){
      player.trunk.rotation.x=-.24
      for(const limb of player.limbs){limb.arm.rotation.x=-2.56;limb.elbow.rotation.x=-.26;limb.knee.rotation.x=.83}
    }
    if (player.dive) fallingPose(player)
    if (vehicle.active) vehicle.pose()
    if (seat.active) seat.pose()
    gesture.pose()
    objects.update(dt)
    const rummage=balance.item?.shrub?Math.sin(balance.progress*Math.PI):0
    for(const bin of bins){
      bin.model.visible=!inside&&overview<.32&&(!bin.broken||bin.impacted)
      bin.lid.rotation.x=balance.item?.container===bin?-1.26*rummage:0
    }
    if(balance.picking){
      const kind=balance.pending,item=balance.item
      if(rummage){
        player.trunk.rotation.x+=.6*rummage
        player.limbs[0].arm.rotation.x-=1.55*rummage
        player.limbs[0].elbow.rotation.x-=.55*rummage
      }
      const reclaimed=item?.claimed
      if(balance.tick(dt)){
        journey.action(item?.shrub?'search':kind==='claim'?'take':'return')
        if(item?.shrub){health.discover('search');props.leaves.equip(item)}
        if(kind==='claim'&&!item.find&&!reclaimed)reactions.claim(item.owner)
        updateStats()
        if(item.supply){
          const before=item.id==='armor'?armor:hp
          if(item.id==='armor'){armor=Math.min(100,armor+60);sound.play('armor')}
          if(item.id==='kit')hp=Math.min(100,hp+40)
          hud()
          const gain=(item.id==='armor'?armor:hp)-before
          notify(item.id==='coins'?'Coin pouch · +$15':item.label+(gain?' · +'+gain:' · Already full'),1600)
        }else if(item.find||kind==='claim'&&reclaimed)notify(item.label+' equipped',1200)
        else notify(item.label+(kind==='return'?' returned · +1 karma':item.id==='wallet'?' taken · +5 cash · −1 karma':' equipped · −1 karma'),1200)
      }
    }
    phase='effects'
    const showStreet=!inside && overview<.32
    tour?.tick(dt,showStreet&&stockActive===tour.stock,camera)
    if(dog){
      if(dogDown){
        dog.visible=showStreet
        dogDown=Math.min(.59,dogDown+dt)
        const t=T.MathUtils.smoothstep(dogDown,0,.59)
        dog.rotation.z=t*Math.PI/2
        dog.position.y=dogGround+.15*t+.12*Math.sin(Math.PI*t)
      }else if(showStreet)walkDog(dogWalker,dt,outside.boxes,player)
      else dog.visible=false
    }
    vistaFX.update(dt)
    rewards.tick(dt,showStreet,!vehicle.active&&hp>0&&!player.swimming)
    toys.update(dt,showStreet)
    glass.update(dt)
    streetFX.update(dt,showStreet)
    props?.update(dt,showStreet,showStreet&&!vehicle.active&&!player.swimming&&!seat.active&&!gesture.active,reactions.partner,reactions.verdict,pitch<.48?pickup:null)
    const { x, z } = player
    const onStone = created.added || stockActive || (malmo&&malmoEdge(x,z)>=0) || onBlock(x, z) || stationGround(x,z) || installedStreet(x,z) || (installed && inQuay(x,z))
    if(!inside&&onStone&&!player.swimming)lastStreet=[x,z]
    unbuilt = !inside && !roof.active && !high && !player.swimming && !onStone
    const roadDistance = Math.min(
      Math.hypot(
        Math.max(built[3][0] - x, x - built[3][2], 0),
        Math.max(built[3][1] - z, z - built[3][3], 0),
      ),
      Math.hypot(Math.max(-53.5 - x, x - 71.5, 0), Math.max(-3 - z, z - 37, 0)),
      Math.hypot(Math.max(30.5 - x, x - 71.5, 0), Math.max(-43 - z, z + 3, 0)),
      Math.hypot(Math.max(71 - x, x - 102, 0), Math.max(12 - z, z - 32, 0)),
    )
    const floorView = unbuilt ? clamp(roadDistance / 15, .16, 1) : 0
    const target = vehicle.active ? floorView : opening ? 1 : Math.max(floorView, zoomed)
    overview += (target - overview) * Math.min(1, dt * 8)
    if (Math.abs(target - overview) < 0.001) overview = target
    if (overview > 0.97 && opening) {
      map.open(x, z, false, false, true)
      opening = false
    }
    const underCanopy = z > 0 && z < 5.7 && Math.abs(x) < 4.98
    const flat = !stockActive&&!created.added&&overview > (underCanopy ? 0.025 : 0.77)
    outside.block.visible = outside.canal.visible = !stockActive&&!flat
    if(malmo&&(stockActive||flat))malmo.group.visible=false
    if (vehicle) vehicle.visibility(!flat)
    if (flat) for (const p of outside.people) p.distant.visible = p.g.visible = false
    player.g.scale.setScalar(1 + overview * 2.7)
    if (!inside) map.update(x, z, (unbuilt || flat) ? yaw : 0, flat,vehicle.active)
    // Keep the selected person in the original field of view for a distant arcade interaction.
    const pair = ranged(balance.equipped) && player.action==='strike' ? null : reactions.partner
    if (vehicle.active&&!unbuilt) {
      yaw += Math.atan2(Math.sin(vehicle.yaw-yaw), Math.cos(vehicle.yaw-yaw)) * Math.min(1,dt*6)
      pitch = .4-vehicle.pitch
    }
    phase='camera'
    const goal = pair ? player.angle - Math.PI + 1.06 : yaw
    const delta = goal - displayYaw
    displayYaw +=
      Math.atan2(Math.sin(delta), Math.cos(delta)) * (pair ? Math.min(1, dt * 9) : Math.min(1, dt * 35))
    const streetCamera=!!malmo&&!stockActive&&!inside&&!vehicle.active&&!roof.view&&!trip&&
      !high&&!player.swimming&&(!gesture.active||!!gesture.frame)&&!overview
    const cam = player.swimming
      ? orbit(player, displayYaw, Math.max(0.16, pitch), false, swimWalls, camera.aspect > 1, overview)
      : orbit(player, displayYaw, pair ? 0.24 : pitch, inside, boxes, camera.aspect > 1, overview, streetCamera)
    if (vehicle.active) {
      // Ease the standard sweep out behind the car without hitting its own box.
      const k = vehicle.blend*(1-overview), s=Math.sin(displayYaw), c=Math.cos(displayYaw)
      const flight=vehicle.occupied?.stunt?vehicle.level:0
      let trail=vehicle.bus?15.6:vehicle.bike?4.4:6.3+flight*.54
      for(let r=.25;r<trail;r+=.25){
        if(boxes.some(b=>!b.broken && !b.vehicle && b.h>1.7+r*(vehicle.bus?.56:.32) && Math.abs(x+s*r-b.x)<b.w/2+.18&&Math.abs(z+c*r-b.z)<b.d/2+.18)){
          trail=Math.max(.14,r-.28);break
        }
      }
      // Keep the lens above the deck and pitch down with a sinking car.
      // Lowering the lens here would clip through intact railing spans.
      const rise=vehicle.bus?9.2+Math.max(0,11-trail)*.46-vehicle.pitch*8:
        3.45+flight*.67+Math.max(0,3.8-trail)*.39-(vehicle.phase==='water'?0:vehicle.pitch*trail)
      cam.x += (x+s*trail-cam.x)*k
      cam.z += (z+c*trail-cam.z)*k
      cam.y += (rise+(stockActive?player.level:0)-cam.y)*k
      cam.pitch += (-Math.atan2(rise-1-vehicle.level,trail)-cam.pitch)*k
    }
    outside.sky.position.set(cam.x, cam.y, cam.z)
    const aligning=!lens&&inspect>0&&!inside&&!vehicle.active&&!overview
    reticle.hidden=!lens&&!aligning
    reticle.classList.toggle('aligning',!!aligning)
    const scope=balance.equipped==='vista'
    reticle.classList.toggle('vista',scope&&!!lens)
    const factor=zoomScale()
    if(camera.zoom!==factor){camera.zoom=factor;camera.updateProjectionMatrix()}
    if(player.rooftop){
      let follow=3.72
      // Retract the chase camera before it passes behind a roof wall.
      if(high&&!falling&&!hook.moving&&!drains.moving&&!lens){
        for(let s=.24;s<follow;s+=.14){
          const u=x+s*Math.sin(displayYaw),v=z+s*Math.cos(displayYaw)
          const eye=player.level+1.48+s*Math.tan(clamp(pitch,-.18,.88))
          if(groundMesh.solid(u,v,eye-.28,.14,false,.46)){
            follow=Math.max(.15,s-.17);break
          }
        }
      }
      cam.x=x+follow*Math.sin(displayYaw);cam.z=z+follow*Math.cos(displayYaw)
      cam.y=player.level+1.48+follow*Math.tan(clamp(pitch,-.18,.88))
      cam.pitch=-clamp(pitch,-.18,.88)
      outside.sky.position.set(x,cam.y,z)
    }
    const shot=gesture.frame&&!inside&&!high&&framedView(gesture.frame)
    if(shot){
      const k=gesture.camera
      cam.x+=(shot.pos.x-cam.x)*k
      cam.y+=(shot.pos.y-cam.y)*k
      cam.z+=(shot.pos.z-cam.z)*k
    }else if(gesture.active&&!inside&&!high&&!gesture.frame){
      // A three-quarter view keeps the working hand and the contact point
      // visible when the avatar turns to face a prop.
      const k=gesture.camera
      const u=x+2.55*Math.sin(displayYaw+.62),v=z+2.55*Math.cos(displayYaw+.62)
      if(unobstructed({x,y:1.55,z},{x:u,z:v},boxes,null,1.97)){
        cam.x+=(u-cam.x)*k;cam.z+=(v-cam.z)*k
        cam.y+=(player.level+1.97+gesture.rise-cam.y)*k
        cam.pitch+=(-.28-cam.pitch)*k
      }
    }
    if((lens||inspect)&&!scope){
      // Frame the avatar to the left of the sight line. The aim ray
      // continues to use the exact camera centre, also on portrait screens.
      const a=displayYaw,cy=Math.cos(a),sy=Math.sin(a),distance=inspect?2.16+.38*inspect:2.42+.44*lens
      const frameWidth=distance/camera.projectionMatrix.elements[0]
      const offset=inspect?clamp(.79*frameWidth,.325,.69):Math.min(.59,.53*frameWidth)
      const reach=distance*Math.cos(pitch)
      const eye=player.level+1.53
      let k=1
      for(let f=.09;f<1;f+=.055){
        const u=x+f*(sy*reach+cy*offset),v=z+f*(cy*reach-sy*offset)
        const h=eye+f*distance*Math.sin(pitch)
        if(h<player.level+.22||(stockActive?north.city.nav.solid(u-S,v-S,h+.18,h-.27,.13):groundMesh.solid(u,v,h-.27,.13,false,.44)||malmo?.nav.solid(u,v,h+.18,h-.27,.13))){k=Math.max(.12,f-.075);break}
      }
      // Hide the rig if a wall compresses the camera into our shoulder.
      if(inspect&&k*offset<.31)player.g.visible=false
      cam.x=x+k*(sy*reach+cy*offset);cam.z=z+k*(cy*reach-sy*offset)
      cam.y=eye+k*distance*Math.sin(pitch);cam.pitch=-pitch
    }else if(lens){
      cam.x=x;cam.y=player.level+1.6;cam.z=z;cam.pitch=-pitch
    }
    if(trip&&trip.mode==='lift'){
      cam.x=1.34;cam.z=2.5;cam.y=1.61+room.cabinHeight
      cam.pitch=-.055
    }
    camera.position.set(cam.x, cam.y, cam.z)
    camera.rotation.set(cam.pitch,displayYaw,0,'YXZ')
    if(shot){
      const look=camera.quaternion.clone()
      camera.lookAt(shot.x,player.level+1.1,shot.z)
      camera.quaternion.slerp(look,1-gesture.camera)
    }else if(gesture.active&&!inside&&!high&&!gesture.frame){
      const look=camera.quaternion.clone()
      camera.lookAt(x-.22*Math.sin(displayYaw),player.level+1.03+gesture.rise,z-.22*Math.cos(displayYaw))
      camera.quaternion.slerp(look,1-gesture.camera)
    }
    if(roof.view){
      const c=roof.view
      camera.position.set(c.x,c.y,c.z)
      camera.lookAt(c.tx,c.ty,c.tz)
    }
    if(!inside&&!flat&&!trip&&!roof.view&&!player.swimming)
      (stockActive?north.city.nav:groundMesh).protect(x,(player.level||0)+(vehicle.bus?2.36:1.41),z,camera.position)
    const setBack=!stockActive&&!inside&&!flat&&!trip&&!roof.view&&!player.swimming&&
      malmo?.nav.protect(x,(player.level||0)+(vehicle.bus?2.36:1.41),z,camera.position,seat.furniture)
    if(created.current&&!trip&&!roof.view&&!flat)created.current.protect(player,camera.position)
    // If a wall forces the camera against the backpack, keep the line
    // of sight clear. The standard visibility update restores the rig.
    if((stockActive||!inside&&malmo)&&!vehicle.active&&Math.abs(camera.position.y-player.level-1.42)<.71&&
        (camera.position.x-x)**2+(camera.position.z-z)**2<(setBack||streetCamera&&!lens&&!inspect?1.31:.56)**2)player.g.visible=false
    camera.updateMatrixWorld()
    if(!inside)drawPeople.prepare()
    gaze.update(player, displayYaw, cam.pitch, overview, dt)
    stall?.tick(dt,!inside&&!stockActive&&!flat,gaze)
    const shading=shade&&!player.action&&!gesture.active&&!vehicle.active&&!balance.equipped&&!dodge.alert&&!vault.active&&!falling&&!hook.moving&&!drains.moving
    gesture.shadeEyes(shading?T.MathUtils.smoothstep(shade,0,1):0,gaze.transform)
    const locationRing = el('position')
    locationRing.hidden = overview < 0.78
    if (!locationRing.hidden)
      locationRing.style.transform =
        'translate(-50%, -50%) rotate(' + (displayYaw + Math.PI - player.angle) + 'rad)'
    const back=el('returnArrow')
    back.hidden=!unbuilt||overview<.62||!hp
    if(!back.hidden){
      const dx=lastStreet[0]-x,dz=lastStreet[1]-z
      const angle=Math.atan2(dx*Math.cos(displayYaw)-dz*Math.sin(displayYaw),-dx*Math.sin(displayYaw)-dz*Math.cos(displayYaw))
      back.style.transform='rotate('+angle+'rad)'
    }
    phase='audio'
    sound.update(dt,{player,outside,vehicle,gesture,hook,drains,vault,lowerStep,falling,inside,trip,balance,hp,yaw:displayYaw})
    if(!inside)compass.update(now,displayYaw,vehicle.active)
    phase='focus'
    targets(dt)
    if (now > noticeUntil) el('toast').hidden = true
    if (restoreSun && !inside && !flat) {
      outside.scene.children.find(o => o.isDirectionalLight).shadow.needsUpdate = true
      restoreSun = false
    }
    localLight(player)
    if(!stockActive&&!inside&&!flat)malmo?.update(player,camera,dt)
    if(created.remote&&created.current?.pkg.street?.version===3&&outside.scene.fog?.isFogExp2)
      outside.scene.fog.density=.00275
    phase='draw'
    if(inspectSkip)player.g.updateMatrixWorld()
    else drawPeople(renderer,inside ? room.scene : outside.scene, camera)
    tour?.afterDraw(!gesture.active&&!paused()&&!!hp)
    if (!rendered) {
      if(inspection){
        const asset=created.current
        // The active exterior is temporarily unset during room transitions.
        inspectAsset=asset
        const play=inspectionTools(asset,{player,camera,renderer,
          run(ms,paint){
            inspectSkip=!paint;inspectReject=null
            try{runFrame(last+ms)}finally{inspectSkip=false}
          },
          mark(x,z,h,p,look=false){
            // Offline camera cuts start a new gesture. A released mobile stick
            // can otherwise restore its old heading on the next simulation tick.
            input.reset()
            Object.assign(player,{x,z,level:look?player.level:0,angle:h+Math.PI,pace:0})
            displayYaw=yaw=h;pitch=clamp(p,-1.15,.85)
          },
          status:()=>({inside,roof:!!high,phase:vehicle.phase,action:player.action,seat:!!seat.active,busy:!!gesture.active,
            primary:interaction?.primary?.label,alternate:interaction?.alternate?.label,
            id:creatorTarget?.o?.id||selectedProp?.object?.creatorId||doorway?.slot,edge:!limitNotice.hidden,
            direction:asset.street?.guide?.current?.mode||null,blocked:inspectReject?.reason||null,rejected:inspectReject?.at,support:high?.section?.()||null,
            feedback:el('toast').hidden?'':el('toast').textContent})})
        window.brDraftViews=draftViews(asset,{player,camera,renderer,drawPeople,outside,room,inside,play})
      }
      finishLoading()
      journey.ready()
      visit.add('scene_ready')
      rendered = true
      afterStart()
    }
    if (!el('fps').hidden) trial.add(now)
    count++
    if (now - sample > 1500) {
      const fps = (count * 1000) / (now - sample)
      el('fps').textContent =
        Math.round(fps) +
        ' FPS · ' +
        renderer.info.render.calls +
        ' draws · ' +
        (inside ? 0 : outside.people.filter((p) => p.g.visible).length) +
        ' NPCs' +
        (el('fps').hidden ? '' : '\n' + trial.label())
      const next =
        budget.pressure >= 2
          ? Math.max(0.65, scale - 0.12)
          : budget.pressure === 0 && fps > 46
            ? Math.min(1, scale + 0.06)
            : scale
      if (scale !== next) {
        scale = next
        resize()
      }
      count = 0
      sample = now
    }
  }
}
start().catch((e) => {
  finishLoading()
  visit.add(acquired ? 'startup_failed_scene' : 'startup_failed_webgl')
  el('toast').textContent = '3D unavailable. Enable WebGL 2 and reload. ' + e.message
  console.error(e)
})

// A second thumb can release over a button without Chrome emitting a click.
// Treat a stationary, uncancelled release as activation and suppress its echo.
const presses = new Map()
document.addEventListener('pointerdown', (e) => {
  const target = e.target.closest('button:not(#openStats)')
  if (e.pointerType === 'touch' && target) presses.set(e.pointerId, { target, x: e.clientX, y: e.clientY })
})
document.addEventListener('pointercancel', (e) => presses.delete(e.pointerId))
window.addEventListener('blur', () => presses.clear())
document.addEventListener('pointerup', (e) => {
  const press = presses.get(e.pointerId)
  presses.delete(e.pointerId)
  if (!press || Math.hypot(e.clientX - press.x, e.clientY - press.y) > 12) return
  if (!press.target.contains(document.elementFromPoint(e.clientX, e.clientY))) return
  press.target.click()
})
document.addEventListener(
  'click',
  (e) => {
    if (e.pointerType === 'touch' && e.target.closest('button:not(#openStats)')) e.stopImmediatePropagation()
  },
  true,
)
