import {areaCrossings} from './creator/crossings.js'
import {archiveAttempt} from './creator/archive-checks.js'
import {api as gameApi,builderChecks,shareAfterKnockout,track} from './community.js'
import {knockoutFall} from './knockout.js'
import {playerFeedback} from './player-feedback.js'
import {observePlay} from './play-observer.js'
import {captureScene} from './replay/scene.js'
import {world as communityState} from './shared.js'
import {streetMarks} from './play/markings.js'
import {cityResponse} from './play/response.js'
import {playMap} from './play/map-play.js'
import {discovery} from './play/discovery.js'
import {stores} from './play/stores.js'
import {progression} from './play/progress.js'
import {challenges} from './play/challenges.js'
import {bindStudio,openStudio,identify,afterStart,openedPreview,failedToPreview,studioOpen,canBuildInterior,regionalBuild,buildSubject,navigationCheck} from './creator/studio.js'
import {sharedMap} from './creator/runtime.js'
import {localBuild,crossings} from './malmo/links.js'
import {draftViews,inspectionTools,drawSkyline,skylineLook} from './creator/views.js'
import {requested,classic,pack,draftId} from './creator/store.js'
import {previewName} from './creator/build-path.js'
import {fieldPose} from './central/field-motion.js'
import {crowdPass} from './central/crowd-pass.js'
import {travellerPose} from './central/avatar.js'
import {prepareStation,stationWeather} from './central/render-station.js'
import {routines} from './daily.js'
import {evasion,escapeEncounter} from './evasion.js'
import {statFeedback} from './stat-feedback.js'
import {radar} from './radar.js'
import {sound} from './soundscape.js'
import {gestures} from './gestures.js'
import {propPlay} from './prop-play.js'
import {downpipes} from './downpipes.js'
import {terrain} from './terrain.js'
import {vaulting} from './vault.js'
import {squeeze,footStep,occupied,vehicleStep,sillStep} from './traversal.js'
import {crouchPose} from './human/traverse.js'
import {runningLedge} from './ledges.js'
import {grapple} from './grapple.js'
import {bindCommunity,controlsUsed,event,entryPlan,journey,sharingLoop,shared,escapeTest,excludedBrowser} from './community.js'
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
import {equipment} from './play/gear.js'
import {lineTarget} from './play/roof-lines.js'
import {roofPickups} from './play/roof-pickups.js'
import {lineReach} from './play/line-range.js'
import {onAvatar,dousing,automatic,aimable,club} from './play/gear-rules.js'
import {splash} from './splash.js'
import { chase,streetRig,wallView } from './chase-camera.js'
import { crashHealth } from './impact.js'
import { ride } from './ride.js'
import {boardName,districtFleet,startFleet,startPoint,swimPose} from './play/mobility.js'
import {play} from './play-options.js'
import {outline,chooseContact,focusAngle,targetCorners} from './focus.js'
import { contributions } from './contributions.js'
import { collisionBoxes, spawn } from './quay-profile.js'
import { atQuayEdge, quay, inQuay } from './quay.js'
import * as cue from './cue.js'
import { bridgeDive, walkingBoxes, moveOutside, swimWalls, swimLevel, fallingPose } from './canal.js'
import { PlayerLook } from './head.js'
import { visit, measure, reporting } from './playtest.js'
import {driveCheck} from './drive-check.js'
import {tripGuide} from './malmo/trip-guide.js'
import {driveOrigin,driveCarId,crossingName} from './malmo/street-test.js'
import { FrameSample } from './sample.js'
import { actor, pose, alignWeapon } from './people.js'
import { keepsakes } from './keepsakes.js'
import { advance, dist, social, orbit, interactionView, reach, arcadeReach, vistaReach, clearTag, unobstructed } from './motion.js'
import {controls,guardNavigation} from './controls.js'
import { Budget, density, sightActors, stairs } from './crowd.js'
import { limits } from './draft.js'
import { station, junction, credit, inJunction } from './blocks.js'
import { onBlock, built, installFootprint } from './exterior.js'
import {buildableAt,stationPaving} from './districts.js'
import {nearEdge,installedStreet,streets,corridors,stationPart} from './areas.js'
import {StreetRepair} from './street-repair.js'
import { stageStreet } from './stage-street.js'
import {foliageView} from './street.js'
import { makeMap } from './map.js'
import * as T from 'three'
import { appendQuay, outdoors, shellPalette, waitingRoom } from './world.js'
import { atStation } from './station-approaches.js'
import { attachStationExterior } from './station-exterior.js'
import { slot,validate } from './layout.js'
import {walkIns} from './rooms/walk-in.js'
import {shoulderRig} from './rooms/shoulder-camera.js'
import {chooseFloor} from './lift-picker.js'
import {protectProps} from './rooms/strike-ray.js'
import { cityEntrances,closestDoor,sightDoor } from './entrances.js'
import {interiorKit} from './interior-kit.js'
import {windowPlay} from './window-play.js'
import {roofWalk,ebbaPerch} from './roof-walk.js'
import {landingHealth,landing,lookout,furnishLobby} from './loft.js'
import {tuneFor} from './drive-feel.js'
import {streetPlay} from './street-play.js'

import {liftAt,otherFloor} from './stockholm/skywalk.js'
import {edgeDistance} from './stockholm/streets.js'
import {vehicleMargin} from './playable.js'
import {pedestrians} from './malmo/life.js'
import {parking,copyVehicle} from './malmo/parking.js'
import {southMap} from './malmo/cartography.js'
import {market} from './malmo/stall.js'
import {district as makeMalmo} from './malmo/model.js'
import {stationPlay} from './malmo/station-play.js'
import {travelEdge as malmoEdge,unbuiltStreet,outerMargin} from './malmo/region-boundary.js'
import {pin as malmoPin,ll as malmoLL,es as malmoES} from './malmo/places.js'
import {bearingAt} from './creator/player-marker.js'
import {local as siteLocal,project as siteProject} from './creator/site.js'
import {S,lonLat as stockholmLL,stockholmStop,nearestStop,landingAt} from './stockholm/places.js'
import {mapLanding,nearRoute} from './map-landing.js'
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
const replayStage=document.body.dataset.replayStage==='1'
if(!replayStage)measure(() => stopInput?.())
function finishLoading(){
  const screen=el('loadingScreen')
  screen.hidden=true
  screen.replaceChildren()
}
async function start() {
  if(!replayStage)journey.begin()
  residentAtlas(portraits,study)
  el('gameVersion').textContent='Base Reality · v'+version
  // Only the standalone Stockholm playtest supplies a fallback. Hosted links
  // keep their original query and the normal default landing.
  let initialStock=stockholmStop(entryPlan.area)
  el('loadPhase').textContent=requested?'Opening your area…':initialStock?'Opening Stockholm…':'Opening Malmö…'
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
  if(replayStage){
    // Same pinned renderer and art. Stop before input, account/creator
    // state, progression, sound, AI, release polling or any play loop.
    const {mountStage}=await import('./replay/scene-stage.js')
    finishLoading()
    return mountStage({renderer,camera,outside,player,localLight})
  }
  const account=requested?null:bindCommunity(player)
  const created=sharedMap(outside,player,identify,bindStreet,()=>vehicle.occupied?.place||player.basin?.place,navigationCheck,()=>vehicle.occupied)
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
  const props=play.wallet && keepsakes(outside.scene,player,balance,outside.people,outside.boxes,
    safeStep,key=>activity.collected(key))
  const params=new URLSearchParams(location.search)
  const privatePlay=document.body.dataset.creatorPreview!==undefined
  const approachCheck=privatePlay&&document.body.dataset.pilot!==undefined&&
    excludedBrowser()&&['existing','arrival'].includes(params.get('drive'))
  const checkDrive=privatePlay&&document.body.dataset.pilot!==undefined&&
    !requested&&!location.hash&&(approachCheck||['streets','emporia','ovagen'].includes(params.get('drive')))&&
    [...params.keys()].every(k=>k==='drive'||k==='qa'||approachCheck&&k==='from')
  let roadTest=null
  const driveTune=tuneFor(privatePlay?params.get('feel'):'sport')
  // A clean private start with temporary gear cannot earn, share or
  // modify an account. Regular course starts always use the real ledger.
  const rehearsal=privatePlay&&!requested&&!location.hash&&
    /^\?try=(equipment|cafe|arms|dealer|sports|cart|football|bench|tools|grapple|carry|range|splash|throw|utility|grip|scope|driver|patrol|chase|takeover|convoy)$/.exec(location.search)?.[1]
  const streetTrial=['driver','patrol','chase','takeover','convoy'].includes(rehearsal)
  const practice=classic||escapeTest||params.has('draft')||location.origin==='https://draft.invalid'||
    privatePlay&&['try','drive','rooms','playtest','study'].some(k=>params.has(k))
  const activity=progression({api:gameApi,balance,props,notify,update:updateStats,practice,
    inviteCode:params.get('challenge'),placeId:params.get('build'),registered:()=>!!communityState.profile})
  communityState.onEnrolled=activity.enroll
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
  const vistaFX=vistaPlay(outside)
  const artActions=objectActions()
  const hook=grapple(outside,player)
  let routeFocus=null,artFocus,roomArt,sitePlan,falling=null
  let pane,pipe,pet,selectedProp,scenery,high,trip,oldRoom
  function leaveRoof(){
    gesture.reset()
    hook.reset()
    vault.reset();lowerStep.reset();drains.reset();player.crouch=0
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
  const follow=chase()
  const vehicle = play.car && ride(outside,player,notify,(_car,loss,total)=>{
    const after=crashHealth(hp,loss,total)
    if(after!==hp){hp=after;updateStats()}
  },camera,(kind,speed)=>observer.contact(kind,speed))
  let board = false, playful=null, mooring=null
  // The station and installed quay share the same walkable ground guard.
  const vault=vaulting(player),groundMesh=terrain(outside.block,outside.boxes)
  const lowerStep=descent(player,groundMesh)
  const drains=downpipes(outside,player,groundMesh)
  const toys=arcade(outside,player,safeStep,vehicle,vistaFX,p=>{
    reactions.witness(p);balance.social(false,p)
    if(!p.armsDealer)props.drop(p,false)
    outside.onTag?.(p,'puff');updateStats()
  },artActions.box)
  el('carHelp').hidden = !play.car
  el('canalHelp').hidden = !play.dive
  const exitButton=el('leaveCar')
  function leaveVehicle() {
    if(!paused()&&rail?.driving){rail.leaveCab();release();return}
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
  let north,stockActive=false,stockHome,malmo,loadingSouth,rail
  // Seeing a landmark across the harbour must not increase arcade reach.
  const actionRange=()=>{
    if(stockActive)return 720
    // Measure the Vista ray from the actual eye, including on walk-in roofs
    // and parapets where no legacy district landing is mounted.
    if(balance.equipped==='vista'&&player.level>1)return Math.hypot(camera.position.y,130)
    return high?.district?Math.hypot(player.level,130):130
  }
  function respectKits(){
    if(!malmo)return
    const units=streets.filter(u=>u.loaded)
    if(installed)units.push(quay)
    malmo.cover(units)
  }
  async function loadSouth(){
    malmo=outside.malmo=await (loadingSouth??=makeMalmo(outside,!classic&&(!draftId||localBuild(destination))?map.sparse:null))
    if(!classic&&!draftId)malmo.region?.observe(navigationCheck)
    if(!malmo.registered&&props){props.leaves.park([],malmo.items.bins);malmo.registered=true}
    homes.bind(malmo)
    rail??=stationPlay(malmo,outside,player,(x,z)=>{
      const landing={x,z,w:.68,d:.68}
      return malmo.nav.safe(x,z,0,.34)&&!groundMesh.solid(x,z,0,.32)&&
        !pavements.some(b=>!b.broken&&intersects(landing,b))&&
        !outside.people.some(p=>Math.hypot(x-p.x,z-p.z)<.75)
    },(angle,tilt)=>{displayYaw=yaw=angle;pitch=tilt},notify)
    malmo.life??=pedestrians(malmo,outside)
    respectKits()
    if(vehicle&&!malmo.fleet){
      const bays=parking(malmo,outside,vehicle,[exteriorBarriers,outside.boxes,pavements])
      exteriorBarriers.push(...bays)
      outside.boxes.push(...bays)
      pavements.push(...bays)
      districtFleet(vehicle,malmo,false,[exteriorBarriers,pavements])
    }
    vendors.city('malmo')
    const [south]=await Promise.all([southMap(),malmo.life.warm()])
    map.south=south
  }
  const stockLift=el('stockLift'),floorPicker=el('floorPicker')
  let pendingLift
  function selectFloor(options){
    release()
    chooseFloor(floorPicker,options)
  }
  function cancelLiftTap(){
    if(pendingLift)clearTimeout(pendingLift.timer)
    pendingLift=null
  }
  function liftAction(){
    if(!stockActive||inside||homes.inside||!hp||falling||player.action||seat.active||vehicle.active||
      input.pinching||overview>.1||lens||order||balance.picking||gesture.active)return null
    const end=liftAt(player.x-S,player.z-S,player.level)
    return end&&!outside.people.some(p=>p.angry)?end:null
  }
  function rideStockholm(here){
    if(paused()||liftAction()!==here)return
    const dest=otherFloor(here)
    if(!arriveStockholm({...dest,spawn:[dest.x+S,dest.z+S]})){
      notify('Landing busy · Try again in a moment',1800)
      return
    }
    stockLift.hidden=true
    notify(dest.name+(dest.y>0?' · Lookout':' · Street level'),1700)
  }
  stockLift.onclick=e=>{
    const here=liftAction(),again=here===pendingLift?.here
    cancelLiftTap()
    if(paused()||!here)return
    if(again||e?.shiftKey){
      const other=otherFloor(here),upper=here.y?here:other
      selectFloor({current:here.y?'roof':0,groundName:(here.y?other:here).name,
        upperName:upper.name==='Mosebacke'?'Skywalk':'Lookout',choose:()=>rideStockholm(here)})
    }else if(!e?.detail)rideStockholm(here)
    else pendingLift={here,timer:setTimeout(()=>{pendingLift=null;rideStockholm(here)},300)}
  }
  function leaveStockholm(){
    cancelLiftTap()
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
  let northReady
  async function prepareNorth(first=false){
    if(northReady)return northReady
    northReady=(async()=>{
      if(!first)await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      north=await districtPlay(outside,camera,vehicle,map)
      homes.bind(north.city,true)
      vendors.city('stockholm')
      exteriorBarriers.push(...north.apron)
      outside.boxes.push(...north.apron)
      pavements.push(...north.apron)
      districtFleet(vehicle,north.city,true,[exteriorBarriers,pavements,north.apron])
    })().catch(error=>{northReady=null;throw error})
    return northReady
  }
  async function startStockholm(stop,first=false){
    try{
      await prepareNorth(first)
      return arriveStockholm(stop)
    }catch(error){
      console.error('Stockholm setup',error)
      health.issue('frame','.stockholm')
      return false
    }
  }
  function travelBlocked(){
    if(pickingCity&&!hp)return
    if(vehicle.active)return 'driving'
    if(inside||rail?.active)return 'inside'
    if(outside.people.some(p=>p.angry))return 'pursuit'
    if(falling||balance.picking||player.action||!hp)return 'busy'
  }
  function mapGround(u,v){
    return malmo.nav.safe(u,v,0,.43)&&malmo.nav.ground(u,v)==null&&
      !(u>71.16&&u<98.84&&v>-43&&v<59&&(v<12.35||v>31.65))&&
      !groundMesh.solid(u,v,0,.36)&&created.clear(u,v)!==false
  }
  function mapFree(u,v){
    const actor={x:u,z:v,w:.82,d:.82}
    return !pavements.some(p=>!p.broken&&intersects(actor,p))&&
      !outside.people.some(p=>Math.hypot(u-p.x,v-p.z)<.83)
  }
  const nearPath=(x,z)=>nearRoute(malmo.roads,malmoES(x,z))
  async function mapVisit(request){
    const {stop,city,alive}=request,northern=city==='stockholm'
    if(travelBlocked())return {reason:travelBlocked()}
    try{
      if(northern)await prepareNorth()
      else if(city==='malmo'&&!malmo)await loadSouth()
      else if(city!=='malmo')return {reason:'blocked'}
    }catch{return {reason:'loading'}}
    if(!alive())return false
    const reason=travelBlocked()
    if(reason)return {reason}
    const y=stop?.y??0
    const result=northern
      ?mapLanding(request,(u,v)=>north.terrain(u,v,y),(u,v)=>north.free(u,v,y))
      :mapLanding(request,mapGround,mapFree,nearPath,(u,v)=>malmo.nav.test(...malmoES(u,v),1.75,.12,.43))
    if(!result.point||result.confirm){
      if(result.point&&!northern)result.street=malmo.street(...result.point)
      return result
    }
    const [x,z]=result.point
    // A proposed landing never revives or moves a player until accepted.
    if(pickingCity&&!hp)reset()
    const exact=stop&&x===stop.spawn[0]&&z===stop.spawn[1]
    if(exact)return visitGround(x,z)
    const yaw=stop?.yaw??(Math.hypot(x-request.goal[0],z-request.goal[1])<.2?-.57:Math.atan2(x-request.goal[0],z-request.goal[1]))
    if(northern)return arriveStockholm({...stop,spawn:[x,z],yaw,y,pitch:stop?.pitch??.08,exact:true})
    return visitGround(x,z,{city,spots:[[x,z]],goal:request.goal,resolved:true,yaw})
  }
  let visitGround
  const map = await makeMap(outside.scene,visitGround=function spawnHere(x,z,approach){
    if(approach?.mapPick)return mapVisit(approach)
    if(pickingCity&&!hp)reset()
    // Spawn at a tested landing in the selected block. A green roof,
    // canal boundary or moved car never becomes a spawn point.
    if(inside||falling||vehicle.active||rail?.active||balance.picking||player.action||!hp||
      outside.people.some(p=>p.angry))return false
    // Free map picks use the selected building's walk-up or clear ground.
    // Test against today's colliders before moving anyone. Named visits keep
    // their authored camera, floor and opening logic below.
    let pickedYaw
    if(approach){
      const look=(u,v)=>Math.hypot(u-approach.goal[0],v-approach.goal[1])<.2?-.57:Math.atan2(u-approach.goal[0],v-approach.goal[1])
      if(approach.city==='stockholm'){
        const targets=approach.spots.map(spawn=>({spawn,y:0,yaw:look(...spawn),pitch:.08}))
        const tryOther=ok=>ok||!!north&&targets.slice(1).some(arriveStockholm)
        return north?targets.some(arriveStockholm):startStockholm(targets[0]).then(tryOther)
      }
      if(approach.city!=='malmo')return false
      if(!malmo)return loadSouth().then(()=>spawnHere(x,z,approach))
      // Check the point first, then a short ring around each possible
      // entrance. Reject water, unfinished ground, walls and occupied spots.
      search:for(const radius of approach.resolved?[0]:[0,.83,1.8,3.8,6.6,10.5,15]){
        for(const [a,b] of approach.spots)for(let j=0;j<(radius?14:1);j++){
          const u=a+radius*Math.cos(j*Math.PI/7),v=b+radius*Math.sin(j*Math.PI/7)
          if(!mapGround(u,v)||!mapFree(u,v))continue
          x=u;z=v;pickedYaw=approach.yaw??look(x,z);break search
        }
      }
      if(pickedYaw==null)return false
    }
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
    if(!approach&&!stopM&&!onBlock(x,z)&&!installedStreet(x,z)&&!(installed&&inQuay(x,z)))return false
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
    displayYaw=yaw=pickedYaw??stopM?.yaw??installedStreet(x,z)?.viewYaw ?? (inQuay(x,z)?-2.65:-.57)
    pitch=stopM?.pitch??installedStreet(x,z)?.viewPitch??.12
    Object.assign(player,{x,z,level:0,angle:yaw+Math.PI,pace:0,dive:0,swimming:false})
    if(atCentral){placeOpening(openingPose({city:'malmo'}));startMeeting('malmo')}
    return true
  })
  map.places=created
  canvas.addEventListener('webglcontextrestored', () => { restoreSun = true;map.invalidate() })
  // Sole samples are visual only. The existing navigation and collision
  // code still owns the single supported level and the movement trajectory.
  player.shoeFloor=(x,z,h)=>high?.car?high.sole(x,z):inside?h:homes.inside?homes.inside.live.shoeFloor(x,z,h):stockActive?stockholmFloor(x,z,h):
    malmo?.nav.ground(x,z)??Math.max(stairs(x,z),groundMesh.height(x,z,h+.225))
  const startPatrol=outside.people.length
  const patrol=patrols(outside,player)
  const testPatrol=escapeTest?outside.people.slice(startPatrol):null
  let encounter=null
  const drawPeople=crowdPass(outside,camera,player,renderer)
  const routinesToday=routines(outside,vehicle)
  const dodge=evasion(player,outside.scene)
  const collapse=knockoutFall(player)
  const observer=observePlay(track)
  function completed(verb){
    journey.action(verb)
    observer.action(verb)
  }
  const counters=statFeedback(el,player,camera,observer.stat)
  let pickingCity=false,downTime=0
  const cityKey=()=>created?.remote?'community':stockActive?'stockholm':'malmo'
  const feedback=playerFeedback({
    track,send:body=>gameApi('feedback',body),share:shareAfterKnockout,
    respawn(){
      reset()
      if(created.primary)arriveBuild(created.primary)
      track('respawn')
      observer.spawn(cityKey())
    },
    chooseCity(){
      track('change_city')
      pickingCity=true
      release()
      // The usual world map keeps its playable pins and builder entry points.
      // Closing it without spawning should leave the player on the same screen.
      if(classic){track('map');map.open(player.x,player.z,true)}
      else openStudio({city:'world',mode:'area'}).catch(()=>{if(!studioOpen())feedback.show()})
      event('map')
    }
  })
  function endLife(cause){
    if(collapse.active||falling)return
    const airborne=!inside&&!stockActive&&!homes.inside&&(gear.moving||drains.moving||hook.moving||vault.active||lowerStep.active||roof.view)
    const floor=airborne?groundMesh.roofAt(player.x,player.z,player.level+.05):undefined
    collapse.start({boxes,vehicle,seat,floor,water:player.basin?.y??outside.canal.position.y})
    downTime=0
    cancelLiftTap()
    release()
    balance.cancel()
    dodge.reset()
    gesture.reset()
    sharingLoop.dismiss()
    zoomed=lens=overview=0
    notify('')
    track('ko',{cause})
  }
  const fallenTarget=new T.Vector3(),fallenLook=new T.Vector3()
  function downPose(dt){
    if(!collapse.active)endLife('other')
    collapse.pose(dt)
    downTime+=dt
    const r=player.ragdoll
    if(r&&player.g.visible){
      // Follow the pelvis and chest as the body drops. Aim slightly below
      // the settled pose to keep it clear of the mobile action panel.
      fallenTarget.set(player.x+(r.hip.x+r.chest.x)*.5,player.g.position.y+(r.hip.y+r.chest.y)*.5-.39,
        player.z+(r.hip.z+r.chest.z)*.5)
      const dist=camera.position.distanceTo(fallenTarget)
      camera.getWorldDirection(fallenLook).multiplyScalar(dist).add(camera.position)
      camera.lookAt(fallenLook.lerp(fallenTarget,T.MathUtils.smoothstep(downTime,0,.83)))
      camera.updateMatrixWorld()
    }
    if(downTime>1.3&&(collapse.settled||r?.grounded>=12||downTime>3.9)&&!feedback.open&&!studioOpen()&&picker.hidden){
      pickingCity=false
      if(!opening){
        feedback.show()
        track('menu')
      }
    }
  }
  let armor=0
  const compass=radar(map,player,outside.people)
  function receiveHit(attacker,bullet=false,arcade=false,ownTrace=false){
    if(hp<=0||dispatch.recovering)return null
    if(bullet&&!dodge.fire(attacker,arcade,!!attacker?.armsDealer,ownTrace))return null
    if(attacker)compass.warn(attacker)
    const loss=arcade?(bullet?10:5):20
    if(armor>0){
      armor=Math.max(0,armor-loss);hud();sound.play('armor')
      notify(armor?'Armor absorbed the hit':'Armor depleted',800)
      return null
    }
    if(hp<=loss||balance.item?.id!=='wallet')balance.cancel()
    track('hurt',{cause:'hit'})
    hp = Math.max(0, hp - loss)
    hud()
    if(!hp)endLife('hit')
    return hp === 0
  }
  const reactions = social(player, outside.people, outside.boxes,receiveHit,(hug,person,special,origin)=>{
    const moment=tour?.contact(hug,person,special,gesture.kind==='slam',origin)
    if(!moment)completed(hug?'hug':gesture.kind==='slam'?'slam':special&&ranged(balance.equipped)?'shoot':'attack')
    health.discover(hug?'hug':'attack')
    if(!hug&&special&&ranged(balance.equipped))health.discover('shoot')
    balance.social(hug,person)
    if(!hug){
      outside.onTag?.(person)
      if(balance.equipped==='crowbar')sound.play('metal',person,.86,.72)
    }
    // A wallet next to the key ring competes for the same tap.
    const droppedKeys=moment?.endsWith('-punch')
    const punch=!!origin&&!special&&!player.pry
    if(!hug&&props&&!moment&&(!person.armsDealer||punch)){
      const trick=special&&ranged(balance.equipped)
      if(trick)toys.impact(balance.equipped,person)
      const item=props.drop(person,special&&!trick,punch)
      if(item?.id==='pop')notify('Sund pistol dropped · Look by their feet',1200)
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
      completed(id)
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
    boxes:pavements,safe:safeStep,heal(){const before=hp;if(hp){hp=Math.min(100,hp+8);hud()}return hp-before}})
  function perform(kind,point,effect,opts){
    if(gesture.start(kind,point,inside?boxes:pavements,effect,opts)){release();return true}
    notify('Step closer for a clear approach',1100)
    return false
  }
  let lastStreet=[-6,10]
  let unbuilt = false,
    overview = 0,
    displayYaw = 0
  const doors=cityEntrances()
  const layouts=new Map()
  const nearRig=shoulderRig(),streetRigView=streetRig()
  outside.observeDamage=(surface,source,broken)=>{
    try{
      if(track.enabled?.()&&!requested&&!created.primary&&!created.current)
        track('surface',{surface,source,broken:+!!broken})
    }catch{} // Optional diagnostic delivery cannot cancel an actual hit.
  }
  const homes=walkIns(outside,player,key=>key===slot||layouts.has(key)||!!created.roomKey(key))
  const hatchGear=roofPickups({props,player,balance,blocked:hook.blocked,visible:homes.visible})
  const sniper=action('take','Equip sniper'),swapSniper=action('take','Swap for sniper')
  let sightPickup=null,sightBoard=null
  function takeAction(p){
    if(p.hatch)return balance.replaces(p)?swapSniper:sniper
    const label=p.id==='wallet'?'Take wallet':p.supply?'Collect '+p.label:
      (balance.replaces(p)?'Swap for ':'Equip ')+p.label
    return action('take',label,p.find||p.claimed?0:-1)
  }
  function takeLoose(item){
    if(!props.reachable(item)||!Number.isFinite(dropX(item)))return
    if(balance.start('claim',item)){pickup=false;sightPickup=null;release()}
    else notify('Make room to swap equipment',1100)
  }
  let pointedRifle=false
  outside.buildings=homes.hits
  outside.surfaceFeedback=(edit,crime=true)=>{
    if(!edit)return
    if(crime)outside.onOffence?.('damage',edit.point)
    if(edit.glass)sound.play('glass',edit.point)
    else sound.play('metal',edit.point)
    notify(edit.label,770)
  }
  outside.buildingImpact=event=>{
    const edit=homes.hits.vehicle(event)
    outside.surfaceFeedback(edit,false)
    return edit
  }
  let homeAction=null,gearTarget=null,walkLine=null
  function lineFloor(x,z,top,own){
    const custom=created.clear(x,z)
    const feet=custom!=null?0:stockActive?stockholmFloor(x,z,0):malmo?.nav.ground(x,z)??
      Math.max(stairs(x,z),onBlock(x,z)?groundMesh.height(x,z,.24):0)
    if(!Number.isFinite(feet)||Math.abs(feet)>.65)return null
    if(!(custom??(stockActive?north.safe(x,z,feet):malmo?.nav.safe(x,z,feet,.35,null,true)??onBlock(x,z))))return null
    if(!stockActive&&!created.remote&&onBlock(x,z)&&groundMesh.solid(x,z,feet,.26,false,top-feet+1.62))return null
    if(outside.people.some(q=>q.g.visible&&Math.abs(q.level-feet)<1&&Math.hypot(q.x-x,q.z-z)<.64))return null
    if(outside.fleet.some(q=>q!==own&&!q.retired&&q.mesh?.visible&&Math.hypot(q.x-x,q.z-z)<1.6))return null
    return feet
  }
  const gear=equipment({outside,player,pavements,balance,props,seat,vehicle,toys,camera,notify,perform,vistaFX,
    visible:target=>homes.visible(target),
    // A continuous walk-in and a roof can overlap the original solid
    // building footprint. Their live floors/panels replace that rectangle.
    layered:()=>!!(homes.inside||high),
    safe(x,z,level=player.level,fromX=player.x,fromZ=player.z){
      if(inside)return false
      if(high)return (high.district?high.tread(x,z,level,.29)!=null:
        high.supports?high.supports(x,z):groundMesh.tread(x,z,level,.29)!=null)&&!hook.blocked(x,z)
      const floor=homes.step(x,z,level,.21,fromX,fromZ)
      if(floor!==null)return floor!==false&&Math.abs(floor-level)<.29
      return safeStep(x,z)
    },
    lineRevision:()=>homes.lineRevision,
    mounted:()=>(high?.returnLine||high?.balcony)&&!hook.top?high:walkLine&&walkLine.walkIn===homes.inside?.b.id?walkLine:null,
    roofTarget(){
      if(inside||roof.active||hook.moving||falling||drains.moving||vault.active||trip||player.swimming)return null
      return lineTarget({player,yaw:displayYaw,pitch,homes,asset:created.current,high,clear:lineFloor,
        legacy(dx,dz){
          if(stockActive||created.remote||!onBlock(player.x,player.z))return null
          const top=groundMesh.climb(player,dx,dz,lineReach)
          return top&&onBlock(top.x,top.z)?top:null
        }})
    },
    onRoof(target,origin){
      const prior=walkLine||high
      walkLine=high=null;hook.reset();player.rooftop=false
      if(!target.down||target.balcony||target.walkIn){
        // Reversing a line must cross the same sill and return to the
        // earlier floor or deck. Keep the chain local to this ascent.
        const back=!target.down?{...origin,lip:target.lip,anchor:target.anchor,down:true,
          via:target.via?.slice().reverse(),valid:target.exitValid,
          resume:origin.level>1?prior:null}:null
        const post=target.resume||{...target,returnLine:back}
        if(post.walkIn)walkLine=post
        else{
          high=post
          if(!post.balcony)hook.mount(high)
          player.rooftop=true
        }
      }else if(target.resume){
        if(target.resume.walkIn)walkLine=target.resume
        else{high=target.resume;player.rooftop=true}
      }
      pitch=(target.opening||target.balcony||target.resume?.opening||target.resume?.balcony) ? .035 : .27
    },
    offence(actor,id){
      if(actor){
        reactions.witness(actor)
        if(!actor.armsDealer)props?.drop(actor,false)
        outside.onTag?.(actor,id)
      }else{
        reactions.claim(null)
        outside.onOffence?.('damage')
      }
      balance.social(false,actor);updateStats()
    },
    aiming:()=>!!lens,
    fireContinuous(id,target,point){
      if(!toys.canPlay(id))return false
      if(!lens&&target?.wall){
        if(fireAtVehicle(target,id))player.pulse=.32
        return
      }
      if(!lens&&target?.cargo&&gear.act('gear:shoot',target))return
      if(!lens&&target?.g&&target.action!=='fall'&&contactAngle(target)!==null&&gear.strikeActor(target,id,point))return
      shotDirection(target?.g||target?.cargo?null:target)
      const hit=vistaFX.pick(camera,actionRange(),true,lookVector)
      if(gear.fireRay(id,camera.position,lookVector,actionRange(),hit)){
        player.pulse=.32
        player.angle=displayYaw+Math.PI
      }
    }
  })
  // The reticle resolves gameplay. The visible shoulder and barrel then
  // converge on that exact world point, including off-centre taps.
  const stance={yaw:0,pitch:0,moveYaw:0,sighted:false,firing:false}
  const shotPose={item:null,pan:0,tilt:0,left:0}
  const aimAxis=new T.Vector3(),barrel=new T.Vector3()
  function trackWeapon(dt,dx,dz){
    const equipped=player.heldArcade
    if(!equipped||!hp||opening||zoomed||trip||gesture.active||dodge.rolling||
       vault.active||drains.moving||lowerStep.active||falling||hook.moving||
       player.action&&player.action!=='strike'){
      player.weaponAim=null
      shotPose.left=0
      return
    }
    player.weaponAim=stance
    stance.moving=dx*dx+dz*dz>1e-8
    stance.moveYaw=stance.moving?Math.atan2(dx,dz):player.angle
    stance.sighted=!!lens
    if(shotPose.item!==balance.equipment)shotPose.left=0
    const weight=T.MathUtils.smoothstep(shotPose.left,0,.16)
    // Blend in camera space. Rewrapping an absolute shot bearing while
    // dragging past its antipode would reverse the shoulders in one frame.
    stance.yaw=displayYaw+Math.PI+weight*shotPose.pan
    stance.pitch=clamp(pitch+weight*shotPose.tilt,-Math.PI/2,Math.PI/2)
    stance.firing=gear.firing||shotPose.left>.08
    shotPose.left=Math.max(0,shotPose.left-dt)
  }
  outside.gearFX.pointAt=(id,to,ray)=>{
    if(!to||balance.equipped!==id)return
    const dx=to.x-player.x,dy=to.y-(player.level||0)-1.32,dz=to.z-player.z
    aimAxis.set(dx,dy,dz)
    // An obstruction between the trailing camera and the shoulder must
    // never turn a shot back through the avatar.
    if(ray&&aimAxis.dot(ray)<=.12)aimAxis.copy(ray)
    if(aimAxis.lengthSq()<1e-8)return
    aimAxis.normalize()
    stance.yaw=Math.hypot(aimAxis.x,aimAxis.z)<.001?displayYaw+Math.PI:Math.atan2(aimAxis.x,aimAxis.z)
    stance.pitch=-Math.asin(clamp(aimAxis.y,-1,1))
    stance.firing=true
    if(player.weaponAim&&player.heldArcade===id){
      // A shot can arrive between animation frames or during an automatic
      // burst. Update the rig before the effect samples its muzzle.
      pose(player,0)
      const muzzle=outside.gearFX.muzzle(id)
      if(muzzle){
        barrel.subVectors(to,muzzle)
        const ahead=barrel.dot(aimAxis)
        if(ahead>.06){
          // Correct the lateral shoulder offset without oversteering
          // when the target is very close to the tip.
          barrel.addScaledVector(aimAxis,.9).normalize()
          if(Math.hypot(barrel.x,barrel.z)>.001)stance.yaw=Math.atan2(barrel.x,barrel.z)
          stance.pitch=-Math.asin(clamp(barrel.y,-1,1))
          alignWeapon(player)
        }
      }
    }
    shotPose.item=balance.equipment
    const offset=stance.yaw-displayYaw-Math.PI
    shotPose.pan=Math.atan2(Math.sin(offset),Math.cos(offset))
    shotPose.tilt=stance.pitch-pitch
    shotPose.left=.28
  }
  let doorway,editing
  let room,
    inside = false,
    returnPose,
    boxes = outside.boxes
  const clamp = T.MathUtils.clamp
  let scale = 1, nextScale = null
  // Android custom tabs and keyboards can resize or pan only the visual
  // viewport. Keep WebGL sizing independent from these HUD-only changes.
  function visibleControls(){
    const root=document.documentElement,v=window.visualViewport
    if(!root?.style?.setProperty||!root.dataset)return
    const x=Math.round(v?.offsetLeft||0),y=Math.round(v?.offsetTop||0)
    const w=Math.round(v?.width||innerWidth),h=Math.round(v?.height||innerHeight)
    for(const [key,value] of Object.entries({x,y,w,h,r:innerWidth-x-w,b:innerHeight-y-h}))
      root.style.setProperty('--visible-'+key,Math.max(0,value)+'px')
    root.dataset.hud=h<375?'compact':h<=535?'short':'full'
  }
  window.visualViewport?.addEventListener('resize',visibleControls)
  window.visualViewport?.addEventListener('scroll',visibleControls)
  window.addEventListener('pageshow',visibleControls)
  function resize() {
    visibleControls()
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
  let lens=0,inspect=0,shade=0,cartView=0
  const reticle=document.createElement('div')
  reticle.id='reticle'
  reticle.hidden=true
  canvas.after(reticle)
  const freePulse={free:true}
  const lookVector=new T.Vector3()
  const actorView={camera,point:new T.Vector3()}
  let materialHint='',lastHint=-Infinity
  function aimMaterial(){
    const t=performance.now()
    if(t-lastHint>142){
      lastHint=t
      const contact=homes.hits.trace(camera.position,camera.getWorldDirection(lookVector),actionRange())
      materialHint=contact?.slab?contact.slab.k===contact.slab.b.floors?' · Roof':' · Floor':contact?.face?contact.face.glass?' · Glass':contact.p?.kind==='door'?' · Door':' · Wall':''
    }
    return materialHint
  }
  function pointerRay(point){
    // A tap on the visible surface can address it directly. The button,
    // a thumb-zone action and a scoped shot keep the central reticle.
    if(point&&!point.direct&&!lens&&Number.isFinite(point.x+point.y)){
      lookVector.set(2*point.x/innerWidth-1,1-2*point.y/innerHeight,.6)
        .unproject(camera).sub(camera.position).normalize()
      return true
    }
    return false
  }
  const vehicleEye=new T.Vector3(),vehicleRay=new T.Vector3()
  function fireAtVehicle(m,id){
    if(!m.mesh.visible||m.wrecked||dist(player,m)>12)return false
    vehicleEye.set(player.x,player.level+1.29,player.z)
    vehicleRay.set(m.x,(m.mesh.position.y||0)+(m.bike?.61:1),m.z).sub(vehicleEye).normalize()
    return gear.fireRay(id,vehicleEye,vehicleRay,actionRange(),null)
  }
  function shotDirection(point){
    if(pointerRay(point)){
      const hit=homes.hits.trace(camera.position,lookVector,actionRange())
      if(hit?.face||hit?.sealed)return true
    }
    camera.getWorldDirection(lookVector)
  }
  let zoomed = 0,
    opening = false
  const paused = () =>
    roadTest?.open || feedback.open || feedback.writing || floorPicker.open || studioOpen() || stall?.open || reporting() || el('playerCard').open || !picker.hidden || editor.open || guide.open || opening || document.hidden
  const health=playHealth(canvas,version,event,{paused})
  sound.onFailure(()=>health.issue('audio'))
  function canZoom(){
    return !inside&&!roof.active&&!high&&!player.action&&!vehicle.active&&!rail?.active
  }
  function canAim(){
    return !rail?.active&&aimable(balance.equipped)&&!gear.occupied&&!inside&&!player.swimming&&!seat.active&&!vehicle.active&&!balance.picking&&
      !gesture.active&&hp>0&&!hook.moving&&!falling&&!zoomed&&!opening&&(!unbuilt||player.rooftop)&&!roof.view
  }
  function zoom(delta) {
    if(!canZoom())return
    order=null
    const before=zoomed
    zoomed=clamp(zoomed+delta,0,1)
    return ['zoom',zoomed-before]
  }
  function turn(dx) {
    yaw -= dx * (+el('sense').value / 100) * 0.0175
    if (!player.action) player.angle = yaw + Math.PI
  }
  const zoomScale=()=>1+inspect*2.35+(balance.equipped==='vista'?6.5:1.45)*lens
  let interaction=null, aim=null, pointed=false
  const hints=actionHints(el)
  const openAction=action('open','Open door')
  let interiorDoor=null,linkedGeneric=null
  const propUse=op=>['sit','polish','spin','fruit','clean','locate','canopy'].includes(op.id)
  function access(m){
    if(m.kind==='patrol')return action('board','Take police car',-1)
    if(m.tesla&&m.locked)return action('tryDoor','Try door')
    return action('board',m.tesla?'Drive Tesla':boardName[m.kind]||
      (m.bike?'Ride bike':m.bus?'Board bus':'Enter car'),m.pilot?-1:0)
  }
  function boardVehicle(m){
    if(!m||!vehicle.enter(bikeOffset,{stock:stockActive,place:created.current})){
      observer.refused?.('board',m?.locked?'locked':'unavailable')
      return
    }
    if(m.pilot){outside.onOffence?.('theft',m);balance.social(false);updateStats()}
    if(m.pilot?.guest)notify(names[m.pilot.guest]+' · Midnight electric',2600)
    if(!m.tesla||!m.locked)event('drive')
    gear.stop();lens=inspect=0
    board=sightBoard=false
    release()
  }
  function menuForTarget(){
    if(hp&&vehicle.forkTarget)return choice(vehicle.occupied,
      action('hoist',vehicle.occupied.loadItem?'Lower load':'Lift load'),action('exit','Exit forklift'))
    if(!hp||order||player.action||gesture.active||trip||falling||balance.picking||hook.moving||
      dodge.rolling||lowerStep.active||drains.moving||vault.active||vehicle.active||seat.active)return null
    if(mooring){
      const step=action('ladder',player.swimming?'Climb out':'Swim')
      if(board?.boat)return choice(board,action('board',boardName[board.kind]),step)
      if(!board)return choice(mooring,step)
    }
    if(vendors.focus)return vendors.focus.menu
    if(gear.moving||homes.inside?.live.car?.exitPath)return null
    if(board&&!gear.occupied&&!gear.firing&&(ranged(balance.equipped)||dousing(balance.equipped))){
      const id=balance.equipped
      const shot=action('vehicleShot',id==='puff'?'Pulse':dousing(id)?'Spray':id==='bow'?'Shoot bow':automatic(id)?'Fire burst':'Fire')
      return choice(board,access(board),shot)
    }
    if(pointedRifle)return choice(pickup,takeAction(pickup),homeAction?action('roomUse',homeAction.label):null)
    if(!pickup&&!inside&&(!zoomed||balance.equipped==='grapple')&&!opening&&overview<.32&&!player.swimming){
      const free=!pickup&&!creatorTarget&&!tourTarget&&!stallTarget&&!board&&!doorway&&!homeAction&&
        !routeFocus&&!pipe&&!pet&&!pane&&!artFocus
      const gearMenu=gear.menu({target:gearTarget,near,street:selectedProp,board,free,drop:canDrop()&&!lens})
      if(gearMenu?.primary.id==='gear:service'&&board===gearMenu.target)
        return choice(board,gearMenu.primary,access(board))
      if(gearMenu)return gearMenu
    }
    if(homeAction){
      const f=homeAction
      if(pickup&&pickup===hatchGear.item)return choice(pickup,action('roomUse',f.label),takeAction(pickup))
      if(balance.equipped==='vista'&&playful===freePulse&&f.target===homes.inside?.live.hatch)
        return choice(f.target,action('fire','Fire'),action('roomUse',f.label))
      return choice(f.target,action('roomUse',f.label==='Open door'&&balance.equipped==='crowbar'?'Pry door':f.label),f.alternate?action('roomOther',f.alternate):null)
    }
    if(creatorTarget)return creatorTarget.menu
    if(stallTarget)return stall.menu
    if(tourTarget)return tour.menu(tourTarget)
    if(routeFocus){
      const inspect=action('inspect','Inspect')
      if(routeFocus==='hook'){
        const use=action('hook',hook.down?'Rappel':'Grapple up')
        const line=!hook.down&&gear.returnPoint
        return line?choice(line,action('gear:hook','Rappel'),use):choice(hook.highlight,use,inspect)
      }
      const floors=action('floors','Choose floor')
      if(routeFocus==='return')return choice(deck.mesh,action('return','Return to lobby'),floors)
      const lift=routeFocus==='lift'
      const other=lift?sitePlan?floors:action('tag','Tag lift',-1):action('slide','Slide rail')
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
      return choice(pane,action('knock',balance.equipped==='bat'||balance.equipped==='crowbar'?'Crack':'Knock'),action('wave','Wave'))
    }
    if(doorway)return choice(doorway,openAction,!doorway.placeRoof&&classic?action('build','Edit room'):null,doorway.label)
    if(pickup){
      const p=pickup
      if(p.shrub&&!p.claimed)return choice(p,action('search',p.bin?'Search bin':'Search leaves'),
        p.bin&&dist(player,p.container)<=2.39?action('gear:tipBin','Push bin'):null)
      return choice(p,takeAction(p),p.hatch&&high&&high===sitePlan&&dist(player,high)<1.12?action('return','Return to lobby'):null)
    }
    if(board)return choice(board,access(board),null,board.tesla&&board.locked?'Tesla · Locked':'')
    if(near){
      const weapon=ranged(balance.equipped)?'Fire '+balance.equipment.label:balance.equipment?.branch?'Swing branch':
        balance.equipped==='bat'?'Swing bat':balance.equipped==='crowbar'?'Swing crowbar':''
      if(player.rooftop)return choice(near,action('attack',weapon,balance.equipped==='puff'?0:-1))
      const note=near.guest?names[near.guest]:dist(player,near)>=reach&&!ranged(balance.equipped)?'Walk to pedestrian':''
      if(near.responseGuard)return choice(near,action('attack',weapon||'Punch',-1))
      if(near.armsDealer&&weapon)return choice(near,action('attack',weapon,-1))
      return personChoice(near,weapon,reactions.asked,balance.rewardAvailable(near)?1:0,note,balance.equipped==='puff')
    }
    if(selectedProp)return objects.actions(selectedProp)
    const drop=canDrop()&&!lens?action('drop','Drop '+balance.equipment.label):null
    if(playful){
      const hit=playful!==freePulse&&playful!==toys.floor
      const label=balance.equipped==='puff'?'Pulse':'Fire'
      return choice(playful,action('fire',label+(lens?aimMaterial():''),hit?-1:0),drop)
    }
    if(drop&&club(balance.equipped)){
      const name=balance.equipment.branch?'branch':balance.equipped
      return choice(balance.equipment,action('practice','Swing '+name),drop)
    }
    return drop?choice(balance.equipment,drop):null
  }
  // An unmarked stretch of ground has no standing selection. Reuse the
  // surface ray only on press, never as a full-scene raycast every frame.
  const cycleChoice=choice(player,action('cycleGear','Switch gear'))
  function canCycle(){
    return !rail?.active&&!!(balance.small||balance.big)&&!balance.loan&&!gear.occupied&&!balance.picking&&
      hp>0&&!paused()&&!zoomed&&!lens&&overview<.32&&!vehicle.active&&!player.swimming&&!seat.active&&
      !order&&!gesture.active&&!player.action&&!trip&&!hook.moving&&!drains.moving&&!falling&&!vault.active&&!dodge.rolling
  }
  function cycleGear(){
    if(!canCycle()||!balance.cycle())return
    gear.stop();inspect=0;aim=null
    cue.used('cycle')
    sound.play('click')
    notify(balance.equipment?.label||'Unarmed',830)
  }
  function offer(point){
    if(rail?.active)return interaction
    if(point?.flag)return choice(point.flag,action("activity","View activity"))
    if(point?.avatar&&canCycle())return cycleChoice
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
  const doorRay=new T.Raycaster()
  function aimAt(p,press=false){
    const entry=press&&!p.mouse&&!lens&&!inspect&&board&&interaction?.target===board&&
      ['board','tryDoor'].includes(interaction.primary.id)?board:null
    if(press&&(!p.mouse||vendors.focus)&&interaction){
      // A gesture on the action labels addresses the current outline, even
      // when a different person or some paving is behind the right rail.
      const rail=el('actionHint').getBoundingClientRect()
      if(p.x>=rail.left-10&&p.x<=rail.right+10&&p.y>=rail.top-8&&p.y<=rail.bottom+8){
        if(aim)aim.until=performance.now()+620
        p.direct=true
        return
      }
    }
    aim=p&&!lens&&!zoomed&&(!inside||created.current)&&!player.rooftop&&!vehicle.active?
      {x:2*p.x/innerWidth-1,y:1-2*p.y/innerHeight,until:p.mouse?Infinity:performance.now()+620}:null
    if(press){
      // The tap probe may temporarily select another person or drop.
      // A miss must retain the camera's tie-breaker, not the probe's.
      const priorPerson=near,priorPickup=pickup
      // A deliberate tap high above a nearby entrance must not be pulled
      // down to the automatic Open action. Keep explicit door/prop hits.
      if(aim&&ranged(balance.equipped))aim.building=shotDirection(p)
      // When beside the door, prefer a touch on the actual bodywork over
      // the wall that would be hit on a ray through the side window.
      let touchedCar=false
      if(entry&&aim){
        doorRay.setFromCamera(aim,camera)
        doorRay.far=dist(camera.position,entry)+entry.length
        touchedCar=doorRay.intersectObject(entry.mesh,true).some(hit=>
          hit.object.visible&&hit.object.name!=='Focus contour'&&hit.object.material?.opacity!==0)
      }
      targets(0)
      if(entry&&!pointed&&(touchedCar||p.x>=innerWidth*.5&&p.y>=innerHeight*.34)){
        aim=null;targets(0,priorPerson,priorPickup)
        if(board===entry){p.direct=touchedCar;return}
      }
      if(aim&&!(pointed&&(pickup||gearTarget))&&!balance.equipped&&!p.secondary&&!games.active&&!player.action&&!gesture.active){
        p.flag=markers.flag(p.x,p.y,camera)
        if(p.flag){p.direct=true;aim=null;return}
      }
      // Tapping the thumb zone keeps the facing target. A direct touch on
      // another eligible object explicitly selects that object.
      if(!(pointed&&pickup)&&!p.secondary&&canCycle()&&onAvatar(player,camera,p.x,p.y,innerWidth,innerHeight,
        gearTarget?.mesh||board?.mesh||near?.body||pickup?.mesh||artFocus)){
        p.avatar=p.direct=true;aim=null;return
      }
      p.direct=!!(aim&&pointed&&interaction)
      if(aim&&!aim.building&&!pointed&&!p.mouse){aim=null;targets(0,priorPerson,priorPickup)}
    }
  }
  function flick(x,y,axis){
    if(inside||high||roof.active||player.swimming||vehicle.active||rail?.active||gear.occupied||vault.active||lowerStep.active||
      gesture.active||seat.active||balance.picking||trip||drains.moving||player.action||!hp||!dodge.alert)return false
    if(!dodge.begin(x,y,axis==null?displayYaw:-axis))return false
    order=null;lens=0;health.discover('dodge');completed('dodge');sound.play('roll');return true
  }
  function tallView(){
    return created.peak>120&&!inside&&!vehicle.active&&!seat.active&&!rail?.active&&!player.swimming&&!homes.inside
  }
  const input = controls(canvas, {
    immediate:()=>!!lens&&!sightPickup&&!sightBoard&&(playful===freePulse||automatic(balance.equipped)),
    cue,
    driving:()=>vehicle.active||!!rail?.driving,
    driveTask:()=>interaction?.primary?.id==='hoist'?interaction:null,
    flick,
    begin(driver) {
      driver.yaw = driver.target = -yaw
      driver.face = driver.heading = Math.PI - player.angle
      driver.pitch = 0.074 - pitch
      driver.lookCeiling=tallView()?.074+skylineLook:.31
      driver.scoped=!!lens
      driver.inspecting=!!inspect
      driver.precision = (input.precise&&!lens?.69:1)/zoomScale()
      driver.sensitivity = +el('sense').value / 100
    },
    steer(driver) {
      driver.scoped=!!lens
      driver.inspecting=!!inspect
      driver.precision = (input.precise&&!lens?.69:1)/zoomScale()
      driver.sensitivity = +el('sense').value / 100
      displayYaw = yaw = -driver.yaw
      const tall=tallView()
      driver.lookCeiling=tall?.074+skylineLook:.31
      pitch = clamp(0.074 - driver.pitch, lens?-Math.PI/2:inside?-.19:tall?-skylineLook:-.58,lens?Math.PI/2:1.18)
    },
    zoom,
    magnify(delta){
      if(zoomed||inside||vehicle.active||rail?.active||player.swimming||seat.active)return
      if(!balance.equipped){
        const before=inspect
        inspect=clamp(inspect+delta,0,1)
        if(inspect<.03)inspect=0
        return ['zoom',inspect-before]
      }
      if(!canAim())return
      order=null
      const before=lens
      lens=clamp(lens+delta,0,1)
      if(lens<.03)lens=0
      return ['aim',lens-before]
    },
    trace:track,
    paused:()=>!hp||paused(),
    look(dx, dy) {
      if(rail?.driving)return
      if(vehicle.active)return vehicle.look(dx,dy)
      const gain=Math.min(1,.17+Math.hypot(dx,dy)*.065)/zoomScale()*(input.precise&&!lens?.69:1)
      yaw -= dx * (+el('sense').value / 100) * 0.0175*gain
      pitch = clamp(pitch - dy * 0.006*gain, lens?-Math.PI/2:inside?-.19:tallView()?-skylineLook:-.58,lens?Math.PI/2:1.18)
    },
    exit: leaveVehicle,
    aim:aimAt, offer,
    movingAim:()=>encounter?.active,
    runningTap: focus => focus===player||gear.firing||focus===balance.equipment&&automatic(balance.equipped)||(board&&focus===board) || focus===freePulse || (focus===playful&&!!focus) || (focus===near&&!!near&&(encounter?.active||ranged(balance.equipped))),
    act(op,point) {
      if(!hp)return
      const id=op.id
      observer.attempt(point?.choice||interaction,id)
      if(!paused()&&id==='hoist')return vehicle.hoist()
      if(!paused()&&id==='exit')return leaveVehicle()
      if(paused()||dodge.rolling||lowerStep.active||gesture.active||drains.moving||vault.active||vehicle.active||player.action||balance.picking||!hp||order||trip||falling||hook.moving){
        observer.refused?.(id,'blocked')
        return
      }
      if(id.startsWith('rail:')){
        if(rail?.act(id,point?.choice?.target||interaction?.target,displayYaw)){
          release();sound.play('click')
        }
        return
      }
      if(rail?.active)return
      if(id==="activity")return games.inspect(point?.flag||point?.choice?.target)
      if(id==='ladder'){
        if(vehicle.marina.climb(mooring))release()
        return
      }
      if(id==='purchase'){
        vendors.purchase(point?.choice?.target||interaction?.target)
        return
      }
      if(id==='cycleGear')return cycleGear()
      if(id==='board'||id==='tryDoor'){
        const m=sightBoard||board
        if(m&&(!point?.choice||point.choice.target===m))boardVehicle(m)
        else observer.refused?.(id,'changed')
        return
      }
      if(id==='vehicleShot'){
        if(!board||point?.choice&&point.choice.target!==board)return
        const kind=balance.equipped
        if(dousing(kind))return gear.act('gear:spray',board)
        if(automatic(kind))return gear.act('gear:start',board)
        if(!ranged(kind)||!toys.canPlay(kind))return
        if(kind==='puff'){
          if(!toys.impact(kind,board))return
        }else if(!fireAtVehicle(board,kind))return
        player.pulse=.32
        completed('shoot');health.discover('shoot')
        return
      }
      if(id==='take'&&sightPickup)return takeLoose(sightPickup)
      if(id.startsWith('gear:')){
        const target=point?.choice?.target||interaction?.target
        if(gear.act(id,target&&(target===sightPickup||target===sightBoard)?balance.equipment:target,point)){
          if(id==='gear:hook'){
            completed('grapple')
            if(gear.rappelling){
              // Turn over the ledge with the climber before dropping. An
              // outward view would trap the boom in the wall behind them.
              release()
              yaw=player.angle-Math.PI+.45
              pitch=.41
            }
          }
          if(id==='gear:start'||id==='gear:shoot'){completed('shoot');health.discover('shoot')}
          if(id==='gear:drop')completed('drop')
          if(gear.occupied)lens=inspect=0
        }
        return
      }
      if(id==='roomUse'||id==='roomOther'){
        const f=homeAction,other=id==='roomOther'
        if(!f)return
        if(other&&f.picker)return selectFloor(f.picker)
        const run=other?f.other:f.run
        if(!run)return
        if(other?f.strikeOther:f.strike){
          return perform('smash',f.point,()=>{
            const edit=run()
            if(edit?.label)outside.surfaceFeedback(edit)
            else if(edit)sound.play(f.target.kind==='window'?'glass':'metal',f.point)
          },{stationary:true})
        }
        if(!other&&f.label==='Open door'&&balance.equipped==='crowbar'){
          // Use the ordinary door toggle, including clearance, reservation
          // and lock checks. No new way into protected authored rooms.
          return perform('smash',f.point,()=>{
            if(run()===false)notify('Step clear of the door',1100)
            else sound.play('metal',f.point,.73,.75)
          },{stationary:true})
        }
        if(run()===false)notify(f.picker?'Move inside the lift':'Step clear of the door',1100)
        else {
          if(f.picker)release()
          sound.play('click')
        }
        return
      }
      if(creatorTarget&&(id==='make'||id==='change')){
        const target=creatorTarget,asset=created.current,other=id==='change'
        if(target.native&&asset){
          const done=()=>{
            if(!other){
              asset.signal(target.o.next)
              balance.social(false);updateStats()
            }
            completed('object');health.discover('object')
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
          completed('object');health.discover('object')
        },{stationary:true})
      }
      if(stallTarget){
        if(id==='browse')stall.show()
        return
      }
      gestureVerb=id
      if(tourTarget){
        tour.act(tourTarget,id)
        if(!tour.stock&&!tour.car.locked)aim=null
        return
      }
      if(routeFocus){
        if(routeFocus==='hook'){
          if(id==='inspect')return perform('inspect',hook.highlight.position,()=>{}, {stationary:true})
          const heading=hook.launch()
          if(heading!==undefined){
            completed('grapple')
            release();lens=0;displayYaw=yaw=heading;player.angle=heading+Math.PI;pitch=.21
          }
          return
        }
        if(id==='floors'&&sitePlan){
          const down=routeFocus==='return',site=sitePlan
          return selectFloor({current:down?'roof':0,groundName:'Lobby',choose:stop=>{
            if(site!==sitePlan||paused())return
            if(stop==='roof'&&!down)ascend('lift')
            else if(stop===0&&down)descend()
          }})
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
          drains.start(pipe,!!high);if(drains.moving)completed('climb');release();lens=0;return
        }
        if(roof.act(true)){completed('climb');high=null;hook.reset();release();lens=0}
        return
      }
      if(pet){
        if(id==='shoot'&&ranged(balance.equipped)){
          const id=balance.equipped
          if(toys.impact(id,{x:dog.position.x,z:dog.position.z,level:dog.position.y-.62})){
            player.angle=Math.atan2(dog.position.x-player.x,dog.position.z-player.z)
            player.pulse=.32
            completed('shoot')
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
      if(id==='practice'&&club(balance.equipped)){
        const front={x:player.x-Math.sin(displayYaw),z:player.z-Math.cos(displayYaw),y:1}
        return perform('smash',front,()=>sound.play('swish',player,.52),{stationary:true})
      }
      if(id==='drop'){
        if(canDrop()&&balance.drop(gear.dropPoint())){
          completed('drop')
          release()
          notify('Item dropped',850)
        }
        return
      }
      if(pickup){
        if(id==='return'&&pickup.hatch&&high&&high===sitePlan&&dist(player,high)<1.12)return descend()
        if(pickup===hatchGear.item){
          if(id==='take'&&hatchGear.take(pickup)){pickup=false;release()}
          else notify('Make room to swap equipment',1100)
          return
        }
        if(pickup.shrub&&!pickup.claimed){
          if(props.leaves.focus(leafView,pickup,pickup)!==pickup)return
          release()
          order={search:pickup,left:2.2,probe:{w:.64,d:.64}}
          return
        }
        return takeLoose(pickup)
      }
      if(playful===freePulse){
        if(!ranged(balance.equipped))return
        const kind=balance.equipped
        if(!toys.canPlay(kind))return notify('Recharging…',350)
        // A visible costume can have a building behind it. Let the same
        // nearest-surface test resolve tapped and centred Vista shots.
        const range=actionRange()
        let hit=kind==='vista'&&pointerRay(point)&&vistaFX.pick(camera,range,true,lookVector)
        if(!hit){
          const wall=shotDirection(point)
          if(kind==='bow'||kind==='paintball'||!wall&&(lens||kind==='vista'))
            hit=vistaFX.pick(camera,range,kind!=='puff',lookVector)
        }
        if(hit&&kind==='puff'?toys.impact(kind,hit.p):gear.fireRay(kind,camera.position,lookVector,range,hit)){
          completed('shoot')
          health.discover('shoot')
          if(kind!=='puff'&&toys.result==='tyre')notify('Tyre hit',750)
          player.pulse=.32
          player.angle=displayYaw+Math.PI
        }
        return
      }
      if(playful){
        if(seat.active||player.swimming)return
        if(!toys.canPlay('puff'))return notify('Recharging…',450)
        if(playful!==toys.floor&&carOffset(playful)===null)return
        if(playful===toys.floor)shotDirection(point)
        if(playful===toys.floor?toys.spark('puff',camera.position,lookVector,actionRange()):toys.impact('puff',playful,displayYaw)){
          completed('shoot')
          player.pulse=.32
          if(playful!==toys.floor){balance.social(false);updateStats();reactions.claim(null)}
        }
        return
      }
      if(near)interact(id==='hug'||id==='plead',point)
    },
  })
  hints.connect(input)
  const currentRide=()=>vehicle.occupied||(rail?.driving&&rail)
  input.actionButton(exitButton,currentRide,ride=>{
    if(ride&&ride===currentRide()&&!exitButton.hidden)leaveVehicle()
  })
  guardNavigation(el('globe'),input)
  guardNavigation(el('buildMode'),input,()=>interiorDoor||buildSubject(false))
  guardNavigation(el('buildProgress'),input,()=>buildSubject(true))
  // Embedded WebKit can invoke selection or the system callout on
  // gameplay. Leave map navigation, editable fields and dialogs alone.
  for(const name of ['selectstart','dragstart','gesturestart','gesturechange','contextmenu']){
    document.addEventListener(name,e=>{
      if(!e.target.closest?.('#view,header,#stats,.gestureRail,#touchGuides'))return
      if(name==='contextmenu'&&(e.pointerType==='mouse'||!controlsUsed.touch))return
      e.preventDefault()
    },{passive:false})
  }
  function canDrop(){
    return balance.equipped && !balance.loan && !inside && !zoomed && !opening && overview<.32 &&
      !player.action && !balance.picking && !order && !seat.active && !player.swimming && hp>0
  }
  function release() {
    gear.stop()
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
    counters.sync(hp,balance)
    if(play.wallet)el('balance').textContent=balance.summary
  }
  function hud() {
    el('armorMeter').hidden=!armor
    el('armor').textContent=armor
    updateStats()
    el('street').textContent = inside ? editing.label : 'Skeppsbron'
    el('city').textContent = inside ? 'Private preview' : 'Malmö Central'
    el('exit').hidden = !inside
  }
  const vendors=stores({outside,player,balance,props,homes,gear,notify,
    retaliate:p=>receiveHit(p,true),
    vitals:()=>({hp,armor}),consume(heal,protection){
      if(!hp)return
      hp=Math.min(100,hp+heal)
      armor=Math.min(100,armor+protection)
      if(protection)sound.play('armor')
      hud()
    }})
  stopInput = release
  // Private playtest links enter the normal game on foot. They never
  // compete with a draft, map destination, shared moment or sign-in.
  let driveStop=null
  function roomProp(){
    if(testRoom==='chain'||testRoom==='balcony'){
      balance.restore({small:null,big:'grapple',cash:0,karma:0},props.make)
      if(testRoom==='chain'){
        // Private rehearsal only. Use three ordinary launcher contacts
        // against the resident façade. No scripted landings or movement.
        homes.update(.02,true)
        const a=homes.active.get('malmo:552874')
        const ray=new T.Vector3(-Math.sin(driveStop.yaw),0,-Math.cos(driveStop.yaw))
        if(a)for(const k of [1,2,3]){
          a.load(k)
          outside.scene.updateMatrixWorld()
          const eye=new T.Vector3(player.x,a.plan.floor(k)+1.55,player.z)
          const hit=homes.hits.trace(eye,ray,4.2)
          if(hit)homes.hits.effect(hit,'puff')
        }
      }
      return
    }
    const id=testRoom==='glass'?'pop':['pulse','masonry','corner','slab','roof'].includes(testRoom)?'puff':null
    if(!id)return
    const piece=props?.items.find(i=>i.id===id&&i.find&&i.state==='ground')
    if(piece){piece.state='taken';balance.equipBranch(piece)}
  }
  function stageRooms(){
    if(!testRoom||!(stockActive?north:malmo)||created.current)return
    if(testRoom==='roofledge'){
      const b=homes.roofs(-109,225).find(b=>b.id==='malmo:552874'),unit=b?.plant?.[0]
      if(!unit)return
      const yaw=unit.angle
      driveStop={x:unit.x+2.8*Math.sin(yaw),z:unit.z+2.8*Math.cos(yaw),
        pitch:.23,yaw,angle:yaw+Math.PI,roomY:b.top}
      placeOpening(driveStop)
      malmo.update(player,camera,0,true)
      homes.update(.02,true)
      return true
    }
    if(testRoom==='chain'||testRoom==='balcony'){
      const [x,z,yaw]=testRoom==='chain'?[-81.28121685,224.2687818,Math.atan2(.993453,.11424)]:
        [189.10253,-22.26551,1.533202]
      driveStop={x,z,pitch:-.36,yaw,angle:yaw+Math.PI}
      placeOpening(driveStop)
      malmo.update(player,camera,0,true)
      roomProp()
      return true
    }
    if(['hatch','slab','roof'].includes(testRoom)){
      // Real exchange, upper storey. The doors, geometry, controls and
      // game clock are the ordinary ones. Only the initial view changes.
      const hatch=testRoom==='hatch',yaw=hatch?Math.PI+.145:0
      driveStop={x:hatch?47.395:47,z:hatch?49.085:45.25,roomY:4.29,
        pitch:hatch?-.21:testRoom==='roof'?-.545:.53,yaw,angle:yaw+Math.PI}
      roomProp()
      placeOpening(driveStop)
      malmo.update(player,camera,0,true)
      return true
    }
    const [u,v,nx,nz]={
      ledge:[-1062.9458,1347.0943,.9999607,-.0088638],
      block:[-84.321696,228.204017,.993453,.11424],station:[0,1.15,0,1],
      glass:[13,.05,0,1],masonry:[-171.34555,312.08368,-.13263,.99117],pulse:[-83.836,223.975,.993453,.11424],
      corner:[51.72,38.13,.77,-.638],stockholm:[8069.5,7848.5,-.99071,-.13598],tower:[-865.574338,1270.661551,.644431,.764663]
    }[testRoom==='lift'?'tower':testRoom]
    const yaw=Math.atan2(nx,nz)
    const testing=['glass','pulse','masonry','corner'].includes(testRoom)
    const gaps=testRoom==='glass'?[4.45,4.6,4.3]:testing?[7.2,6.45,5.2,3.8,2.25]:[2.26,1.89,1.52,1.22]
    for(const gap of gaps){
      const x=u+nx*gap,z=v+nz*gap
      if(!safeStep(x,z))continue
      driveStop={x,z,pitch:testRoom==='glass'?-.071:testRoom==='masonry'?-.022:testRoom==='corner'?-.061:testing?.038:.115,yaw,angle:yaw+Math.PI}
      roomProp()
      placeOpening(driveStop)
      if(!stockActive)malmo.update(player,camera,0,true)
      if(testRoom==='lift'){
        homes.update(.02,true)
        const tower=[...homes.active.values()].find(a=>a.plan.cab&&a.plan.topFloor===53)
        if(tower){
          const {cab,call}=tower.plan,heading=Math.atan2(cab.x-call.x,cab.z-call.z)
          driveStop={...cab,roomY:tower.b.base,yaw:heading,angle:heading+Math.PI,pitch:.1}
          placeOpening(driveStop)
          homes.update(.02,true)
        }
      }
      return true
    }
  }
  function seatForCheck(pose=driveOrigin){
    const m=malmo?.regionalCars?.find(q=>q.id===driveCarId)
    const {x,z,angle,yaw:h,pitch:p}=pose
    if(!m||!malmo.field||malmo.nav.car(m,x,z,Math.cos(angle),Math.sin(angle),null,true))return false
    const saved={x:m.x,z:m.z,angle:m.angle}
    Object.assign(m,{x,z,angle})
    if(!vehicle.seat(m)){Object.assign(m,saved);return false}
    displayYaw=yaw=h;pitch=p
    sharingLoop.dismiss()
    map.invalidate()
    return true
  }
  function stageDrive(){
    if(checkDrive){
      if(approachCheck){
        // QA launches on ordinary unbuilt pavement on either end. No
        // package link, forced mount, camera rail or position change after.
        const [x,z,angle]=params.get('from')==='north'?
          [-64.07916,-1310.16883,-.1398817]:[69.5555,-1291.39059,3.001711]
        malmo?.field?.update(...malmoES(x,z),true)
        const caption=params.get('drive')==='existing'?'Published snapshot':'Private test map'
        notify(seatForCheck({x,z,angle,yaw:angle-Math.PI/2,pitch:.11})?
          caption+' · Drive ahead':'Test car unavailable · Reload to try again',5000)
        return
      }
      if(seatForCheck()){
        const key=params.get('drive')
        map.regional.guide=tripGuide(key,player,()=>created.connected&&created.current.place.id===crossings.find(p=>p.trip===key)?.id)
        roadTest=driveCheck(release,map.regional.guide)
      }
      else notify('Test car unavailable · Reload to try again',5000)
      return
    }
    const atStation=privatePlay&&!location.hash&&!requested&&/^\?try=(hall|train)$/.exec(location.search)?.[1]
    if(atStation&&rail&&!stockActive){
      driveStop=rail.start(atStation)
      if(driveStop&&safeStep(driveStop.x,driveStop.z)){
        placeOpening(driveStop)
        malmo.update(player,camera,0,true)
      }
      return
    }
    if(rehearsal==='chase'||rehearsal==='takeover'){
      // An on-foot start along the pavement for the private pursuit test.
      const yaw=rehearsal==='takeover'?0:-Math.PI/2
      driveStop={x:-6,z:11.8,pitch:.12,yaw,angle:yaw+Math.PI}
      placeOpening(driveStop)
      return
    }
    const route=streetTrial?'sport':document.body.dataset.creatorPreview!==undefined&&!location.hash&&
      /^\?drive=(sport|ev|petrol|impact|rear|turn|contact|bus|wall|ledge|compact|estate|police|van|truck|motorcycle|scooter|forklift|speedboat|jetski)(?:&feel=(?:short|sport|long))?$/.exec(location.search)?.[1]
    if(!route||stockActive||!malmo||created.current)return
    if(!['sport','ev','petrol','impact','rear','turn','contact','bus','wall'].includes(route)){
      // Private start on the approach to a real step between two façades.
      // From the parked compact the player supplies all steering and speed.
      if(route==='ledge'){
        const car=outside.fleet.find(m=>m.kind==='compact'&&!m.stock&&!m.place&&!m.lane)
        if(!car)return
        Object.assign(car.home,{x:130.959261,z:-8.8446,angle:1.501912722})
        vehicle.reset()
      }
      driveStop=startPoint(vehicle,outside,route==='ledge'?'compact':route,safeStep)
      if(driveStop)placeOpening(driveStop)
      return
    }
    const id=route==='bus'?'bus-14':route==='petrol'?'MMA-car-7':route==='ev'?'car-11':'car-13'
    const car=outside.fleet.find(m=>m.id===id)
    if(!car)return
    if(route==='turn'){
      // Leave a clear run behind the car for a full-speed reverse turn.
      const {x,z,angle}=car.home
      const u=x+32
      if(malmo.nav.car(car,u,z,1,0)||!safeStep(u,z-1.82))return
      Object.assign(car.home,{x:u,z,angle})
      vehicle.reset()
    }
    if(route==='wall'){
      // Reposition a parked car for this private start only. Enter and
      // drive under normal player control, including the regular Reset.
      const angle=Math.atan2(.11424,-.993453),c=Math.cos(angle),s=Math.sin(angle)
      const x=-83.836-c*9.45,z=223.975+s*9.45
      if(malmo.nav.car(car,x,z,c,s)||!safeStep(x-s*1.82,z-c*1.82))return
      Object.assign(car.home,{x,z,angle})
      vehicle.reset()
    }
    const {x,z,angle:a}=car.home
    const yaw=a+Math.PI
    const side=car.bus?2.35:1.82,c=Math.cos(a),s=Math.sin(a)
    for(const offset of car.bus?[2.81,7.84,-3.08,-7.09]:[0]){
      const u=x+c*offset-s*side,w=z-s*offset-c*side
      if(safeStep(u,w)){
        const facing=car.bus&&!car.doorSide?yaw-Math.atan2(offset,side):yaw
        driveStop={x:u,z:w,pitch:.17,yaw:facing,angle:facing+Math.PI}
        break
      }
    }
    if(!driveStop)return
    if(route==='contact'){
      // Private repeatable start only. The player still enters and drives.
      // No scripted collision, change of speed or alternate response path.
      const regular=outside.people.find(p=>p.outfit===6&&!p.armed&&!p.guest)
      if(regular){
        regular.leaveDaily?.()
        const home=[x+18.3,z+.31,-Math.PI*.48]
        Object.assign(regular,{home,x:home[0],z:home[1],angle:home[2],walker:false,
          track:null,daily:null,dailyPose:null,pace:0,turn:0})
        pose(regular)
      }
    }
    if(route==='impact'||route==='rear'){
      // One existing parked hatch across the test run. Nothing scripted
      // after that: ordinary steering, brakes, geometry and impulses.
      const hatch=outside.fleet.find(m=>m.id==='car-12')
      const target=route==='rear'?{x:x+18,z:z-.32,angle:a}:{x:60.5,z:z-1.25,angle:Math.PI+.055}
      if(hatch&&!malmo.nav.car(hatch,target.x,target.z,Math.cos(target.angle),Math.sin(target.angle))&&
          !outside.boxes.some(b=>!b.broken&&!b.fragment&&Math.abs(b.x-target.x)<b.w*.5+2.42&&Math.abs(b.z-target.z)<b.d*.5+1.25)){
        Object.assign(hatch.home,target)
        vehicle.reset()
      }
    }
    placeOpening(driveStop)
  }
  const games=challenges({
    activity,outside,player,vehicle,pavements,reactions,notify,
    sound:key=>sound.play(key,player),warn:()=>dodge.warn(),releaseActor:p=>drawPeople.release(p),
    alive:()=>hp>0,
    outdoor:()=>!inside&&!homes.inside&&!trip&&!high&&!player.swimming&&!roof.active&&!rail?.active,
    eligible:(r,asset)=>asset?created.current===asset:!created.remote&&stockActive===(r.city==='stockholm'),
    voluntary:()=>!!input.gesture.left||keys.has('KeyW')||keys.has('KeyS')||keys.has('KeyA')||keys.has('KeyD'),
    free:(own,retry)=>!paused()&&!inside&&!homes.inside&&!trip&&!high&&!player.swimming&&!roof.active&&
      !!(hp||retry)&&(!player.action||!hp)&&!seat.active&&!gesture.active&&!balance.picking&&!dodge.rolling&&
      !gear.occupied&&!gear.firing&&!falling&&!vault.active&&!drains.moving&&!input.pinching&&(!vehicle.active||own&&vehicle.occupied===own)&&
      !encounter?.active&&(retry||!outside.people.some(p=>p.angry)),
    sight(p){
      const eye={x:p.x,y:1.31+(p.level||0),z:p.z},y=.95+(player.level||0)
      if(!unobstructed(eye,player,outside.boxes,null,y))return false
      if(created.current){
        const n=Math.ceil(Math.hypot(p.x-player.x,p.z-player.z)/.33)
        for(let i=1;i<n;i++)if(created.current.clear(p.x+(player.x-p.x)*i/n,p.z+(player.z-p.z)*i/n)===false)return false
      }
      return stockActive?north.sight(eye,player,y):malmo?.nav.sight(eye,player,y)!==false
    },
    clear(x,z,own,other){
      const onStreet=created.clear(x,z)
      if(!(onStreet??(stockActive?north.safe(x,z,0):malmo?.nav.safe(x,z,0,.4))))return false
      if(onStreet==null&&!stockActive&&groundMesh.solid(x,z,0,.36))return false
      return !pavements.some(p=>!p.broken&&(!p.vehicle||p.vehicle!==own&&p.vehicle!==other)&&
        Math.abs(p.floor||0)<1.9&&Math.abs(p.x-x)<p.w*.5+.35&&Math.abs(p.z-z)<p.d*.5+.35)
    },
    stage(row,retry){
      if(retry&&!hp)reset(true)
      release();gaze.reset();seat.reset()
      pickup=board=near=false;zoomed=overview=lens=0
      const goal=row.points[1]
      displayYaw=yaw=Math.atan2(row.x-goal.x,row.z-goal.z)
      pitch=.11
      Object.assign(player,{x:row.x,z:row.z,angle:yaw+Math.PI,level:0,pace:0})
      map.invalidate()
      sharingLoop.dismiss()
    }
  })
  const markers=discovery({scene:outside.scene,player,games,vendors,
    visible:()=>!inside&&!homes.inside&&!rail?.active&&!high&&!player.swimming&&!roof.active&&!trip&&hp>0,
    eligible(row,shop){
      if(row.place)return row.place===created.current?.place?.id
      return !created.remote&&stockActive===(row.city==='stockholm')&&
        (!shop||!created.roomKey(row.door.slot)&&!layouts.has(row.door.slot))
    }
  })
  const dispatch=cityResponse({outside,player,camera,vehicle,notify,hud:el('wanted'),
    markings:()=>streetMarks(created.current?.site),
    barriers:[outside.boxes,pavements,exteriorBarriers],
    ready:()=>hp>0&&!opening&&!escapeTest&&!inspection,
    ground:(x,z)=>stockActive?stockholmFloor(x,z,0):malmo?.nav.ground(x,z)??0,
    clear(x,z,r,h){
      const built=created.clear(x,z)
      if(built!=null)return built
      if(stockActive){
        const y=stockholmFloor(x,z,0)
        return north.city.nav.clear(x-S,z-S,y,r)&&!north.city.tram?.blocks(x-S,z-S,r)&&
          (h<=1.8||!north.city.nav.solid(x-S,z-S,y+h,y+1.74,r))
      }
      if(onBlock(x,z)&&groundMesh.solid(x,z,0,r,false,h))return false
      return malmo?malmo.nav.safe(x,z,0,r)&&(h<=1.8||!malmo.nav.solid(x,z,h,1.74,r)):onBlock(x,z)
    },
    sight(eye,to,y){
      if(created.current){
        const n=Math.ceil(dist(eye,to)/.52)
        for(let i=1;i<n;i++)if(created.current.clear(eye.x+(to.x-eye.x)*i/n,eye.z+(to.z-eye.z)*i/n)===false)return false
      }
      return stockActive?north.sight(eye,to,y):malmo?.nav.sight(eye,to,y)!==false
    },
    hurt:(attacker,bullet)=>receiveHit(attacker,bullet,true,true),
    knockdown(car,cap){
      if(!hp||high||roof.active||vault.active||lowerStep.active||falling||hook.moving||
         drains.moving||seat.active||gesture.active||gear.occupied||dodge.rolling)return false
      gear.stop();balance.cancel();dodge.reset();order=null;lens=inspect=0
      compass.warn(car)
      track('down')
      hp=Math.min(hp,cap);hud()
      return true
    }
  })
  outside.onOffence=dispatch.report
  outside.onTrafficOffence=(kind,m,hit)=>dispatch.report(kind,hit?.vehicle||hit)
  outside.onTag=(p,id=balance.equipped)=>{
    observer.hit(p,id)
    vendors.guard.tag(p,id);games.tag(p)
    const shot=ranged(id)&&id!=='paintball'
    dispatch.report(p.responseGuard||p.armed?.police?'officer':shot?'shot':'punch',p)
  }
  function stageResponse(){
    const running=rehearsal==='chase'||rehearsal==='takeover'
    balance.restore({small:running?'pop':null,big:running?null:'puff',cash:0,karma:0},props.make)
    if(rehearsal!=='driver'){
      armor=100
      dispatch.stage(rehearsal==='convoy'?5:rehearsal==='takeover'?2:3)
      if(rehearsal==='takeover'){
        // Private start beside a real responding car. Normal targeting,
        // boarding, collisions and pursuit own everything after placement.
        dispatch.update(1/90)
        const patrol=dispatch.units.find(u=>u.kind==='patrol')
        if(patrol)Object.assign(patrol,{x:player.x,z:player.z-1.85,angle:0,speed:0,path:null})
      }
    }
    counters.reset(hp,balance)
    hud()
  }
  function reset(replaying=false) {
    feedback.hide()
    collapse.reset()
    pickingCity=false
    dispatch.reset()
    cancelLiftTap()
    if(floorPicker.open)floorPicker.close()
    if(replaying!==true)games.reset()
    rail?.reset()
    gear.reset();gearTarget=null
    homes.reset();hatchGear.reset();homeAction=walkLine=null
    leaveRoof();objects.reset();artActions.reset();streetFX.reset();glass.reset()
    created.resetStreets()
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
    room?.tag?.reset();dodge.reset();compass.clear();armor=0
    if(dog){dog.rotation.z=dogDown=0;releaseLead(dogWalker,false)}
    hp = 100
    vendors.reset()
    stall?.reset();stallTarget=false
    balance.reset()
    rewards.reset()
    props?.reset()
    activity.reset()
    counters.reset(hp,balance)
    if(stockActive&&!arriveStockholm(stockHome))leaveStockholm()
    if(tour){
      tour.reset()
      if(!stockActive&&!tour.stock)placeOpening(openingPose({city:'malmo'}))
    }
    if(encounter&&!stockActive)startEscape()
    if(roadTest&&!stockActive){roadTest.relocate();seatForCheck()}
    if(driveStop&&(!stockActive||testRoom==='stockholm')){placeOpening(driveStop);if(streetTrial)stageResponse();else roomProp()}
    sharingLoop.dismiss()
    hud()
    notify('')
  }
  reset()
  bindStudio(release,playMap({vendors,games,activity,created,visitGame}),privatePlan,gameMarker,{
    mounted:id=>!contextLost&&created.mounted(id),
    ready:async id=>!contextLost&&await created.ready(id)&&!contextLost,
    promote(id,res,members){
      if(contextLost)throw Error('The renderer is recovering.')
      created.promote(id,res,members)
      el('buildMode').hidden=false
      const mapButton=el('globe'),help=el('guideMap').querySelector('span')
      mapButton.setAttribute('aria-label','Open map')
      mapButton.setAttribute('aria-controls','creatorMap')
      mapButton.title='Open map'
      el('knockoutShare').lastChild.textContent='Send this map to a friend'
      help.firstChild.textContent='Open map'
      help.querySelector('small').textContent='Find a place or expand the map'
      el('guideMoment').textContent='Current place'
      el('knockoutCity').lastChild.textContent='Respawn in a different city'
    }
  })
  if(!classic)el('globe').setAttribute('aria-controls','creatorMap')
  el('reset').onclick = ()=>{track('reset');reset();if(created.primary)arriveBuild(created.primary);observer.spawn(cityKey())}
  el('loadPhase').textContent='Connecting shared streets…'
  await (account??bindCommunity(player))
  const invitation=await activity.load()
  counters.reset(hp,balance)
  // Only an actual file input can arm a first-draw check. Neither demo
  // content nor reopening a room is a new selection.
  let pendingArchive=null
  const probeArchive=(file,kind)=>archiveAttempt(builderChecks,file,kind,kind==='room'?'interior':'block',
    finish=>{pendingArchive={inside:kind==='room',finish}})
  await contributions({resolve:map.open.resolve,probeArchive,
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
      protectProps(barriers,mesh)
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
      if(!hp){collapse.reset();feedback.hide();pickingCity=false;hp=100;counters.reset(hp,balance)}
      hud()
    }
  })
  function placeOpening(pose){
    displayYaw=yaw=pose.yaw;pitch=pose.pitch
    Object.assign(player,{x:pose.x,z:pose.z,level:pose.roomY??0,angle:pose.angle,pace:0})
  }
  function startEscape(){
    encounter=escapeEncounter(player,testPatrol,outside.boxes,groundMesh,malmo?.nav,vehicle,dodge,notify,outside.people)
    placeOpening(encounter.origin)
    reactions.rehearse(encounter)
  }
  const testRoom=document.body.dataset.creatorPreview!==undefined&&!location.hash&&
    /^\?rooms=(block|station|stockholm|tower|glass|pulse|masonry|corner|hatch|slab|roof|chain|balcony|ledge|roofledge|lift)$/.exec(location.search)?.[1]
  const registry=classic?null:pack('registry').then(r=>homes.register(r.cities)).catch(()=>{})
  const destination=await created.source()
  const loadingPlace=destination?.place&&previewName(destination.place)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)created.invalidate()})
  window.addEventListener('online',created.invalidate)
  window.addEventListener('pageshow',e=>{if(e.persisted)created.invalidate()})
  el('creatorMap')?.addEventListener('close',created.invalidate)
  if(loadingPlace)el('loadPhase').textContent='Opening '+loadingPlace+'…'
  const courseId=!requested&&privatePlay&&params.get('course')
  const startCity=invitation?.city||(courseId&&games.routes.find(q=>q.id===courseId)?.city)
  if(checkDrive||startCity==='malmo'||rehearsal||localBuild(destination))initialStock=null
  if(startCity==='stockholm'||testRoom==='stockholm')initialStock=stockholmStop('STO-SERGELS-TORG')
  if(destination?.site?.city==='stockholm')initialStock=stockholmStop('STO-SERGELS-TORG')
  const planPose=!checkDrive&&!requested&&!testRoom&&!startCity&&entryPlan.play?openingPose(entryPlan):null
  if(initialStock&&!location.hash?.startsWith('#return/')){
    if(!loadingPlace)el('loadPhase').textContent='Opening '+initialStock.label+'…'
    if(await startStockholm(planPose?{...initialStock,...planPose}:initialStock,true))event('spawn',initialStock.id)
    else notify('Stockholm could not load · You’re in Malmö',4500)
  }
  if(!stockActive&&(destination?.site?.kind!=='area'||localBuild(destination))){
    if(!loadingPlace)el('loadPhase').textContent='Opening Malmö…'
    await loadSouth()
  }
  // Explicit map, building, saved draft and sign-in destinations own their
  // landings. A normal entry has exactly one starting pose per city.
  if(planPose&&(initialStock?stockActive:player.x===-6&&player.z===10)){
    if(!stockActive)placeOpening(planPose)
    startMeeting(entryPlan.city,entryPlan.moment)
  }
  if(entryPlan.missing)notify('That moment is no longer available. You’re in '+(stockActive?'Stockholm.':'Malmö.'),6500)
  if(testRoom)await registry
  if(escapeTest)startEscape()
  else if(!stageRooms())stageDrive()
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
  let clearCrossing,wild
  const visitSurface=areaCrossings(),crossing=el('streetCrossing')
  function showRegion(regional,pending,x,z,dt){
    if(wild!==regional){
      wild=regional
      const place=el('place')
      if(place)place.dataset.wild=regional?'yes':'no'
    }
    const here=created.current?.place
    const surface=stockActive||inside||rail?.active||!hp?null:
      pending?'pending':regional?'unbuilt':here?.draft?'preview':'public'
    const change=visitSurface(x,z,dt,surface)
    if(!change)return
    clearTimeout(clearCrossing)
    crossing.hidden=true
    if(change==='reset')return
    crossing.textContent=change==='unbuilt'?'Entering an unbuilt area':
      change==='preview'?'Entering preview area · Not yet published':
      'Welcome to '+(here?.name||crossingName(x,z,malmo?.street(x,z)))
    crossing.dataset.enter=change==='unbuilt'?'yes':'no'
    crossing.hidden=false
    for(const a of crossing.getAnimations())a.currentTime=0
    clearCrossing=setTimeout(()=>{crossing.hidden=true},3050)
  }
  const onRegionalGround=()=>!!(!classic&&!inside&&!stockActive&&!created.current&&malmo&&!rail?.active&&unbuiltStreet(player.x,player.z))
  const onUnbuiltStreet=()=>!draftId&&onRegionalGround()
  // Private travel may point home. It must never unlock the public Build flow.
  const locateBuilt=()=>hp&&!homes.inside&&onRegionalGround()?created.nearestBuilt():null
  const openPlayerMap = (build,progress=false) => {
    if (!hp || paused() || input.pinching) return
    if(draftId)return openStudio()
    if(build&&!progress&&interiorDoor){
      if(!canBuildInterior(interiorDoor))return
      if(inside&&linkedGeneric===interiorDoor&&!trip){
        release()
        return openStudio({door:interiorDoor})
      }
      if(interiorDoor===doorway)return openRoom(false)
      return
    }
    if(inside&&!(progress&&interiorDoor&&!trip))return
    if(rail?.active)return notify('Leave the train to open Map',1350)
    release()
    if(!classic)visit.add('atlas_opened')
    if(build&&!progress&&onUnbuiltStreet()&&!created.pendingStreet){
      const street=malmoES(player.x,player.z)
      navigationCheck('street.tap')
      const clear=(x,z)=>malmo.nav.safe(x,z,0,.29,null,true)&&malmo.nav.ground(x,z)==null
      openStudio({mode:'build',street:{pos:street,clear},ll:malmoLL(...street),scale:.83})
    }
    else if(build&&!classic)openStudio({mode:'resume'})
    else if(created.remote){
      const {site,place}=created.current
      openStudio(place.study?{ll:site.mark,existing:{selection:site.selection,name:place.name}}:{})
    }
    else if(!classic&&!stockActive&&(onUnbuiltStreet()||created.connected||map.regional.guide)){
      const nearest=locateBuilt()
      const vicinity=nearest&&{id:nearest.meta?.id,point:nearest.meta?.mark||malmoLL(...malmoES(nearest.x,nearest.z))}
      openStudio(map.regional.guide?.overview(innerWidth,innerHeight)||{ll:malmoLL(...malmoES(player.x,player.z)),scale:2.1,vicinity})
    }
    else if(!classic)openStudio({city:stockActive?'stockholm':'malmo'})
    else {track('map');map.open(player.x, player.z, true)}
    event('map')
    health.discover('map')
  }
  el('globe').onclick=()=>openPlayerMap(false)
  el('buildMode').onclick=()=>openPlayerMap(true)
  el('buildProgress').onclick=()=>openPlayerMap(true,true)
  el('buildMode').hidden=classic||!!draftId
  if(draftId){
    const mapButton=el('globe'),help=el('guideMap').querySelector('span')
    mapButton.setAttribute('aria-label','Preview map')
    mapButton.setAttribute('aria-controls','previewMap')
    mapButton.title='Preview map'
    el('knockoutShare').lastChild.textContent='Send the game to a friend'
    help.firstChild.textContent='Preview map'
    help.querySelector('small').textContent='Spawn in your area or return to the game'
    el('knockoutCity').lastChild.textContent='Choose where to respawn'
  }
  if(!draftId&&location.hash?.startsWith('#return/'))map.open(player.x,player.z,true)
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
    if(!classic)return el('globe').click()
    release()
    opening = true
  }
  window.onkeydown = (e) => {
    if (!hp || paused() || input.pinching) return
    if(!e.repeat)observer.key(e,1)
    if (mapShortcut(e)) {
      e.preventDefault()
      el('globe').click()
      return
    }
    if (!e.repeat) {
      if(e.code==='KeyQ'&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.target?.isContentEditable&&
        !/^(?:INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName))return cycleGear()
      if(e.code==='Space'&&encounter?.active){
        const x=keys.has('KeyD')-keys.has('KeyA'),y=keys.has('KeyW')-keys.has('KeyS')
        if(flick(x,y||(!x?1:0)))e.preventDefault()
        return
      }
      if (e.code === 'KeyH' || e.code === 'KeyP') interact(e.code === 'KeyH')
      if(e.code==='KeyZ'&&canAim()&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.target?.isContentEditable&&
        !/^(?:INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName)){
        order=null;lens=lens?0:1;return
      }
      if (e.code === 'Equal' || e.code === 'Minus') zoom(e.code === 'Equal' ? -0.25 : 0.25)
    }
    if(/^Key[WASD]$|^Arrow/.test(e.code))aim=null
    keys.add(e.code)
  }
  window.onkeyup = (e) => {if(!paused()&&hp)observer.key(e,0);keys.delete(e.code)}
  const soloText=el('moveDirections').textContent
  for(const dual of [false,true])el(dual?'dualView':'soloView').onclick=()=>{
    el('soloView').setAttribute('aria-pressed',String(!dual))
    el('dualView').setAttribute('aria-pressed',String(dual))
    el('moveExample').classList.toggle('dual',dual)
    el('moveDirections').textContent=dual?'Look around with your right thumb. As the view turns, steer with your left to keep running straight.':soloText
  }
  function showControls(touch) {
    el('keyboardMode').setAttribute('aria-pressed',String(!touch))
    el('touchMode').setAttribute('aria-pressed',String(touch))
    el('guide').dataset.controls=touch?'touch':'keyboard'
  }
  el('restoreGuides').onclick=()=>{
    track('restore')
    cue.restore()
    hints.restore()
    guide.close()
  }
  el('touchMode').onclick=()=>showControls(true)
  el('keyboardMode').onclick=()=>showControls(false)
  el('guideMap').onclick=()=>{
    guide.close()
    el('globe').click()
  }
  el('help').onclick = () => {
    if(!hp)return
    release()
    sharingLoop.describe()
    showControls(controlsUsed.touch)
    el('guideMap').hidden=inside&&!draftId
    if(draftId)el('guideMoment').textContent='Share the game · Your draft stays private'
    guide.showModal()
    track.review?.()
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
  function interact(hug,point) {
    if (input.pinching || paused() || gear.occupied || (player.rooftop&&hug)) return
    if (inside || seat.active || balance.picking || vehicle.active || rail?.active || player.swimming || !hp) return visit.action(hug, 'unavailable')
    if (player.action||vault.active) return visit.action(hug, 'busy')
    if(order||near&&contactAngle(near)===null)return
    if(near&&dist(player,near)>=reach&&(hug||!ranged(balance.equipped))){
      if(hug&&near.angry&&reactions.asked)return
      release()
      order={person:near,hug,left:Math.max(2.55,dist(player,near)/3.45+.4),probe:{w:.64,d:.64}}
      return
    }
    if(hug&&near?.angry){
      if(reactions.plead(near)){completed('plead');release()}
      else if(reactions.asked)notify('Already pleaded this pursuit',850)
      return
    }
    if(!hug&&near&&ranged(balance.equipped)&&!toys.canPlay(balance.equipped))return notify('Recharging…',450)
    if(!hug&&near&&balance.equipped==='puff'){
      if(toys.impact('puff',near)){completed('shoot');player.pulse=.32;visit.action(false)}
      return
    }
    if(!hug&&near&&!near.guest&&ranged(balance.equipped)){
      if(automatic(balance.equipped))gear.act(gear.firing?'gear:stop':'gear:start',near,point)
      else if(gear.strikeActor(near,balance.equipped,point)){
        completed('shoot');health.discover('shoot');visit.action(false)
      }
      return
    }
    if (!reactions.start(near, hug, balance.equipped==='vista'?'vista':ranged(balance.equipped)?'pop':balance.equipped))
      return visit.action(hug, outside.people.some((p) => p.angry) ? 'chase' : 'no_target')
    if(!hug&&ranged(balance.equipped)){
      outside.gearFX.pointAt(balance.equipped,{x:near.x,y:(near.level||0)+1.2,z:near.z})
      player.pulse=.32
    }
    visit.action(hug)
    if(hug||!ranged(balance.equipped))release()
  }
  const kit=interiorKit(editor,preview,probeArchive)
  function gameMarker(){
    const pos=inside?returnPose:player
    if(!pos)return
    const site=created.remote?created.current.site:created.primary?.asset&&!created.primary.asset.regional&&created.primary.site.kind==='area'?created.primary.site:null
    const ll=site?(x,z)=>siteProject(site.geo,siteLocal(site.game,[x,z])):
      stockActive?stockholmLL:(x,z)=>malmoLL(...malmoES(x,z))
    return bearingAt(ll,pos,!inside&&vehicle.driving?vehicle.occupied:null)
  }
  function privatePlan(){
    const plan=created.previewPlan()
    if(!plan)return
    const here=inside&&!plan.room?returnPose:player
    return {...plan,place:created.primary.place,heading:gameMarker()?.heading||0,
      here:here&&(!plan.room||inside)?
        [here.x,here.z]:null,
      free(x,z){
        if(plan.room)return !inside||!boxes.some(b=>Math.abs(x-b.x)<b.w/2+.34&&Math.abs(z-b.z)<b.d/2+.34)
        const site=created.primary.site
        if(site.kind==='infill'&&!(stockActive?north?.safe(x,z,0):malmo?.nav.safe(x,z,0)))return false
        if(outside.people.some(m=>Math.hypot(m.x-x,m.z-z)<.85))return false
        for(const v of outside.fleet){
          if(v.retired||!Number.isFinite(v.x+v.z))continue
          const a=v.angle||0,c=Math.cos(a),s=Math.sin(a),dx=x-v.x,dz=z-v.z
          if(Math.abs(dx*c-dz*s)<(v.bus?6.6:2.9)&&Math.abs(dx*s+dz*c)<(v.bus?1.9:1.55))return false
        }
        return true
      },
      spawn(x,z,m){
        // Use the normal respawn cleanup for a vehicle, knockout, room or
        // rooftop. Cancellation never touches the player or the draft.
        reset()
        if(plan.room)arriveBuild(created.primary)
        else {displayYaw=yaw=m.startYaw;pitch=.118}
        Object.assign(player,{x,z,level:0,angle:yaw+Math.PI,pace:0})
        created.tick(0,inside);map.invalidate();hud()
        observer.spawn(cityKey())
        return true
      }}
  }
  function arriveBuild(res){
    const site=res.site
    if(site.city==='stockholm'&&!stockActive)throw Error('Stockholm did not load. Reload to try this street.')
    if(site.entry){
      const d=site.entry,yawIn=Math.atan2(d.nx,d.nz)
      const off=d.lip+.64
      Object.assign(player,{x:d.x+d.nx*off,z:d.z+d.nz*off,level:0,angle:yawIn+Math.PI,pace:0})
      yaw=displayYaw=yawIn;pitch=.12
      if(!stockActive)malmo.update(player,camera,0,true)
      editing=created.entrances.find(o=>o.slot===d.slot)||malmo?.access.catalog.get(d.slot)||doors.find(o=>o.slot===d.slot)
      if(!editing||editing.district?.covered)throw Error('This door is unavailable. You’re outside the building.')
      preview(JSON.stringify({version:1,slot:d.slot,items:[]}),res)
    }else{
      const asset=res.asset
      displayYaw=yaw=asset.startYaw;pitch=.118
      Object.assign(player,{x:asset.startX,z:asset.startZ,level:0,angle:yaw+Math.PI,pace:0})
      if(asset.regional)malmo.field.update(...malmoES(player.x,player.z),true)
      map.invalidate()
    }
    created.tick(0,inside)
  }
  async function openRoom(enter){
    if(input.pinching||!doorway||inside||!hp||vehicle.active||editor.open)return
    release()
    editing=doorway
    const slot=editing.slot
    if(enter&&!created.roomKey(slot)&&!layouts.has(slot)){
      const portal=rail?.hall(editing)
      if(portal){portal.open();sound.play('click');return}
      const opening=homes.resolve(editing)
      if(opening?.other){
        const {x,z}=opening.other
        const side=(x-editing.x)*editing.nz-(z-editing.z)*editing.nx
        const direction=Math.abs(side)<1?'around the building':side>0?'to your right':'to your left'
        return notify('Blocked doorway · Try the entrance '+direction+' ('+Math.ceil(Math.hypot(x-player.x,z-player.z))+' m)',3200)
      }
      if(opening)return opening.a.panels.toggle(opening.p,player)
    }
    if(!enter&&!classic&&canBuildInterior(editing))return openStudio({door:editing})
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
    if(editing.placeRoof)return preview(JSON.stringify({version:1,slot,items:[]}),null,true)
    kit.open(editing,layouts.get(editing.slot))
    if(enter&&editor.open)el(el('roomResume').hidden?'try':'roomResume').click()
  }
  function preview(raw,sharedRoom=null,generic=false) {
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
    sitePlan=editing.generated?null:editing.placeRoof?editing.placeRoof():editing.district?malmo.access.landing(editing,malmo):lookout(editing,outside.block,groundMesh)
    room.lift(0,0)
    room.route(!!sitePlan,null)
    room.assemble(result.items)
    const chamber=created.furnish(sharedRoom,room)
    el('exit').textContent=editing.placeRoof||sharedRoom&&!sharedRoom.place.draft?'Exit to street':'Exit preview'
    // Never reserve a generic visit as an authored room. A streamed
    // building can supply the in-place route on a subsequent visit.
    linkedGeneric=generic&&!classic&&canBuildInterior(editing)?editing:null
    if(!sharedRoom&&!editing.placeRoof&&(!generic||classic))layouts.set(editing.slot,raw)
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
    completed('enter')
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
    completed('roof')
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
    if(malmo.nav.safe(x,z,player.level||0,.29,null,true))return true
    // Remote community builds retain their own closed walking envelope.
    // Overlapping legacy parcels cannot punch an exit through the city rim.
    if(malmoEdge(x,z)<.29&&malmoEdge(player.x,player.z)>=0)return false
    const unit=installedStreet(x,z)
    return !!(unit&&!unit.connected)||!!(installed&&inQuay(x,z))
  }
  function safeStep(x,z){
    const landing=homes.step(x,z,player.level)
    if(landing!==null)return landing!==false
    if(stockActive)return created.clear(x,z)??north.safe(x,z,player.level)
    return !(x>71.16&&x<98.84&&z>-43&&z<59&&(z<12.35||z>31.65))&&districtStep(x,z)
  }
  function carClear(x,z,y,head){
    if(stockActive)return !north.city.nav.solid(x-S,z-S,head,y+.11,.23)
    if(created.remote)return created.clear(x,z)!==false
    return !malmo?.nav.solid(x,z,head,y+.11,.23)&&!groundMesh.solid(x,z,y,.23,false,head-y)
  }
  function carStep(dx,dz,boxes){
    const target=vehicleStep(player,dx,dz,{high,boxes,homes,clear:carClear,street:lineFloor})
    return vault.climb(target,end=>{high=end.high||null;player.rooftop=!!high})
  }
  function runAtLedge(dx,dz,boxes,force,fenceOnly=false){
    const target=runningLedge(player,dx,dz,{homes,high,force,fenceOnly,asset:created.current,boxes,fences:outside.creatorFences,street:lineFloor,
      nav:!stockActive&&!created.remote?malmo?.nav:null,
      surface:!stockActive&&onBlock(player.x,player.z)?groundMesh:null,
      blocked:(x,z)=>!safeStep(x,z)})
    if(!target)return false
    if(target.arc)return vault.begin(dx,dz,boxes,null,target.arc)
    return vault.climb(target,landing=>{
      if(high?.perch&&!landing.back&&(!landing.high||landing.high!==high.perch.from.high)){
        walkLine=null;hook.reset();roof.abandon();deck.show(null)
        if(landing.fall){
          falling={height:player.level,dx:0,dz:0,t:0}
          player.pace=0;lens=0;release()
          return
        }
      }
      high=landing.high
      player.rooftop=!!high
    })
  }
  let jam=0
  // The shaft stops at the last occupied floor. A roof ride continues
  // through the same gate, stair treads and hatch as a manual ascent.
  // Never teleport across a damaged slab or lock out directional input.
  function finishRide(cab,dt){
    const path=cab.exitPath
    while(path.length&&Math.hypot(path[0].x-player.x,path[0].z-player.z)<.012)path.shift()
    if(!path.length){
      cab.exitPath=null
      notify('Roof',950)
      return false
    }
    const dx=path[0].x-player.x,dz=path[0].z-player.z,m=Math.min(1,dt*2.9/Math.hypot(dx,dz))
    const y=homes.step(player.x+dx*m,player.z+dz*m,player.level)
    if(y===null||y===false){
      cab.exitPath=null
      notify('Roof route blocked',1400)
      return false
    }
    advance(player,dx*m,dz*m,[],dt,()=>true)
    player.level=y
    const turn=Math.atan2(-dx,-dz)-yaw
    yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*6))
    pitch+=(.11-pitch)*(1-Math.exp(-dt*5))
    return true
  }
  let walkingStep=false
  function move(dt) {
    walkingStep=false
    if(!hp&&!falling)return
    dodge.tick(dt)
    if(player.action==='knockdown'){vehicle.idle(dt);return}
    if(gear.moving){vehicle.idle(dt);gear.pull(dt);return}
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
      if(hit&&!player.action&&kind!=='slam')completed(gestureVerb||kind)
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
      if(t===1)arrive(trip.site)
      return
    }
    if(high?.car&&!high.valid()){
      high=null;player.rooftop=false
      player.level=stockActive?stockholmFloor(player.x,player.z,0):0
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
        player.fallSpeed=Math.min(13,11.6*f.t)
        hp=landingHealth(f.height,hp)
        const shallow=hp>0
        if(shallow)lowerStep.land()
        high=falling=null;player.rooftop=false;roof.abandon()
        player.action=shallow?'':'down';player.t=0
        player.pace=0;deck.show(null);hud()
        if(!shallow)endLife('fall')
      }
      return
    }
    if(high){
      if(balance.picking||!hp||player.action)return
      const [x,z]=input.motion(dt)
      const speed=keys.has('ShiftLeft')||keys.has('ShiftRight')?1:.52
      const side=x+speed*(keys.has('KeyD')-keys.has('KeyA')),forward=z+speed*(keys.has('KeyW')-keys.has('KeyS'))
      const pace=5/Math.max(1,Math.hypot(side,forward))
      const dx=(side*Math.cos(yaw)-forward*Math.sin(yaw))*pace,dz=(-side*Math.sin(yaw)-forward*Math.cos(yaw))*pace
      const stepX=dx*dt,stepZ=dz*dt,beforeX=player.x,beforeZ=player.z
      if(high.perch){
        player.pace=0
        if(!lens&&runAtLedge(stepX,stepZ,pavements,Math.hypot(side,forward)))vault.move(dt)
        return
      }
      const floor=(x,z,level,reach)=>high.district?high.tread(x,z,level,reach):high.platform&&high.supports(x,z)?high.level:groundMesh.tread(x,z,level,reach)
      const base=floor(player.x,player.z,player.level,.48)
      if(base!==null)player.level=base
      if(high.car){
        if(!lens&&Math.hypot(side,forward)>.19&&carStep(stepX,stepZ,pavements)){vault.move(dt);return}
      }else if(!lens&&Math.hypot(side,forward)>.79&&runAtLedge(stepX,stepZ,pavements)){vault.move(dt);return}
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
        if(balance.equipped==='grapple'&&pitch>.18&&floor(x,z,player.level,.43)==null)return false
        if(high.district){
          const h=high.tread(x,z,player.level,.29)
          if(h===null||high.car&&occupied(pavements,x,z,0,high.car)){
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
      walkingStep=true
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
    if(rail?.crossing)return rail.cross(dt)
    if(rail?.driving)return rail.run(dt,input.motion(dt,true)[1]+keys.has('KeyW')-keys.has('KeyS'))
    if (vehicle.active) {
      const car=vehicle.occupied
      const roadCar=car&&!car.bike&&!car.boat&&!car.bus&&!car.forklift&&!unbuilt?car:null
      if(car)car.tune=roadCar?driveTune:null
      const [x,y] = input.motion(dt,true,roadCar)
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
    const cab=homes.inside?.live.car
    if(cab?.exitPath&&cab.phase==='idle'){
      if(Math.hypot(right,forward)>.13||lens||gear.occupied||order||player.action)cab.exitPath=null
      else if(finishRide(cab,dt))return
    }
    const canalWalk=!inside&&!stockActive&&malmo?.nav.ground(player.x,player.z)!=null
    const stairsWalk=canalWalk||!inside&&Math.abs(player.x)<4.4&&player.z>.58&&player.z<5.68
    const indoors=homes.inside?.plan
    const stairFlight=indoors?.locate(player.x,player.z,player.level).zone==='stairs'
    const pace=player.swimming?2.45:stairFlight?2.16:inside||homes.inside?5:stairsWalk?2.16:5+overview*4
    const speed = pace * dt / Math.max(1, Math.hypot(right, forward))
    let dx = speed * (right * Math.cos(yaw) - forward * Math.sin(yaw))
    let dz = speed * (-right * Math.sin(yaw) - forward * Math.cos(yaw))
    if(rail?.active)return rail.walk(dx,dz,dt)
    if(gear.riding){
      if(hp)gear.drive(dt,dx,dz)
      return
    }
    if(encounter?.active){encounter.dx=dx;encounter.dz=dz}
    if(!inside&&player.swimming&&vehicle.marina.swim(dx,dz,dt))return
    const [l, r, t, b] = inside ? [-3.61, 3.61, -2.61, 2.61] : stockActive?stockholmBounds:limits
    const { x, z } = player
    const collisions = inside || player.swimming
      ? boxes
      : [
          ...(stockActive?north.apron.filter(b=>Math.abs(player.level-(b.floor||0))<.75&&
              Math.abs(b.x-x)<12&&Math.abs(b.z-z)<12):
            pavements.filter(b=>(!player.level||b.vehicle||b.channel||b.h>player.level+.075||!b.h||b.kind||b.rack||b.rail)&&
              !(homes.nearby&&homes.converted(b)))),
          ...outside.people
            .filter((p) => p.g.visible && !p.walker && p.action !== 'fall' && (!stockActive||Math.abs(p.level-player.level)<.65))
            .map((p) => ({ x: p.x, z: p.z, w: 0.49, d: 0.49 })),
        ]
    if(stockActive&&!inside&&!player.swimming){
      collisions.push(...outside.cargo)
      for(const u of outside.responseVehicles)if(Math.abs(u.level-player.level)<.85)collisions.push(...u.sections)
    }
    const walking=!inside&&!player.swimming&&!seat.active&&!lens&&overview<.1
    if(!inside&&!player.swimming&&!seat.active){
      const adjusted=squeeze(player,dx,dz,dt,homes,collisions)
      if(adjusted){dx=adjusted.dx;dz=adjusted.dz}
    }
    const streetClear=inside||player.swimming?null:(u,v,roomOnly=false)=>{
      const landing=footStep(homes,player,u,v)
      if(roomOnly&&landing===null)return false
      const ground=landing!==null?landing!==false:stockActive?safeStep(u,v):districtStep(u,v)
      const okay=ground&&!occupied(collisions,u,v,player.crouch,null,null,player)
      if(okay&&landing!==null)player.level=landing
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
    const force=Math.hypot(right,forward)
    if(walking&&!stairsWalk&&!stairFlight&&force>.4&&!gear.occupied){
      if(homes.nearby&&vault.climb(sillStep(player,dx,dz,homes,collisions,lineFloor))||
        (!player.crouch||homes.inside)&&carStep(dx,dz,collisions)){
        vault.move(dt);return
      }
    }
    if(walking&&!player.crouch&&(!stairsWalk||homes.inside)&&force>.4&&!gear.occupied&&runAtLedge(dx,dz,collisions)){vault.move(dt);return}
    if(!homes.inside&&!player.crouch&&!stockActive&&!inside&&!seat.active&&!player.swimming&&!stairsWalk&&lowerStep.start(dx,dz,false,collisions,safeStep)){lowerStep.move(dt);return}
    if(!homes.inside&&!player.crouch&&!stockActive&&walking&&!stairsWalk&&force>.36){
      const dive=force>.79&&bridgeDive(player,dx,dz,collisions)
      const clearVault=(x,z)=>safeStep(x,z)&&!groundMesh.solid(x,z,player.level+1.4,.21,true)
      if(vault.begin(dx,dz,collisions,clearVault,dive)){vault.move(dt);return}
      const landing=(x,z,h)=>safeStep(x,z)&&!collisions.some(b=>!b.broken&&
        (!b.h||b.vehicle||b.channel||b.h>h+.12)&&intersects({x,z,w:.52,d:.52},b))
      if(vault.climb(groundMesh.ledge(player,dx,dz,landing))){vault.move(dt);return}
      if(force>.4&&!gear.occupied&&runAtLedge(dx,dz,collisions,force,true)){vault.move(dt);return}
    }
    if(!gear.occupied&&!homes.inside&&seat.update(dt,dx,dz,inside?boxes:stockActive?collisions:malmo?.nearby(x,z,pavements)||pavements,
      inside?[]:stockActive?outside.people.filter(p=>Math.abs(player.level-(p.level||0))<.75):outside.people,
      !player.action&&!player.swimming&&overview<.1&&(inside||!outside.people.some(p=>p.angry))))return
    // A diagonal can fit between an angled car and a chipped jamb even
    // when neither isolated axis does. Try the swept room path first.
    const across=player.crouch&&dx&&dz&&homes.nearby&&streetClear?.(x+dx,z+dz,true)
    if(!inside&&(across||homes.inside||stockActive||created.added)){
      advance(player,dx,dz,collisions,dt,across?()=>true:streetClear)
      walkingStep=true
      cue.walkedStep(x,z,player,dx,dz)
      if(visit.enabled)visit.step(x,z,player.x,player.z)
      player.reverse=false
      return
    }
    const step = inside ? advance : moveOutside
    // Legacy editor bounds are smaller than the travel survey. Applying
    // them at rest after leaving a car could teleport a visitor kilometres.
    // The full footprint and shore checks still run in streetClear.
    const travelling=!inside&&!stockActive&&!player.swimming&&malmo?.field&&outerMargin(x,z)!=null
    let u=travelling?dx:clamp(x + dx, l, r) - x,v=travelling?dz:clamp(z + dz, t, b) - z
    if(!inside&&!player.swimming&&!canalWalk){
      const blocked=(x,z)=>{
        if(homes.nearby){
          const h=footStep(homes,player,x,z)
          if(h!==null)return h===false
        }
        return groundMesh.solid(x,z,player.level,.235,true)||
          groundMesh.height(x,z,player.level+1.79)>player.level+.245
      }
      if(u&&blocked(x+u,z))u=0
      if(v&&blocked(x+u,z+v))v=0
    }
    step(player,u,v,collisions,dt,streetClear)
    walkingStep=true
    cue.walkedStep(x,z,player,u,v)
    if (!inside && visit.enabled) visit.step(x, z, player.x, player.z)
    player.reverse = false
  }
  const limitNotice=el('playLimit')
  function showLimit(x,z){
    const gap=vehicle.occupied?.place?vehicleMargin(vehicle.occupied):Infinity
    const d=vehicle.occupied?.place&&(gap<1||vehicle.occupied.speed<0)?gap:
      created.added?created.current.distance(x,z,displayYaw):stockActive?edgeDistance(x-S,z-S):malmoEdge(x,z)
    const rim=!stockActive&&!created.added&&malmo?outerMargin(x,z):null
    // At driving speed give enough time to take a real side street.
    const ahead=vehicle.active?Math.max(24,Math.min(155,Math.abs(vehicle.speed)*3.3)):11
    const mapEnd=rim!=null&&rim<=ahead&&rim>=0
    limitNotice.hidden=!!(inside||!hp||player.swimming||seat.active||!mapEnd&&d>(vehicle.active?24:11)||d<-.01||!vehicle.active&&!created.added&&created.nearMouth(x,z))
    if(limitNotice.hidden)return
    const city=created.remote?(draftId?previewName(created.current.place):created.current.pkg.name):stockActive?'Stockholm':'Malmö'
    const distance=Math.max(0,Math.floor(vehicle.occupied?(vehicle.occupied.place?gap:vehicleMargin(vehicle.occupied)):d-.28))
    const msg=mapEnd?(rim>6?'Map edge in '+Math.floor(rim)+' m · Take a side street':'End of mapped streets · Turn back'):
      rim!=null&&onUnbuiltStreet()?'Waterfront · '+distance+' m':
      city+' · '+(distance>0?'Play area ends in '+distance+' m':'Edge of the play area')
    if(limitNotice.lastElementChild.textContent!==msg)limitNotice.lastElementChild.textContent=msg
  }
  const point=new T.Vector4(),sight=new T.Vector3()
  function offset(p,y,halfHeight,ignoreVehicle){
    point.set(p.x,y,p.z,1).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix)
    if(point.w<=0||Math.abs(point.z)>point.w||Math.abs(point.x)>=point.w||Math.abs(point.y)>=point.w)return null
    if(player.rooftop)return clearTag(player,p,outside.boxes)?focusAngle({x:point.x/point.w,y:point.y/point.w,w:point.w},camera,halfHeight,aim):null
    if(!inside&&(stockActive?!north.sight(camera.position,p,y):malmo&&!malmo.nav.sight(camera.position,p,y,p.box?.districtProp)))return null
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
    if(p.armsDealer){
      if(!p.offerShot||!homes.visible(p))return null
      const angle=centre(p,p.level+1.4,.42)
      if(aim)return angle<.13?angle:null
      // The browsing camera is offset to show prices. Select the clerk
      // from the avatar's facing direction, not that shoulder offset.
      const turn=Math.atan2(player.x-p.x,player.z-p.z)-displayYaw
      return Math.cos(turn)>.988&&angle<.32?angle:null
    }
    if(encounter?.active&&!ranged(balance.equipped)&&dist(player,p)>=reach)return null
    const a=offset(p,p.level+1.26,.53)
    if(a!==null&&homes.inside&&!homes.visible(p))return null
    if(a===null)return null
    if(lens&&a>.037)return null
    if(!p.angry&&!lens){
      // A distant bystander at the edge of the view is not an implicit
      // request to walk across the square. Direct pointing keeps full reach.
      const distance=dist(p,player)
      // Keep the two Malmö encounters local while walking. Pointing at
      // someone or completing a requested approach keeps full reach.
      if(tour&&!tour.stock&&p.guest&&!aim&&!ranged(balance.equipped)){
        if(!order&&distance>4)return null
        return distance<reach||a<.26?a:null
      }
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
  function canCollect(item){
    if(homes.inside)return homes.visible(item)
    if(!clearTag(player,item,outside.boxes))return false
    const y=(item.level||0)+.16
    return player.rooftop||(stockActive?north.sight(player,item,y):!malmo||malmo.nav.sight(player,item,y))
  }
  const dropX=item=>homes.inside||player.rooftop?
    homes.visible(item)?centre(item,item.level+(item.find?.52:.12),.24):null:
    offset(item,item.level+(item.find?.52:.12),.14)
  const leafView=p=>offset(p,p.item.bin?.73:(p.y??1.05),.45)
  const carOffset=m=>offset(m,1,.65,m)
  const bikeOffset=m=>{
    if(m.kind==='patrol')return offset(m,m.level+.94,.7,m)
    if(m.boat)return centre(m,m.basin.y+.62,.81)
    if(m.bus&&m.doorSide){
      // A 17.56 m bus is wider than a phone viewport at either end.
      // Let the actual boarding door compete under the crosshair.
      const portal=vehicle.kerb(m)
      if(!portal)return null
      return offset(portal,1.21,.97,m)??offset(m,1.3,1.17,m)
    }
    return offset(m,m.bike&&m.dock ? .94 : .81,.36,m)
  }
  // Test only nearby eligible meshes. Cone ranking alone can miss a wallet
  // under the reticle when an upright person fills the same screen column.
  const itemRay=new T.Raycaster(),screenCentre=new T.Vector2(),itemHits=[]
  function rayHit(mesh){
    if(!mesh?.visible)return Infinity
    mesh.updateWorldMatrix(true,false)
    itemHits.length=0
    itemRay.intersectObject(mesh,false,itemHits)
    return itemHits[0]?.distance??Infinity
  }
  const lastView=new T.Quaternion(),angles=new WeakMap()
  const bracket=targetCorners(el('targetCorners'))
  let threatOutline
  function targets(dt,previous=near,lastPickup=pickup) {
    pointed=false
    if(aim&&(performance.now()>aim.until||lens||zoomed||(inside&&!created.current)||vehicle.active||input.looking||input.pinching))aim=null
    const { x, z } = player
    const chasing = outside.people.some((p) => p.angry)
    const street = !inside && overview < 0.32 && hp
    const available=street && !rail?.active && !dodge.rolling && !lowerStep.active && !gesture.active && !drains.moving && !vault.active && !falling && !hook.moving && !seat.active && !balance.picking && !vehicle.active && !player.swimming && !player.action
    const aloft=player.rooftop
    const hall=homes.inside
    const ground=!aloft&&!roof.active&&!hall
    tourTarget=null;stallTarget=false;creatorTarget=null;gearTarget=null
    const choicePlace=created.current&&ground&&!vehicle.active&&!gesture.active&&!balance.equipped&&!trip&&!high&&!seat.active&&!zoomed&&!lens&&!chasing&&created.current.focus(player,camera,displayYaw,aim)
    const tracking=ranged(balance.equipped)&&!lens&&(input.orbiting||input.looking)
    const passing=player.pace>.71&&!aim&&!inspect&&!lens
    const turning=!aim&&1-Math.abs(lastView.dot(camera.quaternion))>1e-8
    lastView.copy(camera.quaternion)
    // Equal scoring for people and equipment. Lead a deliberate camera
    // turn slightly, then keep a tiny dead band when the view is still.
    function intent(target,angle){
      if(!Number.isFinite(angle))return Infinity
      const prior=angles.get(target)
      if(!aim)angles.set(target,angle)
      const lead=turning&&prior!=null?clamp((angle-prior)*1.5,-.016,.016):0
      return angle+.0015*dist(player,target)+lead-
        (!turning&&!aim&&(target===previous||target===lastPickup)?.004:0)
    }
    let direct=null,hitDistance=Infinity,looseScore=Infinity
    const eligibleItem=available&&!order&&!zoomed&&!gear.occupied&&!gear.firing&&(ground||hall||aloft)
    if(eligibleItem)itemRay.setFromCamera(aim||screenCentre,camera)
    const candidate=eligibleItem&&props?.closest(item=>{
      const a=dropX(item)
      if(!Number.isFinite(a))return null
      const hit=rayHit(item.mesh)
      if(hit<hitDistance){direct=item;hitDistance=hit}
      const score=intent(item,a)
      looseScore=Math.min(looseScore,score)
      return score
    })
    const loose=!lens&&candidate
    const portable=eligibleItem&&!lens&&(ground||hall)&&gear.select(centre,aim)
    const directGear=portable?.b?.cargo&&rayHit(portable.b.mesh)<hitDistance
    const escaping=encounter?.active&&chasing&&ground&&available&&!zoomed&&!lens&&!order
    const fine=ground&&available&&(!chasing||escaping&&!!aim)&&!zoomed&&!lens&&!order
    const focusedDoor=d=>centre(d,d.sill+d.height*.5,d.height*.48)
    near = available && (!lens||club(balance.equipped)) && balance.equipped!=='vista' && (ground||hall||aloft&&ranged(balance.equipped)) ? chooseContact(outside.people,player,previous,chasing,contactAngle,play.chaseFocus,
      balance.equipped==='puff'&&!zoomed?actionRange():fine||!zoomed&&ranged(balance.equipped)?arcadeReach:reach,tracking) : null
    const cityDoors=!stockActive&&malmo&&ground?malmo.access.nearby(player,doors):doors
    const addedDoors=created.current?.street?.doors
    const nativeDoors=created.entrances.length||homes.synthetic.length?cityDoors.concat(created.entrances,homes.synthetic):cityDoors
    const localDoors=addedDoors?.length?nativeDoors.concat(addedDoors):nativeDoors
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
      const plant=!passing&&props?.leaves?.focus(leafView,lastPickup)
      const windowPick=!ranged(balance.equipped)&&glass.focus(camera,balance.equipped,aim)
      // A distant Roadster cannot win while aiming at a guest or post.
      // Skip its boarding probe entirely until the input can select it.
      const carRange=tour?dist(player,tour.car):Infinity
      const demo=carRange<5.85&&(aim?tour.pointsAtCar(camera,aim):carRange<2.57||tour.driveNext)
      const vehiclePick=vehicle.choose(true,
        m=>m.tesla&&!demo?null:bikeOffset(m),true)
      const candidates=[]
      function offer(key,angle){
        if(Number.isFinite(angle))candidates.push({key,angle})
      }
      if(portable)offer('gear',portable.angle)
      if(choicePlace)offer('creator',centre(choicePlace,choicePlace.y,.54))
      const local=tour&&!balance.equipped&&!inspect?tour.select(offset,camera,aim):null
      if(local)offer('opening',local.score)
      if(!stockActive&&!inspect&&stall)offer('stall',stall.select(centre,aim,displayYaw))
      if(loose)offer('loose',looseScore)
      if(plant)offer('plant',plant.score)
      if(windowPick)offer('pane',centre(windowPick.mid,windowPick.mid.y,.52))
      if(!dogDown&&dog?.visible&&dist(player,dog.position)<(ranged(balance.equipped)?arcadeReach:2.33))
        offer('pet',offset(dog.position,dog.position.y+.46,.32))
      if(!passing&&prop?.p)offer('prop',centre(prop.p,prop.p.y,.14))
      if(hitDoor&&(hitDoor===doorway||previewDoor))offer('door',-1)
      else if(doorway)offer('door',focusedDoor(doorway))
      if(drain)offer('pipe',centre(drain))
      if(near)offer('person',intent(near,contactAngle(near)))
      if(vehiclePick){
        const score=bikeOffset(vehiclePick)
        if(vehiclePick.tesla&&score!==null){
          // From the central aisle the nearer people win. A pointer on the
          // hood or the doors can address the wider, parked body directly.
          const nearDoor=dist(player,vehiclePick)<2.57
          if(aim&&demo)offer('vehicle',.034)
          else if(!aim&&(nearDoor||tour?.driveNext)){
            // Keep the unlocked car in focus across the handoff, even
            // when the guest is closer to the centre of a portrait view.
            const handoff=!tour.stock&&!vehiclePick.locked&&near===tour.guests[0]
            offer('vehicle',score-(handoff?.19:nearDoor?.045:0))
          }
        }else offer('vehicle',score===null?null:score-(aim?0:.045))
      }
      if(b&&(!passing||b===tour?.lamp&&near))offer('prop',b===tour?.lamp?
        centre(b,1.56,1.53)+(aim?0:.062):centre(b,Math.min(1,b.h*.54),Math.min(.66,b.h*.5)))
      if(art&&!passing){
        const p=art.getWorldPosition(new T.Vector3())
        offer('art',centre(p,Math.min(1.16,p.y),.4))
      }
      const winner=candidates.sort((a,b)=>a.angle-b.angle)[0]
      pointed=!!winner&&winner.angle<.055
      const best=aim&&(aim.until===Infinity||aim.building)&&!pointed?null:winner?.key
      if(best==='gear')gearTarget=portable.b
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
    if(rail?.hall(doorway)?.box.broken)doorway=null
    if(doorway!==previousDoor&&doorway)visit.add('door_approached')
    const canBuild=!!doorway
    if(canBuild)near=null
    const free=ground&&available&&!canBuild&&!chasing&&!zoomed
    board=fine?aimedVehicle:vehicle&&vehicle.choose(free&&!lens&&(!near||dist(player,near)>=reach),bikeOffset)
    if(board)near=null
    if(fine)pipe=drain
    else{
      if(ground&&available&&!canBuild&&!board&&!zoomed&&!near&&!ranged(balance.equipped))
        near=chooseContact(outside.people,player,previous,chasing,contactAngle,true,arcadeReach)
      const personScore=near?intent(near,contactAngle(near)):Infinity
      if(hall&&!chasing&&portable&&portable.angle<Math.min(looseScore,personScore)){
        gearTarget=portable.b;pointed=portable.angle<.066;near=null
      }
      if(!gearTarget&&!canBuild&&!board&&loose&&looseScore<personScore){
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
    if(aloft&&available&&!lens&&hatchGear.ready()){
      pickup=hatchGear.item;near=null
    }
    scenery=available&&ground&&!chasing&&!zoomed&&!lens&&!order&&!previewDoor?(doorway||streetFX):null
    playful=null
    if(!lens&&ground&&!pipe&&!pane&&!pet&&!aimedProp&&!aimedArt&&available&&!canBuild&&!pickup&&!zoomed&&!order&&balance.equipped==='puff'&&!board){
      if(!aim?.building)playful=toys.carFocus(carOffset,near?contactAngle(near):null,null,actionRange())
      if(playful)near=null
      else if(!near&&!lens)playful=toys.floor
    }
    if((ground||aloft||hall)&&!pipe&&!pane&&!pet&&!canBuild&&!aimedProp&&!aimedArt&&available&&!zoomed&&!pickup&&!board&&!near&&!playful&&!order&&ranged(balance.equipped))playful=freePulse
    const streetTarget=fine?aimedProp:!passing&&scenery===streetFX&&!pipe&&!pet&&!pane&&!board&&!pickup&&!playful?.mesh?streetFX.focus(camera):null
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
          ranged(balance.equipped)?actionRange():reach,tracking)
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
      const enemy=chooseContact(outside.people,player,previous,true,contactAngle,true,balance.equipped==='puff'?actionRange():arcadeReach,tracking)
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
    // A nearby usable door remains available with a weapon drawn and
    // while escaping. Respect direct aim, the key handoff and locked cars.
    if(!board&&ground&&available&&!zoomed&&!lens&&!order&&!escaping&&!gear.occupied&&
       !gear.firing&&!tourTarget&&!pickup&&!canBuild&&!gearTarget&&!aimedArt&&!aimedProp&&
       (chasing||!aim&&!near)){
      const m=vehicle.choose(true,bikeOffset,true)
      if(m&&(!m.tesla||dist(m,player)<2.57)&&
         (!near||(bikeOffset(m)??Infinity)<(aim||tracking?(contactAngle(near)??Infinity):.13))){
        board=m;near=pipe=pane=pet=playful=null
      }
    }
    // A real hit outranks pursuit, approach and vehicle suggestions. Keep
    // weapon sight mode separate so pressing Fire never swaps equipment.
    if(!lens&&(direct||directGear)){
      pointed=true
      pickup=directGear?false:direct
      gearTarget=directGear?portable.b:null
      near=board=pipe=pane=pet=playful=doorway=previewDoor=aimedArt=creatorTarget=tourTarget=stallTarget=null
      vehicle.choose(false)
    }
    const lift=liftAction()
    if(pendingLift&&pendingLift.here!==lift)cancelLiftTap()
    stockLift.hidden=!lift
    if(lift&&stockLift.textContent!==lift.label)stockLift.textContent=lift.label
    const exitRide=el('leaveCar'),speed=el('speed')
    const driving=vehicle.driving||rail?.driving
    exitRide.hidden=!driving||!!(vehicle.occupied?.stunt||vehicle.occupied?.spinout||vehicle.occupied?.tumble||vehicle.occupied?.totaled)
    speed.hidden=!driving
    if(driving){
      const leave=rail?.driving?'Leave cab':vehicle.aboard?'Step off':vehicle.bike?'Dismount':vehicle.bus?'Exit bus':
        vehicle.occupied?.forklift?'Exit forklift':'Exit car'
      if(el('leaveName').textContent!==leave)el('leaveName').textContent=leave
      const device=controlsUsed.touch?'touch':'mouse'
      if(exitRide.dataset.input!==device)exitRide.dataset.input=device
      const reading=Math.round((rail?.driving?rail.speed:vehicle.groundSpeed)*3.6)+' km/h'
      if(speed.textContent!==reading)speed.textContent=reading
    }
    let hint = ''
    if (seat.active) hint='Release, then move to stand'
    if (vehicle.active) hint = vehicle.phase==='water'?'In the canal · ↺ Reset to recover':vehicle.driving ?
      (vehicle.foot?'Foot down · Regaining balance':unbuilt?'Unbuilt map · Drive back or reset':'') :
      vehicle.phase==='diving'?'Rolling clear…':vehicle.phase==='tumble'?'Tumble · Getting up':vehicle.bus?(vehicle.phase==='entering'?'Boarding…':'Stepping out…') :
      vehicle.bike ? (vehicle.phase==='entering'?'Mounting…':'Dismounting…') :
      vehicle.phase === 'entering' ? 'Getting in…' : 'Getting out…'
    if(vehicle.occupied?.tesla){
      if(vehicle.occupied.stunt)hint=''
      else if(vehicle.phase==='trying')hint='Tesla locked · Jensen has the keys'
      else if(vehicle.phase==='approach')hint='Walking to the Tesla…'
    }
    if(chasing&&!encounter?.waiting&&!pickup&&!playful?.mesh&&!vehicle.occupied?.tesla)
      hint=player.action==='plead'?'Pleading…':player.action==='hug'?'Plea accepted':
        'Pursuit '+Math.ceil(reactions.remaining)+'s'+(player.action?' · Recovering…':near?'':' · Keep moving')
    if(order)hint='Walking closer · Move to cancel'
    if(player.action==='plead'&&reactions.verdict)hint=reactions.verdict>0?'Thumbs up':'Thumbs down'
    if (player.swimming) hint = play.dive ? (player.dive ? 'Entering water…' : player.bridgeSide?'Swim between bollards on the station bank to exit':'Swimming · ↺ Reset to leave the canal') : 'Swimming · Return to station bank or ↺ Reset'
    el('exit').hidden=!inside||!!trip
    if(roof.view)hint='Drag to look around'
    if(aloft&&!pickup&&!near&&!lens&&!ranged(balance.equipped))hint='Watch the edge'
    if(trip)hint=trip.mode==='stairs'?'Climbing the stairs…':trip.t<.53?'Boarding lift…':'Lift to the roof…'
    if(falling)hint='Falling…'
    camera.updateMatrixWorld()
    artFocus=hall||pickup||directGear||passing?null:fine?(pickup||pane||pet?null:aimedArt):!canBuild&&!near?.angry&&!lowerStep.active&&!gesture.active&&!pipe&&!vault.active&&!drains.moving&&!trip&&!lens&&!falling&&!hook.moving&&!vehicle.active&&!seat.active&&!balance.picking&&hp?artActions.select(inside?room.scene:outside.scene,camera,player,inside?boxes:pavements):null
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
    }else if(!direct&&!pipe&&high&&available&&!lens&&(!pickup||hook.top||Math.hypot(high.x-x,high.z-z)>1.12)&&hook.focus()){
      routeFocus='hook'
    }else if(high&&!high.routeAsset&&!high.mantle&&!high.museum&&!high.drain&&!high.balcony&&!high.returnLine&&Math.abs(player.level-high.level)<.65&&!hook.top&&!hook.moving&&!falling&&!lens&&!pickup&&!balance.picking&&Math.hypot(high.x-x,high.z-z)<1.12&&(!balance.equipped||pitch>.56)){
      routeFocus='return'
    }

    if(inside&&choicePlace&&(!routeFocus||aim))creatorTarget=choicePlace
    if(creatorTarget){pointed=true;routeFocus=null}
    deck.focus(routeFocus==='return')
    if(routeFocus&&!sitePlan)hint='Out of order · No walkable roof'
    else if(inside&&!routeFocus&&!trip&&!artFocus&&!seat.active)hint=sitePlan?'Approach the lift or stairs to go up':'Roof access unavailable'
    if(aloft&&!falling&&!lens&&!routeFocus&&!pickup&&balance.equipped)
      hint=high?.balcony||high?.returnLine||high?.mantle?'':'Look down at the hatch to return'
    if(high&&available&&!lens&&!routeFocus&&!pickup){
      if(hook.top)hint=hook.upper?'Find a higher anchor or return to the rappel post':'Return to the rappel post to descend'
      else if(!balance.equipped)hint=hook.upper?'Run at a low ledge · Grapple higher walls':'Run at a low ledge to climb'
    }
    if(high?.car&&!falling&&!lens)hint=''
    if(hook.moving)hint=hook.down?'Returning to the roof…':'Grappling to the upper deck…'
    if(drains.moving)hint='Climbing the downpipe…'
    selectedProp=!directGear&&streetTarget&&!artFocus&&!near&&!pipe&&!pane&&!pet&&!doorway&&!pickup&&!board?streetTarget:null
    homeAction=null
    if(!gearTarget&&(ground||hall)&&available&&!order&&!lens&&!zoomed&&!creatorTarget&&!tourTarget&&!stallTarget&&!board&&!pickup&&!pipe&&!pet&&!pane&&!artFocus&&
        (!near||hall&&!near.angry)&&!selectedProp&&(!chasing||hall)){
      homeAction=homes.focus(camera,displayYaw,aim,doorway,!ranged(balance.equipped))
      if(homeAction?.strike&&ranged(balance.equipped))homeAction=null
      if(homeAction){
        if(aim)pointed=true
        doorway=homeAction.anchor||null
        if(homes.inside)near=null
        previewDoor=null
        // At the step-off a claimed rifle can fire immediately. Keep
        // the hatch operable as the second action without losing aim.
        if(balance.equipped!=='vista'||homeAction.target!==hall?.live.hatch||playful!==freePulse)playful=null
      }else if(homes.door(doorway)?.p.broken)doorway=null
    }
    // At the landing, keep the lid primary unless the player points at
    // the rifle itself. Away from the lid, leave equipped actions alone.
    const rifle=hall&&available&&!lens&&!zoomed&&!order&&!gearTarget&&!pickup&&!gear.occupied&&
      hatchGear.focus(camera,aim,homeAction,near)
    pointedRifle=rifle==='direct'
    if(rifle){
      if(pointedRifle)pointed=true
      pickup=hatchGear.item;near=playful=null
    }
    mooring=!direct&&!directGear&&street&&(player.swimming||free&&ground&&!zoomed&&!lens&&!order&&!creatorTarget&&!homeAction)&&
      !gear.occupied&&!vehicle.active?vehicle.marina.atDock():null
    if(mooring&&!player.swimming&&(selectedProp||artFocus||near||pickup||doorway||previewDoor||aim)&&
        mooring.nx*Math.sin(displayYaw)+mooring.nz*Math.cos(displayYaw)<.48)mooring=null
    if((mooring||player.swimming)&&!player.climb&&!player.dive){
      const boat=vehicle.choose(true)
      if(boat?.boat||mooring){
        board=boat?.boat?boat:null
        gearTarget=null
        near=pickup=pipe=pet=pane=playful=previewDoor=doorway=null
      }
    }
    if(player.swimming&&player.basin)hint=vehicle.marina.hint(displayYaw)
    if(vehicle.aboard&&vehicle.driving)hint=vehicle.marina.hint(displayYaw,vehicle.occupied)
    if(vehicle.driving&&vehicle.occupied?.forklift&&vehicle.speed<.5&&!vehicle.forkTarget)
      hint='Line the forks up under a loose crate'
    if(creatorTarget||homeAction||mooring)hint=''
    const clerk=vendors.guard.face
    if(hall&&available&&!lens&&!zoomed&&!order&&clerk?.offerShot&&!clerk.action&&
      (!near||near===clerk)&&!pickup&&!homeAction&&contactAngle(clerk)!==null){
      near=clerk;playful=null
      if(aim)pointed=true
    }
    const stockItem=hall&&available&&!order&&!lens&&!zoomed&&!pickup&&!creatorTarget&&!near&&!board&&!gearTarget&&!gear.occupied&&!gear.firing?
      vendors.select(centre,aim,displayYaw):null
    vendors.highlight(stockItem)
    if(stockItem){homeAction=null;previewDoor=null;doorway=null;if(aim)pointed=true}
    if(creatorTarget||homeAction||stockItem)hint=''
    if(!stockItem&&!mooring&&available&&!zoomed&&!lens){
      const toolCue=gear.hint
      if(toolCue)hint=toolCue
      else if(balance.small&&balance.big&&canCycle()&&!chasing&&cue.cycleHint())hint=cue.cycleHint()
    }
    const stationMenu=!directGear&&rail&&hp&&(rail.active||available&&ground&&!chasing&&!lens&&!zoomed&&!order&&
      !stockActive&&!gear.occupied&&!games.active&&!board&&!doorway&&!pickup&&!creatorTarget)&&rail.focus(displayYaw)
    if(stationMenu||rail?.active){
      doorway=previewDoor=near=playful=null
      interaction=stationMenu||null
      hint=rail.hint(controlsUsed.touch,displayYaw)
      pointed=!!stationMenu
    }else interaction=previewDoor?null:menuForTarget()
    // Keep fire on the trigger. Aimed gear gets the explicit secondary
    // action and its own outline, never an implicit weapon replacement.
    sightPickup=lens&&direct&&['fire','gear:start'].includes(interaction?.primary.id)?direct:null
    if(sightPickup)interaction=choice(sightPickup,interaction.primary,takeAction(sightPickup))
    // In sights, never take the weapon trigger away from the player.
    sightBoard=null
    if(lens&&ground&&available&&!sightPickup&&!gear.occupied&&!order&&
       ['fire','gear:start'].includes(interaction?.primary.id)){
      const m=vehicle.choose(true,bikeOffset,true)
      if(m&&(bikeOffset(m)??Infinity)<.14&&(!m.tesla||dist(m,player)<2.57)){
        sightBoard=m
        interaction=choice(m,interaction.primary,access(m))
      }
    }
    hints(interaction,controlsUsed.touch,paused()?0:dt)
    // Editing is explicit. No missed double tap can open the atlas.
    const outsideCoverage=onRegionalGround()
    const pendingStreet=outsideCoverage&&created.pendingStreet
    const regional=outsideCoverage&&!pendingStreet
    showRegion(regional,pendingStreet,x,z,dt)
    const buildDoor=!outsideCoverage&&!classic&&doorway&&interaction?.target===doorway&&
      (homeAction?.anchor===doorway||interaction.primary===openAction)&&
      canBuildInterior(doorway)
    interiorDoor=classic||draftId?null:inside&&!trip&&hp?linkedGeneric:buildDoor?doorway:null
    regionalBuild(!draftId&&regional,interiorDoor?(created.roomKey(interiorDoor.slot)?'view':'interior'):'')
    const actionRail=el('actionHint')
    const roomy=!!homeAction?.picker||!!(hall?.live.hatch&&homeAction?.target===hall.live.hatch)
    if((actionRail.dataset.room==='yes')!==roomy)actionRail.dataset.room=roomy?'yes':'no'
    if(previewDoor)hint='Move closer to enter'
    if(!hint&&near?.guest==='huang'&&interaction?.primary.id==='hug'&&tour&&!tour.stock&&
      tour.car.locked&&!tour.keys.base.visible&&dist(player,near)<3.6)hint='Jensen has the Tesla keys'
    reticle.classList.toggle('entrySight',!!(inspect&&(doorway||previewDoor)))
    const target=sightBoard?sightBoard.mesh:sightPickup?sightPickup.mesh:stockItem?stockItem.mesh:gearTarget?.mesh||(creatorTarget?creatorTarget.root:stallTarget?stall.mesh:tourTarget?tourTarget.base:routeFocus==='hook'?hook.highlight:routeFocus==='return'?deck.mesh:
      artFocus||pipe?.mesh||pet||pane||near?.body||board?.mesh||mooring?.steps||pickup?.mesh||pickup?.container?.model||
      (pickup?.searchMask&&pickup)||playful?.mesh||
      selectedProp)
    const active=(!lens||sightPickup||sightBoard)&&!trip&&!drains.moving&&!vault.active&&interaction
    const locked=active&&near&&interaction.target===near&&ranged(balance.equipped)&&
      (interaction.primary.id==='attack'||interaction.primary.id==='gear:start')
    bracket(locked?near:null,camera,innerWidth,innerHeight)
    const hostile=active&&!sightPickup&&near?.angry&&interaction.target===near
    if(hostile&&!threatOutline&&play.outline)threatOutline=outline(outside.scene,renderer,true)
    // Detach the old contour before attaching another to the same rig.
    if(!hostile)threatOutline?.(null)
    const entry=stationMenu?.primary?.id==='rail:board'?stationMenu.target:doorway||previewDoor
    highlight?.(active&&!hostile&&!entry&&!rail?.active?target||null:null,entry)
    if(hostile)threatOutline?.(near.body)
    sharingLoop.city(stockActive?'stockholm':'malmo',!!tour&&dist(player,tour.aisle)<7)
    hint=actionLabel(hint,controlsUsed.touch)
    if(el('hint').textContent!==hint)el('hint').textContent=hint
    el('hint').hidden=!hint
    el('globe').hidden = inside&&!draftId
    showLimit(x,z)
    // The offline archive keeps its existing map. In the continuous
    // world the button beneath the minimap owns contextual building.
    const edge=classic&&nearbyExpansion(x,z)
    const offer = classic && !regional && !draftId && ground && (!doorway||unbuilt) && !inside && hp && !seat.active && !player.swimming && !chasing && (edge||(!installed&&atQuayEdge(x, z)))
    if(offer){
      const title=el('edgeOffer').firstElementChild, name=edge?.label||'Börshuset Quay A'
      const action=el('edgeBuild')
      const caption='Build this part of the map'
      if(action.textContent!==caption)action.textContent=caption
      if(title.textContent!==name)title.textContent=name
    }
    el('edgeOffer').hidden = !offer
    if(useDistricts&&unbuilt)el('here').textContent='Build this part of the map'
    el('here').hidden = !classic || regional || !!draftId || !!doorway || vehicle.active || offer || !unbuilt || inside || !hp
    const atBuild=!!installed && !inside && inQuay(x,z)
    const surface=!inside&&installedStreet(x,z)
    const sharedHere=created.current?.place
    const label = pendingStreet?pendingStreet.name:regional?'Unbuilt area':rail?.active?'Malmö C · Train':sharedHere?.draft?previewName(sharedHere):sharedHere?.name || (stockActive?north.city.map.street(x-S,z-S,player.level):surface?surface.label:atBuild?'Börshuset quay':inside
      ? editing.label
      : unbuilt
        ? 'Malmö'
        : stationGround(x,z) ? 'Malmö Centralstation' : inJunction(x, z)
          ? 'Neptunigatan'
          : (!onBlock(x,z)&&malmo?malmo.street(x,z):'Skeppsbron'))
    if (el('street').textContent !== label) el('street').textContent = label
    const author = el('author')
    const contributor=surface&&shared(surface.id)
    const creditKey=(surface?.id||label)+(contributor?.handle||'')+(pendingStreet?' · waiting':'')
    if (author.dataset.block !== creditKey) {
      author.dataset.block = creditKey
      const title=el('place')
      title.classList.remove('arrive')
      void title.offsetWidth
      title.classList.add('arrive')
      author.textContent = pendingStreet?'':sharedHere?sharedHere.by:stockActive?'':surface?(contributor?.handle?'@'+contributor.handle:surface.by?'@'+surface.by:''):atBuild ? (installed.contributorDisplayName?'@'+installed.contributorDisplayName:'') : inside || unbuilt || !onBlock(x,z) ? '' : credit(inJunction(x, z) ? junction : station)
    }
    const caption = pendingStreet?(pendingStreet.failed?'Detail unavailable · Road open':'Loading area · Road open'):regional?'':sharedHere?.draft?'Private preview':sharedHere?'Shared place'+(sharedHere.detail==='approximate'?' · Approximate layout':''):stockActive?'Stockholm':contributor?(contributor.status==='verified'?'Verified area':'Community · Unverified'):surface?(surface.bundled?'Snapperupsgatan':surface.catalog?'Street fixture':surface.world?surface.city:surface.shellScope||surface.cityReach?'Local area':'Surface test'):atBuild ? 'Quay A · Test' : inside ? 'Private preview' : unbuilt ? map.nearest : !onBlock(x,z)&&!stationGround(x,z)?'Malmö':'Malmö Central'
    if (el('city').textContent !== caption) el('city').textContent = caption
  }
  let last = performance.now(),
    sample = last,
    count = 0
  let active = false,
    rendered = false
  document.addEventListener('visibilitychange', () => {
    trial.last = null
    roadTest?.pause()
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
    roadTest?.loss()
    contextLost=true;release();sound.pause()
    recoveryNotice('Graphics interrupted. Waiting for the browser to restore the scene…')
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    contextLost=false;failures=0;scale=.65;nextScale=null;restoreSun=true;resize()
    recovery.hidden=true
  })
  el('retryScene').onclick=()=>{
    if(contextLost||failures>=3)return location.reload()
    failures=0;recovery.hidden=true;scale=.65;nextScale=null;resize()
  }
  // Streets stream in and out with the city. Bind to the current actor,
  // vehicle and GPU pools and relinquish only resources this place owns.
  function bindStreet(asset){
    games.mount(asset)
    const remove=(array,item)=>{
      const i=array.indexOf(item)
      if(i!==-1)array.splice(i,1)
    }
    const detachRooms=homes.attach(asset)
    let detachStores=vendors.attach(asset)
    asset.rebind=assign=>{
      games.unload(asset,true)
      detachStores()
      assign()
      games.mount(asset)
      detachStores=vendors.attach(asset)
      markers.changed()
    }
    markers.changed()
    const car=parkStreetCar(asset)
    const detachVehicles=startFleet(vehicle,asset,[pavements,...(stockActive&&north?[north.apron]:[])])
    const cans=asset.actors.filter(a=>a.bin).map(a=>a.bin)
    const detachBins=props?.leaves?.attach?.(cans)
    if(detachBins)for(const bin of cans)bin.searchable=true
    const targets=outside.creatorProps??=new Set()
    const fences=outside.creatorFences??=new Set()
    for(const b of asset.street.props){
      targets.add(b)
      if(b.rail)fences.add(b)
    }
    return ()=>{
      detachStores()
      games.unload(asset)
      markers.changed()
      detachRooms()
      detachVehicles()
      detachBins?.()
      for(const b of asset.street.props){
        targets.delete(b);fences.delete(b)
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
    const model=outside.fleet.find(m=>!m.kind&&!m.place&&!m.bike&&!m.bus&&!m.lane&&!m.pilot&&!m.tesla&&!m.stock&&!m.retired)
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
      if(destination.site.kind==='area'&&!destination.asset?.regional&&destination.pkg.street?.version===3){
        camera.far=720;camera.near=.072;camera.updateProjectionMatrix()
        outside.sky.scale.setScalar(706/129)
      }
      // Standalone streets need the neighbor masks and non-walkable
      // background before the first draw. Normal city visits still load
      // their optional additions asynchronously.
      if(destination.pkg.street){
        el('loadPhase').textContent='Preparing the surrounding streets…'
        if(destination.asset?.regional)created.refresh()
        else await created.refresh()
      }
      arriveBuild(destination)
      openedPreview(destination.draft)
      if(destination.draft?.repairs?.length)notify('Join fixed and checked · Review before publishing',4200)
      else if(!draftId&&destination.pkg.detail==='approximate')notify('Approximate layout'+(destination.place.by?' · '+destination.place.by:''),3200)
    }catch(error){failedToPreview(error);notify(error.message,6200)}
  }else if(destination?.error){failedToPreview(destination.error);notify(destination.error.message,5800)}
  if(!destination?.pkg?.street)created.refresh()
  // A link supplies only an opaque result ID. The server and active package
  // must agree on the exact course before an arrival is offered.
  const visitId=params.get('visit')
  if(visitId&&destination?.asset&&!invitation){
    const row=[...games.routes,...vendors.shops()].find(q=>q.place===destination.place.id&&q.id===visitId)
    if(!row||!await visitGame(row))notify('Location unavailable · Start here instead',3200)
  }
  if(streetTrial){
    await registry
    if(driveStop)placeOpening(driveStop)
    stageResponse()
  }else if(rehearsal){
    await registry
    const loadout={grapple:[null,'grapple'],carry:['paintball','minigun'],tools:['toolkit','grapple'],range:['pop','bow'],
      splash:['paintball','extinguisher'],throw:['bottle','bat'],utility:['brick','hose'],
      dealer:['pop','shotgun'],grip:['toolkit','crowbar'],scope:['pop','vista']}[rehearsal]
    const shop=vendors.shops().find(q=>q.city==='malmo'&&q.kind===(rehearsal==='dealer'?'arms':rehearsal))
    const row=rehearsal==='grapple'?
      {city:'malmo',x:-82.08,z:228.462,door:{x:-84.321696,z:228.204017}}:shop||vendors.walkUp(rehearsal)
    if(row&&!await visitGame(row))notify('Walk-up unavailable · Choose the next marker on the map',3100)
    if(rehearsal==='cafe')hp=42
    const [small,big]=loadout||[]
    balance.restore({small,big,cash:shop?1200:0,karma:0},props.make)
    if(loadout&&small)balance.cycle()
    counters.reset(hp,balance)
    hud()
  }
  if(invitation||courseId){
    const row=games.routes.find(q=>invitation?q.id===invitation.id&&q.version===invitation.version&&
      (q.place||'')===invitation.place:q.id===courseId)
    if(!row||!await visitGame(row))notify('Course unavailable · Choose another on the map',4000)
  }
  async function visitGame(row){
    if(pickingCity&&!hp)reset()
    if(games.active||gear.occupied||inside||falling||vehicle.active||balance.picking||player.action||!hp||outside.people.some(p=>p.angry))return false
    const {x,z,city,place}=row,goal=row.points?.[1]||row.door||row
    const turn=Math.atan2(x-goal.x,z-goal.z)
    // Look towards the start flag from a clear walk-up, instead of
    // spawning the avatar inside the mast facing away from the prompt.
    const spots=[]
    if(row.points)for(const d of [4.85,3.55,2.76])for(const offset of [0,.44,-.44])
      spots.push([x+d*Math.sin(turn+offset),z+d*Math.cos(turn+offset)])
    spots.push([x,z])
    for(const step of [1.32,2.4,4.4])for(let i=0;i<8;i++){
      const a=turn+i*Math.PI/4
      spots.push([x+step*Math.sin(a),z+step*Math.cos(a)])
    }
    if(place){
      const asset=created.primary?.asset
      if(place!==created.primary?.place?.id||!asset)return false
      const spot=spots.find(([u,v])=>asset.clear(u,v)===true&&!outside.people.some(m=>Math.hypot(u-m.x,v-m.z)<.84))
      if(!spot)return false
      leaveRoof();seat.reset();release();gaze.reset()
      displayYaw=yaw=turn;pitch=.12
      Object.assign(player,{x:spot[0],z:spot[1],level:0,angle:turn+Math.PI,pace:0,dive:0,swimming:false})
      created.tick(0);map.invalidate()
    }else if(!await visitGround(x,z,{city,spots,goal:row.points?[x,z]:[goal.x,goal.z]}))return false
    if(row.points){
      if(Math.hypot(player.x-x,player.z-z)<.28)displayYaw=yaw=turn
      else displayYaw=yaw=Math.atan2(player.x-x,player.z-z)
      player.angle=yaw+Math.PI
      games.select(row)
    }
    markers.changed()
    return true
  }
  // The kit's isolated browser has this reserved non-routable origin.
  // Uploaded data can never select a camera or pause a live session.
  const inspection=location.origin==='https://draft.invalid'&&destination?.draft?.id==='kit-test'
  let inspectSkip=false,inspectReject=null,inspectAsset=null
  // A stable lazy reader. No scene inspection until the opt-in recorder
  // chooses a frame. The 3D stream never includes drafts, creator sites,
  // terminals, interiors or menu contents.
  let replayReady=false
  function readReplayScene(){
    const custom=requested||created.primary||created.current||vehicle.occupied?.place||creatorTarget||
      (!stockActive&&(installed&&inQuay(player.x,player.z)||installedStreet(player.x,player.z)))
    if(custom)return [1,2,6]
    return captureScene({outside,camera,player,vehicle,homes,dispatch,gaze,tour,stock:stockActive,
      inside:inside||homes.inside,train:rail?.active,hidden:paused()||overview>.01||unbuilt,
      hp,wanted:dispatch.heat.stars,interaction:el('actionHint').hidden?null:interaction,
      ready:replayReady,touch:controlsUsed.touch,pinching:input.pinching,canAim:canAim(),
      armed:ranged(balance.equipped),firing:gear.firing,lens,inspect,gesture:gesture.active,
      seated:seat.active,fall:falling||collapse.active,
      traversal:vault.active||hook.moving||drains.moving||lowerStep.active||dodge.rolling,
      strike:(homeAction?.strike||homeAction?.strikeOther)&&interaction?.target===homeAction.target,
      map:!!hp&&!el('globe').hidden&&!input.pinching,help:!el('help').hidden})
  }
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
        if(!rendered)failedToPreview()
        recoveryNotice('The scene stopped drawing. Reload the game to recover.')
      }
    }
  })
  function runFrame(now){
    const cpuStart=roadTest?.recording?performance.now():0

    const elapsed = (now - last) / 1000,
      dt = clamp(elapsed, 0, 0.08)
    last = now
    if(!document.hidden&&!checking&&now>nextCheck){
      nextCheck=now+75000
      checkRelease()
    }
    if (roadTest?.open || feedback.open || feedback.writing || (!hp&&studioOpen()) || floorPicker.open || stall?.open || reporting() || el('playerCard').open || !picker.hidden || guide.open || editor.open || document.hidden) {
      gear.stop()
      active = false
      health.pause()
      sound.pause()
      trial.last = null
      roadTest?.pause()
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
    // Count real active seconds, independently from the physics dt cap.
    // Ignore the first frame back from a background tab, dialog or map.
    const playTime=rendered&&active&&!paused()?clamp(elapsed,0,.5):0
    active=true
    phase='motion'
    counters.tick(playTime)
    const xBefore=player.x,zBefore=player.z,yawBefore=yaw,pitchBefore=pitch
    const car=vehicle.driving&&vehicle.occupied
    const heading=car?.angle,manual=!vehicle.active||car&&!vehicle.coasting
    move(dt)
    // Boarding, automatic stunts and exit animations cannot teach throttle.
    const controlled=manual&&(!vehicle.active||car&&vehicle.driving&&!vehicle.coasting)
    input.applied(controlled?Math.hypot(player.x-xBefore,player.z-zBefore):0,
      !controlled?0:car?Math.abs(car.angle-heading):Math.hypot(yaw-yawBefore,pitch-pitchBefore))
    created.tick(dt,inside)
    if(inside||vehicle.active||gear.moving||player.swimming||!hp)player.crouch=0
    const previousBuilding=homes.inside
    if((high?.routeAsset||previousBuilding?.b.route)&&!vault.active&&!falling&&!trip&&!gear.moving&&!inside&&hp){
      high=homes.roofChange(high)
      player.rooftop=!!high||roof.perched
    }
    homes.update(dt,!!(!gear.moving&&!inside&&hp&&!trip&&!roof.active&&!high&&!vault.active&&!player.swimming&&!vehicle.active&&!drains.moving),created.current,
      !!vehicle.active,created.roomRevision+layouts.size+(malmo?.access.catalog.size||0))
    hatchGear.update(homes.inside,high&&high===sitePlan?high:null)
    if(walkLine&&!gear.moving&&!vault.active&&!high?.perch&&(walkLine.walkIn!==homes.inside?.b.id||Math.abs(player.level-walkLine.level)>.7))walkLine=null
    vendors.tick(dt,inside||vehicle.active||!hp)
    if(homes.inside&&!previousBuilding&&!walkLine)notify(homes.inside.b.label+' · Approximate game interior',2200)
    artActions.update(dt)
    player.rooftop=!!high||roof.perched
    if(!collapse.active&&!rail?.active&&!gear.moving&&!homes.inside&&!trip&&!roof.active&&!high&&!vault.active&&!lowerStep.active&&!drains.moving){
      const onSteps=!inside&&Math.abs(player.x)<4.44&&player.z>.55&&player.z<5.56
      player.level = vehicle.aboard?vehicle.surface:
        player.swimming?(player.climb?.level??swimLevel(player,player.basin?.y??outside.canal.position.y)):
        stockActive&&!inside?stockholmFloor(player.x,player.z,player.level):onSteps?Math.min(.93,Math.max(0,(5.52-player.z)*.155/.36)):inside ? 0 :
      malmo?.nav.ground(player.x,player.z)??Math.max(stairs(player.x,player.z),groundMesh.height(player.x,player.z,(player.level||0)+.225))
    }
    if(!stockActive&&!inside)rail?.update(dt)
    if(!inspection)games.tick(dt,displayYaw)
    phase='crowd'
    const afloat=vehicle.phase==='water'
    spray.update(dt,player.x,player.z,afloat?vehicle.level:player.level,player.basin?.y??outside.canal.position.y,
      !inside&&(player.swimming||afloat),afloat,afloat?vehicle.speed:player.entrySpeed||0)
    if (!inside) {
      budget.sample(elapsed)
      if(stockActive)north.update(player,dt)
      else malmo?.life.update(player,dt)
      patrol(dt,tour?.aisle)
      routinesToday()
      density(outside.people, player, yaw, budget.pressure)
      // Height affects the length of the shot, not the area to stream.
      if(balance.equipped==='vista'&&(lens||player.level>1&&!vehicle.active))
        sightActors(outside.people,player,stockActive?720:130,lens?null:actorView)
      else if(ranged(balance.equipped)&&lens)
        sightActors(outside.people,player,balance.equipped==='pop'||balance.equipped==='burst'?vistaReach:actionRange())
      if (!opening) reactions.update(dt, hp > 0, budget.pressure)
      if (visit.enabled) visit.chase(outside.people.some((p) => p.angry))
      outside.ripple.uniforms.time.value = now * 0.001
      outside.detail(budget.pressure)
    }
    player.heldArcade=(ranged(balance.equipped)||dousing(balance.equipped))&&!gear.occupied&&!inside&&!player.swimming&&!seat.active&&!vehicle.active&&!balance.picking?balance.equipped:null
    if(!canAim())lens=0
    if(balance.equipped||inside||vehicle.active||vault.active||dodge.rolling||player.action||gesture.active||!hp||hook.moving||drains.moving||falling||zoomed||opening||player.swimming||balance.picking||seat.active||roof.view)inspect=0
    shade=inspect?Math.min(1,shade+dt*4.5):Math.max(0,shade-dt*6)
    player.pulse=Math.max(0,(player.pulse||0)-dt)
    if(!vehicle.active)player.g.visible=!(balance.equipped==='vista'&&lens)
    player.aimZoom=lens;player.aimPitch=pitch
    if((lens||inspect)&&!player.action)player.angle=displayYaw+Math.PI
    trackWeapon(dt,player.x-xBefore,player.z-zBefore)
    pose(player,dt)
    const streetPose=!seat.active&&!vehicle.active&&!vault.active&&!gesture.active&&!lowerStep.active&&!drains.moving&&!falling&&!dodge.alert&&!dodge.rolling&&!player.swimming&&!inspect&&!lens && !hook.moving && !trip && !balance.picking && !player.dive && !shade && !roof.view && hp>0
    if(!fieldPose(player,dt,streetPose))travellerPose(player,!inside&&!high&&!seat.active&&!vehicle.active&&!vault.active&&!gesture.active&&!lowerStep.active&&!drains.moving&&!falling&&!dodge.alert&&!dodge.rolling&&!player.swimming&&!inspect&&!lens&&(stockActive||player.level===0))
    if(!inside&&!high&&hp&&!player.swimming&&!seat.active&&!vehicle.active&&!vault.active&&!gesture.active&&!lowerStep.active)dodge.pose()
    const stationSteps=!inside&&!high&&!roof.active&&!vault.active&&!player.action&&!seat.active&&
      Math.abs(player.x)<4.44&&player.z>3.18&&player.z<5.54
    const canalSteps=!player.swimming&&!seat.active&&!vehicle.active&&!inside&&player.level<0&&player.level> -3.24
    if(!player.nwPose&&(stationSteps||canalSteps||trip?.mode==='stairs'&&trip.t>.52)){
      const phase=canalSteps?player.level*Math.PI/.18:trip?player.level*Math.PI/.172:(5.54-player.z)*Math.PI/.36
      for(const l of player.limbs){
        const lift=Math.max(0,l.s*Math.sin(phase))*Math.min(1,player.pace*1.6)
        l.hip.rotation.x-=.4*lift;l.knee.rotation.x+=.66*lift
        if(l.foot)l.foot.rotation.x-=.26*lift
      }
    }
    roof.pose()
    const transfer=vault.pose()
    drains.pose();lowerStep.pose(falling)
    if(player.crouch&&!player.action&&!seat.active&&!gesture.active&&!dodge.rolling&&!falling)crouchPose(player,transfer)
    if(hook.moving)hook.pose()
    if (player.dive) fallingPose(player)
    else if(player.swimming)swimPose(player)
    if (vehicle.active) vehicle.pose()
    if (seat.active) seat.pose()
    if(hp&&!inside&&!opening)reactions.pose(dt,vehicle?.riderFall,lowerStep.landing)
    gesture.pose()
    objects.update(dt)
    const rummage=balance.item?.shrub?Math.sin(balance.progress*Math.PI):0
    for(const bin of bins){
      bin.model.visible=!inside&&overview<.32&&(!bin.broken||bin.impacted)
      bin.lid.rotation.x=balance.item?.container===bin?-1.26*rummage:0
    }
    let crossed=null
    if(walkingStep&&props&&hp&&!inside&&!opening&&overview<.32&&!player.swimming&&!player.action&&
       !gear.occupied&&!gear.firing&&!balance.picking&&!balance.loan&&!order&&!falling&&!vehicle.active){
      const step=Math.hypot(player.x-xBefore,player.z-zBefore)
      if(step>.0001&&step<=1){
        if(tour?.keys.base.visible&&dist(player,tour.keys)<.68&&canCollect(tour.keys))
          tour.act(tour.keys,tour.city+'-keys')
        crossed=props.crossed(xBefore,zBefore,canCollect,hatchGear.ready()?hatchGear.item:null)
      }
    }
    if(balance.picking||crossed){
      const kind=crossed?'claim':balance.pending,item=crossed||balance.item
      if(rummage){
        player.trunk.rotation.x+=.6*rummage
        player.limbs[0].arm.rotation.x-=1.55*rummage
        player.limbs[0].elbow.rotation.x-=.55*rummage
      }
      const reclaimed=item?.claimed
      if(crossed?balance.walkOver(item):balance.tick(dt)){
        if(kind==='claim')track('pickup')
        completed(item?.shrub?'search':kind==='claim'?'take':'return')
        if(item?.shrub){health.discover('search');props.leaves.equip(item)}
        if(kind==='claim'&&!item.find&&!reclaimed)reactions.claim(item.owner)
        updateStats()
        if(item.supply){
          const before=item.id==='armor'?armor:hp
          if(item.id==='armor'){armor=Math.min(100,armor+60);sound.play('armor')}
          if(item.id==='kit')hp=Math.min(100,hp+40)
          hud()
          const gain=(item.id==='armor'?armor:hp)-before
          if(item.id==='armor'||item.id==='kit'&&!gain)
            notify(item.label+(gain?' · +'+gain:' · Already full'),1600)
        }else if(crossed&&balance.equipment!==item&&item.id!=='wallet')notify(item.label+' collected',1200)
        else if(item.find||kind==='claim'&&reclaimed)notify(item.label+' equipped',1200)
        else if(item.id!=='wallet')notify(item.label+(kind==='return'?' returned':' equipped'),1200)
      }
    }
    phase='effects'
    const showStreet=!inside && overview<.32
    vehicle.marina.update(dt,showStreet,vehicle.driving?vehicle.occupied:null)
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
    gear.update(dt,showStreet,showStreet&&!paused()&&hp>0&&!vehicle.active&&!player.swimming&&!seat.active&&
      !gesture.active&&!player.action&&!dodge.rolling&&!falling&&!vault.active&&!trip&&!drains.moving&&
      !hook.moving&&!lowerStep.active&&!balance.picking&&!zoomed)
    const usingTool=gesture.kind==='smash'&&(balance.equipped==='crowbar'||balance.equipped==='bat')
    props?.update(dt,showStreet,showStreet&&!gear.held&&!gear.riding&&!vehicle.active&&!player.swimming&&
      !seat.active&&(!gesture.active||usingTool),reactions.partner,reactions.verdict,pitch<.48?pickup:null)
    if(gear.moving)gear.placeHook()
    const { x, z } = player
    const onStone = created.added || stockActive || (malmo&&malmoEdge(x,z)>=0) || onBlock(x, z) || stationGround(x,z) || installedStreet(x,z) || (installed && inQuay(x,z))
    if(!inside&&onStone&&!player.swimming&&!vehicle.aboard)lastStreet=[x,z]
    unbuilt = !inside && !roof.active && !high && !player.swimming && !vehicle.aboard && !onStone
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
    outside.trafficPressure=budget.pressure
    if (vehicle) vehicle.visibility(!flat,budget.pressure,lens||zoomed)
    if (flat) for (const p of outside.people) p.distant.visible = p.g.visible = false
    player.g.scale.setScalar(1 + overview * 2.7)
    if (!inside) map.update(x, z, (unbuilt || flat) ? yaw : 0, flat,vehicle.active)
    // Keep the selected person in the original field of view for a distant arcade interaction.
    const pair = ranged(balance.equipped) && player.action==='strike' ? null : reactions.partner
    if (vehicle.active&&!unbuilt) {
      const heading=vehicle.yaw
      if(vehicle.occupied?.wallEase)yaw=wallView(yaw,heading,dt)
      else yaw += Math.atan2(Math.sin(heading-yaw), Math.cos(heading-yaw)) * (1-Math.exp(-dt*(vehicle.coasting?4.7:8.7)))
      pitch = .4-vehicle.pitch
    }
    phase='camera'
    // Share pedestrian obstruction recovery on both maps. Keep Stockholm's
    // authored paired-interaction view and use its own elevated street mesh.
    const streetCamera=(stockActive?!pair:!!malmo)&&!inside&&!vehicle.active&&!roof.view&&!trip&&
      !high&&!player.swimming&&(!gesture.active||!!gesture.frame)&&!overview
    const walkingView=streetCamera&&!lens&&!inspect&&!gesture.active&&!seat.active&&!vendors.current&&
      !cartView&&!gear.riding&&!rail?.active&&!homes.inside&&!player.rooftop
    const manualView=input.cameraHeld||input.looking||input.orbiting||input.pinching||keys.has('ArrowLeft')||keys.has('ArrowRight')
    const goal = pair&&!streetCamera ? player.angle - Math.PI + 1.06 : yaw
    const delta = goal - displayYaw
    displayYaw +=
      Math.atan2(Math.sin(delta), Math.cos(delta)) * (gear.rappelling ? 1-Math.exp(-dt*7) : Math.min(1,dt*(pair?9:35)))
    // Let the player see both the handle and the basket. Use the existing
    // collision sweep for the boom and retain the actual steering heading.
    cartView+=((gear.riding?1:0)-cartView)*(1-Math.exp(-dt*9))
    if(cartView<.002||lens||vehicle.active||inside||overview||player.swimming)cartView=0
    const boomYaw=displayYaw+cartView*.51+(walkingView?streetRigView.pairedYaw(player,pair,displayYaw,dt,manualView):0)
    const cam = player.swimming
      ? orbit(player, displayYaw, Math.max(0.16, pitch), false, player.basin?[]:swimWalls, camera.aspect > 1, overview)
      : orbit(player, boomYaw, pair&&!streetCamera ? 0.24 : pitch+cartView*.16, inside, boxes, camera.aspect > 1, overview, streetCamera)
    const viewScale=follow(cam,player,displayYaw,vehicle,overview,boxes,
      stockActive?north.city.nav:groundMesh,stockActive?null:malmo?.nav,stockActive,dt)
    if(!inside&&!overview&&!lens&&(!vehicle.active||vehicle.aboard))
      vehicle.marina.protect(cam,vehicle.aboard?vehicle.occupied:null)
    outside.sky.position.set(cam.x, cam.y, cam.z)
    const aligning=!lens&&inspect>0&&!inside&&!vehicle.active&&!overview
    reticle.hidden=!lens&&!aligning
    reticle.classList.toggle('aligning',!!aligning)
    const scope=balance.equipped==='vista'
    reticle.classList.toggle('vista',scope&&!!lens)
    // At tall-roof distances the eight-pixel centre dot can completely
    // cover a pedestrian. Keep the wide acquisition view at modest zoom,
    // with an open centre and additional detail only at steep full scope.
    // Keep swipe travel independent of this extra optical magnification.
    const overhead=scope&&lens&&player.level>55
      ? T.MathUtils.smoothstep(player.level,55,180)*T.MathUtils.smoothstep(pitch,.62,1.32)*lens*lens
      : 0
    reticle.classList.toggle('overhead',overhead>.025)
    const factor=zoomScale()*viewScale*(1+1.25*overhead)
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
      // The walking radius keeps feet inboard of the edge. For steep
      // roof views, lean the eye over that margin. Both the reticle and
      // the shot use this same eye after the ordinary city camera sweep.
      const shell=homes.inside||high?.building&&homes.active.get(high.building.id)
      if(pitch>.68&&(high&&!high.balcony||shell?.plan.roof&&player.level>=shell.b.top-.1)){
        const lean=.4*T.MathUtils.smoothstep(pitch,.68,1.06)
        const dx=-Math.sin(boomYaw)*lean,dz=-Math.cos(boomYaw)*lean
        for(let i=1;i<=4;i++){
          const u=x+dx*i/4,v=z+dz*i/4
          if(shell?.opaque(u,v,cam.y,.075))break
          cam.x=u;cam.z=v
        }
      }
    }
    if(trip&&trip.mode==='lift'){
      cam.x=1.34;cam.z=2.5;cam.y=1.61+room.cabinHeight
      cam.pitch=-.055
    }
    camera.position.set(cam.x, cam.y, cam.z)
    camera.rotation.set(cam.pitch,boomYaw+(cam.driveYaw||0)-cartView*.065,0,'YXZ')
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
    // A fully engaged chase view already swept both the scene and district
    // surfaces from the cabin. A second foot-height ray could instantly
    // zoom into the roof after knocking over a sign.
    vendors.frame(camera,displayYaw,dt,!lens&&!overview&&!inspect&&!shot&&!gesture.active&&!vehicle.active&&!inside)
    const trainView=rail?.view(camera,displayYaw,pitch)
    const chase=!trainView&&!flat&&!trip&&!vehicle.active&&!roof.view&&!player.swimming&&!(scope&&lens)
    const buildingView=chase&&!inside&&!overview&&
      homes.protect(camera,dt,displayYaw,pair?.24:pitch,!!(lens||inspect),gear.moving||!!(vault.active&&player.crouch))
    const interiorView=trainView||buildingView
    const guard=!interiorView&&!inside&&!flat&&!trip&&!roof.view&&!player.swimming&&!vehicle.aboard&&
      !(vehicle.driving&&vehicle.blend===1&&!overview)
    if(guard)
      (stockActive?north.city.nav:groundMesh).protect(x,(player.level||0)+(vehicle.bus?2.36:1.41),z,camera.position,
        stockActive&&walkingView ? .48 : undefined)
    const platformGuard=!stockActive&&guard&&!vehicle.active&&rail?.protect(camera.position)
    const setBack=!stockActive&&guard&&
      malmo?.nav.protect(x,(player.level||0)+(vehicle.bus?2.36:1.41),z,camera.position,seat.furniture,walkingView ? .48 : .13)
    if(created.current&&!interiorView&&!trip&&!roof.view&&!flat)created.current.protect(player,camera.position)
    // A clipped exterior boom must not switch to first person on a
    // balcony or the frame the climb hands off to the roof controller.
    const climbing=!!(high||player.rooftop||gear.moving||hook.moving||walkLine||vault.active)
    // Avoid a cut through the head at street level. Retry short booms
    // using the same city, train, mesh and package guards as the main ray.
    const streetView=walkingView&&guard&&!climbing&&!(cam.y>player.level+3.9&&cam.pitch<-.9)
    if(streetView){
      streetRigView.frame(camera,player,pair,dt,(angle,probe)=>{
        const candidate=orbit(player,angle,pitch,false,boxes,camera.aspect>1,0,true)
        vehicle.marina.protect(candidate,null)
        probe.copy(candidate)
        if(stockActive)north.city.nav.protect(x,player.level+1.41,z,probe,.48)
        else{
          groundMesh.protect(x,player.level+1.41,z,probe)
          rail?.protect(probe)
          malmo.nav.protect(x,player.level+1.41,z,probe,null,.48)
        }
        created.current?.protect(player,probe)
      },manualView||!!interaction&&!pair)
    }else streetRigView.reset()
    const close=(camera.position.x-x)**2+(camera.position.z-z)**2
    if(chase&&!buildingView&&(inside||climbing&&close<1.38**2)){
      const opaque=inside?(u,v,h,r)=>Math.abs(u)>3.74-r||Math.abs(v)>2.72-r||
        boxes.some(b=>!b.broken&&(b.h??1.4)>h-r&&Math.abs(u-b.x)<b.w*.5+r&&Math.abs(v-b.z)<b.d*.5+r)
        :(u,v,h,r)=>stockActive?north.city.nav.solid(u-S,v-S,h+r,h-r,r):
          groundMesh.solid(u,v,h-r,r,false,2*r)||malmo?.nav.solid(u,v,h+r,h-r,r)
      nearRig.frame(camera,dt,player,displayYaw,pitch,opaque,!!(lens||inspect),climbing)
    }else nearRig.reset()
    if(chase&&(buildingView||climbing||inside))player.g.visible=true
    else if(!inside&&(trainView||stockActive||malmo)&&!vehicle.active&&Math.abs(camera.position.y-player.level-1.42)<.71&&
        close<(streetView ? .52 : (trainView||platformGuard||setBack||streetCamera&&!lens&&!inspect ? 1.31 : .56))**2)player.g.visible=false
    camera.updateMatrixWorld()
    foliageView(camera,player,vehicle,!inside&&!interiorView&&!trip&&!roof.view&&!climbing&&!flat&&!overview&&!lens&&!inspect&&!player.swimming&&!inspection)
    dispatch.update(dt,{alive:hp>0,hidden:!!(inside||homes.inside||rail?.active||trip||player.swimming),paused:!!(opening||flat||inspection)})
    vendors.guard.alert(dt,camera,lens,!!(hp&&vendors.current&&!inspect&&!flat&&!opening))
    if(!inside)drawPeople.prepare()
    gaze.update(player, displayYaw, cam.pitch, overview, dt)
    stall?.tick(dt,!inside&&!stockActive&&!flat,gaze)
    const shading=shade&&!player.action&&!gesture.active&&!vehicle.active&&!balance.equipped&&!dodge.alert&&!vault.active&&!falling&&!hook.moving&&!drains.moving
    gesture.shadeEyes(shading?T.MathUtils.smoothstep(shade,0,1):0,gaze.transform)
    if(!hp&&!falling)downPose(dt)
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
    const roomFloor=homes.inside?.plan.locate(player.x,player.z,player.level).zone
    sound.update(dt,{player,outside,vehicle,gesture,hook,drains,vault,lowerStep,falling,inside,trip,balance,hp,yaw:displayYaw,
      surface:roomFloor==='roof'?'roof':roomFloor==='stairs'?'stairs':roomFloor?'indoor':null,
      grounded:!dodge.rolling&&!seat.active&&!gear.riding&&!homes.inside?.falling&&!homes.inside?.live.car?.riding})
    markers.update(now,inspection||lens||overview>.44||!!inspect)
    compass.update(now,camera,vehicle.active,markers,vehicle.groundSpeed,dispatch,inside,locateBuilt)
    phase='focus'
    targets(dt)
    const ready=!!hp&&!opening&&!gesture.active&&!player.action&&!trip&&!falling&&!balance.picking&&
      (!vehicle.active||vehicle.driving&&!vehicle.coasting)
    const gestureState=input.gesture
    cue.frame(playTime,{drive:vehicle.driving||!!rail?.driving,car:vehicle.occupied,ready,zoom:canZoom()&&!lens,aim:canAim(),armed:ranged(balance.equipped),pinching:input.pinching,gesture:gestureState})
    if(playTime&&hp)observer.frame(playTime,player,cityKey(),vehicle,rail,inside||homes.inside,player.rooftop,
      gestureState,displayYaw,dispatch.heat.stars,hp,interaction,!!lens,zoomed,vault.active,!!games.active,!!vendors.current,
      Math.hypot(player.x-xBefore,player.z-zBefore),input.looking,balance.equipped,gear.firing,pitch)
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
    // Changing the backing buffer clears the picture, even when the CSS
    // size stays fixed. Resize immediately before painting the next frame.
    if(nextScale!==null&&!inspectSkip){
      scale=nextScale
      nextScale=null
      resize()
    }
    if(inspectSkip)player.g.updateMatrixWorld()
    else if(!inside&&created.peak>120)drawSkyline(drawPeople,renderer,outside,camera,created.peak)
    else drawPeople(renderer,inside ? room.scene : outside.scene, camera)
    if(pendingArchive&&!inspectSkip){
      const r=pendingArchive
      pendingArchive=null
      if(r.inside===inside&&ready)try{r.finish()}catch{}
    }
    if(track.capture){
      replayReady=ready
      try{track.capture(now,readReplayScene)}catch{} // Drop a failed sample, never a game frame.
    }
    tour?.afterDraw(!gesture.active&&!paused()&&!!hp)
    if (!rendered) {
      if(inspection){
        const asset=created.current
        // The active exterior is temporarily unset during room transitions.
        inspectAsset=asset
        const play=inspectionTools(asset,{player,camera,renderer,interiors:()=>homes.inspect(asset),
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
          status:()=>({inside,building:homes.status(),roof:!!high,phase:vehicle.phase,action:player.action,seat:!!seat.active,busy:!!gesture.active,
            primary:interaction?.primary?.label,alternate:interaction?.alternate?.label,
            id:creatorTarget?.o?.id||selectedProp?.object?.creatorId||doorway?.slot,edge:!limitNotice.hidden,
            direction:asset.street?.guide?.current?.mode||null,blocked:inspectReject?.reason||null,rejected:inspectReject?.at,support:high?.section?.()||null,
            feedback:el('toast').hidden?'':el('toast').textContent})})
        window.brDraftViews=draftViews(asset,{player,camera,renderer,drawPeople,outside,room,inside,play})
      }
      finishLoading()
      journey.ready()
      track.ready?.()
      observer.spawn(cityKey())
      visit.add('scene_ready')
      rendered = true
      // An isolated, one-shot QA start. No production query can trigger it.
      if(privatePlay&&location.search==='?try=knockout'&&!location.hash){
        hp=10;counters.reset(hp,balance)
        setTimeout(()=>{
          if(hp===10&&!paused())receiveHit({x:player.x+5,z:player.z,armsDealer:true},true,false,true)
        },1800)
      }
      afterStart()
      roadTest?.offer()
    }
    if(roadTest?.active){
      if(!hp||inside||stockActive||created.current&&!created.connected||!vehicle.driving)roadTest.relocate()
      else if(paused()||inspectSkip)roadTest.pause()
      else try{
        roadTest.frame(now,performance.now()-cpuStart,scale,canvas,renderer.info.render,vehicle,onUnbuiltStreet())
      }catch{roadTest.pause()}
    }
    if (!el('fps').hidden) trial.add(now, canvas, scale, renderer.info.render)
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
        nextScale = next
      }
      count = 0
      sample = now
    }
  }
}
start().catch((e) => {
  finishLoading()
  if(replayStage){
    window.brReplayStage={rendered:false,interpolated:false,show:()=> '3D renderer unavailable'}
    window.dispatchEvent(new Event('brReplayReady'))
    return
  }
  failedToPreview(e)
  track('error',{stage:'load',reason:'failed'})
  visit.add(acquired ? 'startup_failed_scene' : 'startup_failed_webgl')
  el('toast').textContent = '3D unavailable. Enable WebGL 2 and reload. ' + e.message
  console.error(e)
})

// A second thumb can release over a button without Chrome emitting a click.
// Treat a stationary, uncancelled release as activation and suppress its echo.
// Map, builder dialogs and their launchers use one native activation.
// A synthetic pointer-up click can replace the HUD before the browser
// targets its native click. On phones that tap also focused the newly
// exposed search field or activated a control on the next sheet.
// Action rows already dispatch on pointerup, including second-thumb taps.
// Calling click() here would repeat Fire (or the next action on that row).
const fastTouchButton = 'button:not(#trialStatus):not(#streetTrial button):not(#openStats):not(#actionHint button):not(#leaveCar):not(#globe):not(#buildMode):not(#buildProgress):not(#buildBadge):not(#creatorMap button):not(#previewMap button):not(#buildPanel button):not(#help):not(#guide button):not(#knockout button):not(#feedbackDialog button):not(#builderInfo button):not(#traceInvite button)'
if(!replayStage)bindFastTouch()
function bindFastTouch(){
  const presses = new Map()
  document.addEventListener('pointerdown', (e) => {
    const target = e.target.closest(fastTouchButton)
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
      if (e.pointerType === 'touch' && e.target.closest(fastTouchButton)) e.stopImmediatePropagation()
    },
    true,
  )
}
