// This synthetic suite exercises the local file: map and starter kit.
// Run the hosted pin-picker cases in tools/creator/browser.py as well.
// Exercise game state and touch handlers with real Three geometry and a synthetic DOM.
// This does not measure GPU rendering or load image pixels.
import assert from 'node:assert/strict'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import fs from 'node:fs'
import {createRequire} from 'node:module'
import {actionLabel,detectPlatform,inputContext,mapShortcut} from '../src/input-context.js'
{
 const laptop={platform:'Win32',userAgentData:{mobile:false,platform:'Windows'},maxTouchPoints:10}
 const tablet={platform:'MacIntel',userAgent:'Mozilla/5.0',maxTouchPoints:5}
 const phone={userAgent:'Android 15',userAgentData:{mobile:true}}
 assert.equal(detectPlatform(laptop),'desktop')
 assert.equal(detectPlatform(tablet),'mobile')
 assert.equal(detectPlatform({userAgentData:{mobile:false,platform:'Android'}}),'mobile')
 assert.equal(detectPlatform({}),'unknown')
 const hybrid=inputContext(laptop,true)
 assert.equal(hybrid.input,'unknown')
 assert(!hybrid.touch&&hybrid.observe('touch')&&hybrid.touch)
 assert(hybrid.observe('keyboard')&&!hybrid.touch&&!hybrid.observe('touch')&&hybrid.touch)
 assert.equal(hybrid.platform,'desktop')
 const external=inputContext(phone,false)
 assert(external.touch&&external.observe('mouse')&&!external.touch)
 assert.equal(external.platform,'mobile')
 assert.equal(actionLabel('Tap to ride · Double-tap to exit',false),'Click to ride · Double-click to exit')
 assert.equal(actionLabel('Tap to ride · Double-tap to exit',true),'Tap to ride · Double-tap to exit')
 assert(mapShortcut({code:'KeyM'}))
 for(const skip of [{code:'KeyK'},{isComposing:true},{repeat:true},{metaKey:true},{shiftKey:true},{altKey:true},{ctrlKey:true},
    {target:{tagName:'INPUT'}},{target:{tagName:'SELECT'}},{target:{isContentEditable:true}},{defaultPrevented:true}])
   assert(!mapShortcut({code:'KeyM',...skip}))
 console.log('PASS platform is independent of pointer capability and last input, M respects text entry and shortcuts')
}
const req=createRequire(process.cwd()+'/package.json')
const esbuild=req('esbuild')
{
 const {bake}=await import('../src/soundscape.js')
 const ctx={createBuffer:(c,n)=>{const a=new Float32Array(n);return {getChannelData:()=>a}}}
 const kinds=[...fs.readFileSync('src/soundscape.js','utf8').matchAll(/case '([^']+)':/g)].map(m=>m[1])
 assert(kinds.includes('murmur'))
 for(const kind of kinds){
   const data=bake(ctx,kind).getChannelData(0)
   assert(data.every(Number.isFinite)&&data.some(x=>x!==0),kind)
 }
 console.log('PASS all generated sounds, including fallback conversations')
}
globalThis.Path2D=class{moveTo(){}lineTo(){}closePath(){}}
const frames=[],els={},tracked=[]
function el(id){
 if(els[id])return els[id]
 const chain=new Proxy(()=>{}, {get(_,k){if(k==='length')return 0;if(k===Symbol.iterator)return [][Symbol.iterator].bind([]);if(k===Symbol.toPrimitive)return ()=>0;return chain},apply(){return chain}})
 const canvas={id,inert:false,offsetHeight:290,append(...args){this.children.push(...args)},replaceChildren(...args){this.children=args},width:390,height:844,firstElementChild:chain,style:chain,children:[chain,chain,chain],textContent:'',value:'100',dataset:{},hidden:!['view'].includes(id),classList:chain,open:false,querySelector:s=>el(s.startsWith('#')?s.slice(1):s),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:390,height:844,x:0,y:0,left:0,top:0}),click(){this.onclick?.({target:this,currentTarget:this,preventDefault(){}})},showModal(){this.open=true},close(){this.open=false}}
 if(id==='targetCorners')canvas.style={}
 if(id==='edgeOffer')canvas.firstElementChild={textContent:''}
 if(id==='legend'){canvas.children=[{},{},{}];canvas.firstElementChild=canvas.children[0]}
 const node=new Proxy(canvas,{get:(o,k)=>k in o?o[k]:chain})
 canvas.getContext=()=>new Proxy({canvas,node,getImageData(x,y,w,h){return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)}},createImageData(w,h){return this.getImageData(0,0,w,h)}},{get:(o,k)=>k in o?o[k]:chain})
 return els[id]=node
}
globalThis.window=globalThis
URL.createObjectURL=()=> 'blob:https://game.invalid/'+crypto.randomUUID();URL.revokeObjectURL=()=>{}
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:256,height:256,close(){}})
Object.assign(globalThis,{innerWidth:390,innerHeight:844,devicePixelRatio:1,location:new URL('https://game.invalid/?area=MMA-REACH-NEPTUNIGATAN-1'),Image:class{},history:{replaceState(){}},addEventListener(){},dispatchEvent(){},requestAnimationFrame:cb=>frames.push(cb),document:{head:el('head'),body:el('body'),documentElement:el('html'),createElement:n=>el(n+Math.random()),getElementById:el,addEventListener(){},querySelector:s=>el(s.slice(1)),querySelectorAll:()=>[],hidden:false},fetch:async(o,...args)=>String(o.url||o).startsWith('blob:')?new Response('dummy'):(tracked.push(args[0]?.body),Response.json({places:[],signed:false})),matchMedia:()=>el('media')})
{
 const {playHealth}=await import('../src/play-health.js')
 const signals=[],handlers={}
 const health=playHealth({addEventListener(k,f){handlers[k]=f}},'27.0.0',(...args)=>signals.push(args),{paused:()=>true})
 const t=performance.now()
 health.frame('street',t)
 for(let i=1;i<=200;i++){
   if(i%20===1)handlers.pointerdown({type:'pointerdown'})
   health.frame('street',t+i*50)
 }
 health.discover('hug');health.discover('hug')
 health.pause()
 health.frame('aim',t+40000)
 assert(!signals.some(([k])=>k==='health_gap'))
 health.frame('aim',t+43000)
 handlers.webglcontextlost({preventDefault(){}})
 handlers.webglcontextrestored()
 assert.equal(signals.filter(([k])=>k==='presence').length,2)
 assert.equal(signals.filter(([k])=>k==='found_hug').length,1)
 for(const k of ['health_gap','health_gpu','health_restored'])assert(signals.some(([key])=>key===k))
 console.log('PASS simulated frame gap, context loss and restoration, pause and discovery deduplication')
}
globalThis.FakeRenderer=class{
 shadowMap={};info={render:{},memory:{}};domElement=el('view')
 getContext(){return {isContextLost:()=>false}}
 getRenderTarget(){return null}
 setRenderTarget(){}setPixelRatio(){}setSize(){}
 readRenderTargetPixels(a,b,c,d,e,data){data.fill(125)}
 render(scene,camera){
   if(globalThis.forceDrawError){globalThis.forceDrawError=false;throw new RangeError('test draw failure')}
   globalThis.draws=(globalThis.draws||0)+1
   scene.updateMatrixWorld();camera.updateMatrixWorld();globalThis.scene=scene;globalThis.camera=camera}
 setAnimationLoop(f){globalThis.frame=f}
}
let source="import {offerSubmission} from './community.js';import {world as qaWorld} from './shared.js'\n"+fs.readFileSync('src/game.js','utf8').replace('new T.WebGLRenderer','new FakeRenderer').replace('renderer.setAnimationLoop((now)',"globalThis.qa={get interaction(){return interaction},pavements,get north(){return north},get stockActive(){return stockActive},camera,stockholmFloor,arriveStockholm,leaveStockholm,offerSubmission,qaWorld,dodge,input,gaze,aim(a){pitch=a},get armor(){return armor},mount(x,z){const level=groundMesh.roofAt(x,z,24)+.055;high={x,z,level,yaw:0,supports:(u,v)=>groundMesh.tread(u,v,level)!=null};player.rooftop=true;Object.assign(player,{x,z,level});hook.mount(high);displayYaw=yaw=0},lowerStep,get vista(){return hatchGear.item},seat,gesture,objects,get prop(){return selectedProp},drains,groundMesh,dog,dogWalker,get pet(){return pet},streetFX,get pipe(){return pipe},safeStep,keys,vault,reticle,hook,props,toys,vistaFX,reactions,balance,get near(){return near},get inspect(){return inspect},get lens(){return lens},player,outside,map,doors,vehicle,get roof(){return high},get trip(){return trip},get plan(){return sitePlan},get hp(){return hp},get member(){return editing},get inside(){return inside},get room(){return room},warp(x,z,angle){Object.assign(player,{x,z,angle:angle+Math.PI});displayYaw=yaw=angle},get pickup(){return pickup},get route(){return routeFocus},get target(){return doorway}};renderer.setAnimationLoop((now)").replace('await contributions({resolve:', 'await contributions(globalThis.publishHooks={resolve:').replace('start().catch','globalThis.started=start().catch')
const knockoutLink=process.env.VERIFY_KNOCKOUT==='link'
const testOwner=process.env.VERIFY_KNOCKOUT==='owner'
const knockoutRun=testOwner||knockoutLink||process.env.VERIFY_KNOCKOUT==='1'
if(knockoutRun){
  document.body.dataset.creatorPreview=''
  location.search=knockoutLink?'?try=knockout':'?utm_source=meta&utm_campaign=controls'
  if(testOwner)document.body.dataset.testMode='owner'
  // Only substitute the chart UI. Route the chosen pin to the real landing
  // callback, keeping the simulation, damage, dialogs and city loading intact.
  source=source.replace('globalThis.qa={','globalThis.qa={T,track,collapse,receiveHit,visitGround,dispatch,feedback,')
    .replace("if(classic){track('map');map.open(player.x,player.z,true)}", "if(classic){track('map');el('creatorMap').showModal()}")
  globalThis.localStorage={getItem:k=>k==='br.play-traces.1'?'yes':null,setItem(){}}
}
const burnout=process.env.VERIFY_BURNOUT==='1'
const wallRun=burnout||process.env.VERIFY_TRAVERSAL==='1'
if(wallRun){
  document.body.dataset.creatorPreview=''
  location.search='?drive=wall'
  source=source.replace('globalThis.qa={','globalThis.qa={homes,get board(){return board},')
    .replace('sound.update(dt,{player','sound.update(dt,globalThis.surfaceMix={player')
}
const ledgeRun=process.env.VERIFY_LEDGE==='1'
const turnRun=process.env.VERIFY_TURN==='1'
const rearRun=process.env.VERIFY_REAR==='1'
if(ledgeRun||rearRun||turnRun){
  document.body.dataset.creatorPreview=''
  location.search=turnRun?'?drive=turn':rearRun?'?drive=rear':'?drive=ledge'
  source=source.replace('globalThis.qa={','globalThis.qa={get board(){return board},')
}
const takeoverRun=process.env.VERIFY_TAKEOVER==='1'
const responseRun=process.env.VERIFY_RESPONSE==='1'
const chaseRun=process.env.VERIFY_CHASE==='1'
if(responseRun||chaseRun||takeoverRun){
  document.body.dataset.creatorPreview=''
  location.search=takeoverRun?'?try=takeover':chaseRun?'?try=chase':'?try=driver'
  source=source.replace('globalThis.qa={','globalThis.qa={T,dispatch,targets,reset,get board(){return board},')
}
const openingRun=process.env.VERIFY_OPENING==='1'
if(openingRun){
  location.search=''
  source=source.replace('globalThis.qa={','globalThis.qa={T,tour,actor,targets,')
}
const stationRun=process.env.VERIFY_STATION==='1'
if(stationRun){
  document.body.dataset.creatorPreview=''
  location.search='?try=hall'
  source=source.replace('globalThis.qa={','globalThis.qa={rail,move,get yaw(){return yaw},')
}
const gearRun=process.env.VERIFY_GEAR==='1'
if(gearRun)source=source.replace('globalThis.qa={','globalThis.qa={T,gear,homes,actor,pose,')
// Supply decoded textures in the synthetic DOM, which has no HTMLImageElement.
const images={name:'fixture-images',setup(ctx){
 // The legacy map is available only from a local file. Give its store a
 // local URL while keeping the existing fake HTTP origin for the GLB loader,
 // sharing and account tests. Never add a public query switch to the game.
 ctx.onLoad({filter:/creator\/store\.js$/},args=>({
   contents:"const location=new URL('file:///index.html'+globalThis.location.search)\n"+fs.readFileSync(args.path,'utf8'),loader:'js'
 }))
 ctx.onLoad({filter:/render-station\.js$/},args=>({contents:fs.readFileSync(args.path,'utf8').replace('await loader.loadAsync(url)','new T.Texture()'),loader:'js'}))
}}
const r=await esbuild.build({plugins:[images],stdin:{contents:source,resolveDir:process.cwd()+'/src'},bundle:true,format:'esm',write:false,loader:{'.md':'text','.gz':'binary','.zip':'binary','.webp':'dataurl','.svg':'dataurl'}})
const dir=fs.mkdtempSync(join(tmpdir(),'junction-test-'))
try{
 const path=join(dir,'headless.mjs')
 fs.writeFileSync(path,r.outputFiles[0].text)
 await import(path)
} finally {fs.rmSync(dir,{recursive:true,force:true})}
await globalThis.started
let now=performance.now()
function tick(n=2){for(let i=0;i<n;i++){now+=70;frames.splice(0).forEach(f=>f(now));frame(now)}}
tick()
if(knockoutRun){
  const {player,receiveHit,collapse,feedback,track,dispatch,visitGround,T}=qa
  if(testOwner){
    el('help').click()
    assert(el('guide').open&&el('journeyChoice').hidden&&!el('testStatus').hidden&&el('testUndo').hidden)
    assert(!track.enabled())
    el('localCheck').click()
    el('guide').close()
    assert(track.enabled())
    tick(20)
    el('help').click()
    assert.match(el('localResult').textContent,/events in this tab/)
    el('localCheck').click()
    assert(!track.enabled()&&!el('localResult').textContent)
    el('guide').close()
    for(let i=0;i<5;i++)receiveHit({x:player.x+5,z:player.z,armsDealer:true},true,false,true)
    tick(32)
    assert(feedback.open)
    el('knockoutRespawn').click()
    tick(1)
    assert.equal(qa.hp,100)
    assert(!tracked.some(s=>typeof s==='string'&&(s.includes('"schema":1')||s.includes('"step":"arrival"')||s.includes('"kind":"help"'))))
    console.log('PASS owner game, voluntary local check, reload-safe exclusion and knockout without reporting a journey')
    process.exit(0)
  }
  if(knockoutLink){
    assert(!track.enabled())
    assert.equal(qa.hp,10)
    await new Promise(resolve=>setTimeout(resolve,1900))
    tick(31)
    assert.equal(qa.hp,0)
    assert(player.g.visible&&player.ragdoll?.hip.y<.55&&feedback.open)
    el('knockoutRespawn').click()
    tick(3)
    assert.equal(qa.hp,100)
    assert(!collapse.active&&!feedback.open)
    console.log('PASS private ?try=knockout automatic fall, menu and return to normal play without a journey')
    process.exit(0)
  }
  assert(!track.enabled(),'V59 consent must never opt a browser into reconstructable replay')
  const shooter={x:player.x+5,z:player.z,armsDealer:true}
  function shot(){
    for(let i=0;i<5;i++)receiveHit(shooter,true,false,true)
    assert.equal(qa.hp,0)
    assert.equal(player.action,'down')
    assert(collapse.active&&player.ragdoll)
    assert(!feedback.open)
    tick(8)
    assert(player.g.visible&&player.ragdoll.age>.35)
    tick(20)
    assert(feedback.open&&el('knockout').open)
    assert(!el('toast').textContent.includes('Tap Reset'))
    const r=player.ragdoll
    assert(r.hip.y<.55&&r.chest.y<.7,'player fell')
    const pt=new T.Vector3(player.x+r.chest.x,player.g.position.y+r.chest.y,player.z+r.chest.z).project(camera)
    assert(Math.abs(pt.x)<.95&&pt.y>-.36&&pt.y<.98,'torso in exposed area '+pt.toArray())
    const prior=player.ragdoll.age
    window.onkeydown({code:'KeyW'})
    tick(10)
    assert.equal(player.ragdoll.age,prior)
    assert(!qa.keys.has('KeyW'))
    assert(!qa.input.button(qa.interaction,false))
  }
  shot()
  el('knockoutFeature').click()
  assert(feedback.writing&&el('feedbackDialog').open)
  el('feedbackText').value='Knockout flood test'
  el('feedbackText').oninput()
  await el('feedbackForm').onsubmit({preventDefault(){}})
  el('feedbackClose').click()
  assert(feedback.open&&!feedback.writing)
  const sent=tracked.find(b=>typeof b==='string'&&b.includes('Knockout flood test'))
  assert.equal(JSON.parse(sent).source,'knockout')
  let shared
  Object.defineProperty(navigator,'share',{configurable:true,value:async d=>{shared=d}})
  await el('knockoutShare').onclick()
  assert.equal(new URL(shared.url).searchParams.get('from'),'knockout')
  assert.equal(new URL(shared.url).searchParams.get('via'),'friend')
  assert(feedback.open)
  el('knockoutRespawn').click()
  tick(2)
  assert(qa.hp===100&&!player.ragdoll&&!collapse.active&&!feedback.open&&player.g.visible)
  assert.equal(dispatch.heat.stars,0)
  shot()
  el('knockoutCity').click()
  assert(el('creatorMap').open&&!feedback.open)
  el('creatorMap').close()
  tick(2)
  assert(feedback.open&&qa.hp===0)
  el('knockoutCity').click()
  const {stockholmStop}=await import('../src/stockholm/places.js')
  const loading=visitGround(...stockholmStop('STO-SERGELS-TORG').spawn)
  tick(3)
  assert(await loading)
  el('creatorMap').close()
  tick(3)
  assert(qa.stockActive&&qa.hp===100&&!collapse.active&&!feedback.open)
  await track.flush()
  const rows=tracked.filter(s=>typeof s==='string'&&s.includes('"schema":1')).map(s=>JSON.parse(s))
  assert(rows.length&&rows.every(p=>!p.detail&&!p.events.length&&!JSON.stringify(p).includes('Knockout flood test')))
  assert.equal(track.progress.counts.ko,2)
  assert.equal(track.progress.counts.respawn,1)
  assert.equal(track.progress.counts.change_city,2)
  assert.equal(track.progress.counts.share,1)
  assert.equal(track.progress.counts.returned,1)
  console.log('PASS fatal shots, prone framing, input freeze, private feedback, KO link and respawn, cancel map and spawn Stockholm')
  process.exit(0)
}
if(wallRun){
  const {vehicle,player,keys,homes}=qa
  tick(10)
  const car=qa.board
  assert.equal(car?.id,'car-13')
  assert(vehicle.enter());tick(40)
  if(burnout){
    const view=el('view'),heading=car.angle
    const thumb=clientY=>({pointerId:6,pointerType:'touch',clientX:89,clientY,timeStamp:performance.now()})
    view.onpointerdown(thumb(624));view.onpointermove(thumb(525))
    let spin=false,smoke=0,sparks=0
    for(let i=0;i<64;i++){
      tick(1)
      assert(!el('speed').hidden)
      assert.equal(el('speed').textContent,Math.round(vehicle.groundSpeed*3.6)+' km/h')
      spin||=car.wheelSlip>2&&Math.abs(car.speed)<.05
      smoke=Math.max(smoke,vehicle.stats.smoke)
      sparks=Math.max(sparks,vehicle.stats.sparks)
    }
    view.onpointerup(thumb(525))
    assert(spin&&smoke>=6&&sparks>0&&car.wear?.zones.front)
    assert(!car.wallDrive&&!car.wheelSlip&&vehicle.driving&&!car.totaled&&car.speed>8)
    assert(Math.abs(Math.cos(car.angle-heading))<.1)
    console.log('PASS Malmö, hold one thumb through frontal stop, wheelspin, smoke, parallel scrape and powered exit')
    process.exit(0)
  }
  // Release on impact. Holding power against the wall now drives out of the gap.
  keys.add('KeyW')
  for(let i=0;i<60&&!car.wear;i++)tick(1)
  keys.clear()
  vehicle.exit();tick(52)
  assert(!vehicle.active)
  assert.equal(globalThis.surfaceMix.surface,null)
  const building=homes.active.get('malmo:552874')
  assert(building?.panels.breaches.length,'driver made a real hole')
  const yaw=car.angle-Math.PI/2
  function enter(x,z,over){
    // Position at takeoff. From here use only normal forward input.
    qa.warp(x,z,yaw)
    tick(4)
    assert(!homes.inside)
    keys.add('KeyW')
    let up=false,low=false
    for(let i=0;i<68;i++){
      tick(1)
      up||=qa.roof?.car===car
      low||=player.crouch>.93
      if(homes.inside&&!player.crouch)break
    }
    keys.clear()
    assert.equal(globalThis.surfaceMix.surface,'indoor')
    assert.equal(up,over)
    assert(low&&homes.inside===building&&!qa.roof&&!player.crouch,'stand up on the far side')
  }
  enter(player.x,player.z,false)
  player.level=0
  enter(car.x-2.95*Math.cos(car.angle),car.z+2.95*Math.sin(car.angle),true)
  console.log('PASS Malmö drive, crash, exit, duck beside the car and climb over it into the same building')
  process.exit(0)
}
if(ledgeRun||rearRun||turnRun){
  const {vehicle,camera}=qa
  tick(8)
  const car=qa.board
  assert.equal(qa.interaction?.primary.id,'board')
  if(ledgeRun)assert.equal(car?.kind,'compact')
  else assert.equal(car?.id,'car-13')
  assert(qa.input.button(qa.interaction,false))
  tick(44);assert(vehicle.driving)
  const view=el('view')
  const thumb=clientY=>({pointerId:6,pointerType:'touch',clientX:83,clientY,timeStamp:performance.now()})
  if(turnRun){
    view.onpointerdown(thumb(570));view.onpointermove(thumb(633));tick(23)
    assert(car.speed< -6)
    view.onpointermove({...thumb(633),clientX:140});tick(5)
    assert(car.jTurn&&car.slide)
    view.onpointermove(thumb(495));tick(13)
    assert(vehicle.stats.marks>10)
    assert(!car.jTurn&&car.speed>5&&car.vx< -5&&Math.abs(car.angle-Math.PI)<.1)
    view.onpointerup(thumb(495))
    console.log('PASS Malmö reverse, hard right flick, immediate forward input and powered 180° exit')
    process.exit(0)
  }
  view.onpointerdown(thumb(624));view.onpointermove(thumb(525))
  if(rearRun){
    const parked=qa.outside.fleet.find(m=>m.id==='car-12')
    for(let i=0;i<200&&!parked.wear;i++)tick(1)
    view.onpointerup(thumb(525))
    assert(car.wear?.zones.front&&parked.wear?.zones.rear)
    assert(parked.vx>car.vx)
    console.log('PASS private Malmö rear-end start, touch acceleration, both panels dented and cars separating')
    process.exit(0)
  }
  let angle=car.angle,rotation=0,spun=false
  for(let i=0;i<200;i++){
    tick(1)
    const da=car.angle-angle
    rotation+=Math.atan2(Math.sin(da),Math.cos(da))
    angle=car.angle
    if(car.spinout){
      spun=true
      assert(el('leaveCar').hidden,'do not advertise an unavailable exit')
      assert(camera.position.z>car.z,'the camera follows the road through the spin')
    }
    else if(spun)break
  }
  assert(spun&&!car.spinout&&rotation<-1.9*Math.PI&&rotation>-2.1*Math.PI)
  assert(car.x<130&&vehicle.speed>5&&!car.totaled)
  const landed=car.z
  tick(10)
  assert(car.z<landed-2&&vehicle.driving&&!el('leaveCar').hidden)
  view.onpointerup(thumb(525))
  console.log('PASS parked compact, touch drive into Malmö projection, one clockwise turn, steady camera, continued drive')
  process.exit(0)
}
if(takeoverRun){
  tick(6)
  assert(qa.board?.kind==='patrol'&&qa.dispatch.heat.stars===2&&qa.interaction?.primary.id==='board')
  assert(qa.input.button(qa.interaction,false))
  tick(65)
  assert(qa.vehicle.driving&&qa.vehicle.occupied.takenPatrol)
  console.log('PASS takeover preview starts beside a boardable police car')
  process.exit(0)
}
if(chaseRun){
  const {balance,camera,dispatch,player,props,keys,input}=qa
  const view=el('view')
  const reset=()=>{el('reset').click();tick(6)}
  el('sense').value=100
  const send=(kind,id,x,y)=>view['onpointer'+kind]({pointerId:id,clientX:x,clientY:y,
    pointerType:'touch',timeStamp:now})
  // Sweep the view through a half-turn while arcing the movement thumb
  // the other way. At the end, pulling down runs toward the camera.
  function counterSteer(i){
    const a=Math.PI*i/16
    send('move',2,218+143*i/16,643)
    send('move',1,77-40*Math.sin(a),650-40*Math.cos(a))
  }
  assert.equal(balance.equipped,'pop')
  assert.equal(dispatch.heat.stars,3)
  tick(54)
  const startX=player.x,startZ=player.z
  send('down',1,77,650);send('move',1,77,610);tick(2)
  send('down',2,209,643)
  for(let i=1;i<=16;i++){
    counterSteer(i)
    tick(1)
  }
  send('up',2,361,643);tick(2)
  assert(player.x>startX+5&&Math.abs(player.z-startZ)<.08&&camera.position.x>player.x)
  assert(dispatch.units.some(u=>u.p&&u.p.x<player.x)&&input.orbiting)
  // Keep the new forward push still for the next half-turn. The real
  // character must change course with the view without another left event.
  const endX=player.x
  send('down',2,209,643)
  send('move',1,77,610);tick(3)
  const towardX=player.x
  assert(towardX<endX-.7)
  send('move',2,361,643);tick(3)
  assert(player.x>towardX+.7&&camera.position.x<player.x)
  send('up',2,361,643);send('up',1,77,610)
  console.log('PASS live pursuit, counter-steered straight run, held forward curves with the view')
  reset()
  qa.warp(-6,10,0)
  tick(5)
  dispatch.stage(2);tick(1)
  const patrol=dispatch.units.find(u=>u.kind==='patrol')
  assert(patrol)
  Object.assign(patrol,{x:player.x-3.1,z:player.z,angle:0,speed:14})
  let hit=false,down=false
  for(let i=0;i<78;i++){
    tick(1)
    if(player.action!=='knockdown'){if(hit)break;continue}
    hit=true
    down||=!!player.ragdoll?.driven
    assert.equal(qa.hp,10)
    assert(dispatch.recovering)
  }
  assert(hit&&down&&!player.action&&!player.ragdoll&&qa.hp===10&&dispatch.recovering)
  const rose={x:player.x,z:player.z}
  keys.add('KeyW');tick(5);keys.clear()
  assert(Math.hypot(player.x-rose.x,player.z-rose.z)>.4&&qa.hp===10)
  console.log('PASS patrol hit, full player fall and recovery at ten health, immediate movement')
  for(const interrupt of [true,false]){
    reset()
    qa.warp(-6,11.8,0)
    dispatch.stage(2);tick(1)
    const car=dispatch.units.find(u=>u.kind==='patrol')
    const body=car.mesh,parts=car.sections
    Object.assign(car,{x:player.x,z:player.z-1.85,angle:0,speed:0,path:null})
    tick(3)
    const {vehicle,outside}=qa
    assert(qa.board===car&&qa.interaction.primary.id==='board')
    assert(input.button(qa.interaction,false))
    tick(16)
    const driver=car.pilot
    assert(driver?.responseGuard&&driver.g.visible)
    assert(vehicle.occupied===car&&car.mesh===body&&!outside.responseVehicles.includes(car))
    assert(!parts.some(b=>outside.boxes.includes(b)))
    if(!interrupt){
      tick(54)
      assert(vehicle.driving&&vehicle.occupied===car&&!car.pilot)
      assert(dispatch.heat.stars>=2&&dispatch.units.some(u=>u.p===driver))
      assert.equal(outside.people.filter(p=>p===driver).length,1)
      const x=car.x
      keys.add('KeyW');tick(22);keys.clear()
      assert(car.x>x+.5&&car.mesh===body&&car.kind==='police')
      assert(vehicle.exit())
      tick(43)
      assert(!vehicle.active)
    }
    reset()
    assert(!outside.fleet.includes(car)&&!outside.people.includes(driver)&&!driver.g.visible)
    assert(!outside.boxes.some(b=>b.vehicle===car||b.responseUnit===car))
  }
  console.log('PASS armed patrol takeover, ejected officer, retained pursuit, driving, exit and mid-entry reset')
  reset()
  qa.warp(-6,11.8,0)
  assert(balance.restore({small:'pop',cash:0,karma:0},props.make))
  dispatch.stage(3);tick(29)
  const officers=dispatch.units.filter(u=>u.p).map(u=>u.p)
  assert(officers.length>=2)
  const [a,b]=officers
  send('down',1,77,650);send('move',1,77,610);tick(2)
  const runZ=player.z
  send('down',2,209,643)
  for(let i=1;i<=16;i++){
    counterSteer(i)
    if(i%2===0)tick(1)
  }
  assert(qa.camera.position.z<player.z&&player.z<runZ-2&&Math.cos(player.g.rotation.y)<-.98)
  // Place two real responders down a clear aisle. Look at the farther
  // one, then move the view just five pixels to the nearer one.
  // A civilian crosses this exact sight line at a variable time. Stage
  // a clear aisle for the two-officer test, then put the walkers back.
  const people=qa.outside.people,crossing=[]
  for(let i=people.length-1;i>=0;i--){
    const p=people[i]
    if(!p.responseGuard&&Math.abs(p.x-player.x)<3&&p.z>player.z&&p.z<player.z+18){
      crossing.push([i,p])
      people.splice(i,1)
    }
  }
  // Move both the actor and its route origin. Otherwise a responder
  // can keep following a detour or searching at its old spawn position.
  for(const [p,dx,dz] of [[a,0,7.7],[b,.94,5.6]]){
    const u=dispatch.units.find(u=>u.p===p)
    Object.assign(p,{x:player.x+dx,z:player.z+dz})
    Object.assign(u,{x:p.x,z:p.z,path:null,stuck:0,sight:true})
  }
  tick(2)
  const frame=el('targetCorners')
  const locked=p=>{
    assert.equal(qa.interaction.target,p)
    assert.equal(qa.interaction.primary.id,'attack')
    assert.equal(el('primaryName').textContent,'Fire')
    assert(!frame.hidden&&!el('primaryHint').hidden)
    const [l,t]=frame.style.transform.match(/-?\d+(?=px)/g).map(Number)
    const pt=camera.position.clone().set(p.x,p.level+1.2,p.z).project(camera)
    const x=(1+pt.x)*innerWidth/2,y=(1-pt.y)*innerHeight/2
    assert(l<x&&l+parseInt(frame.style.width)>x&&t<y&&t+parseInt(frame.style.height)>y,JSON.stringify({x,y,l,t,box:frame.style}))
    return frame.style.transform
  }
  assert(qa.near===a,'first pursuing officer is centred')
  const firstFrame=locked(a)
  send('move',2,356,643);send('move',1,72.6,689.8);tick(2)
  assert(qa.near===b,'small camera adjustment picks the second officer')
  assert.notEqual(locked(b),firstFrame)
  send('up',2,356,643);tick()
  assert(qa.interaction.target===b&&input.orbiting)
  const fireZ=player.z
  assert(input.button(qa.interaction,false));tick(4)
  assert(b.action==='fall'&&!a.action,'the selected officer alone was hit')
  assert(player.z<fireZ-.7&&player.pulse>0)
  send('up',1,72.6,689.8)
  for(const [i,p] of crossing.reverse())people.splice(i,0,p)
  balance.reset();tick(2)
  assert(frame.hidden&&!balance.equipped,'no target corners after putting the pistol away')
  reset()
  console.log('PASS counter-steer, bracket the selected officer, switch and fire one shot while running')
  process.exit(0)
}
if(responseRun){
  const {dispatch,vehicle,outside,player,input,props,balance,keys,T}=qa
  const settle=()=>new Promise(r=>setTimeout(r,290))
  const reset=()=>{el('reset').click();tick(6)}
  tick(6)
  assert(qa.board?.id==='car-13'&&balance.equipped==='puff')
  assert.equal(qa.interaction?.primary.id,'board')
  assert.equal(qa.interaction?.alternate?.id,'vehicleShot')
  const go=qa.board
  tap(0,innerWidth*.91,innerHeight*.44)
  await settle()
  assert.equal(vehicle.phase,'entering')
  tick(43)
  assert(vehicle.driving&&!player.heldArcade&&!dispatch.heat.stars)
  keys.add('KeyW');tick(43);keys.clear()
  assert(vehicle.speed>8)
  vehicle.exit();tick(52)
  assert(!vehicle.active&&player.heldArcade==='puff')
  reset()
  const at=new T.Vector3(go.x+.88*Math.cos(go.angle),1,go.z-.88*Math.sin(go.angle)).project(qa.camera)
  const press=t=>tap(t,(at.x+1)*innerWidth/2,(1-at.y)*innerHeight/2)
  press(0);press(128);await settle();tick(31)
  assert(!vehicle.active&&go.wrecked&&dispatch.heat.stars>=1&&dispatch.heat.stars<=2)
  assert(!el('wanted').hidden)
  reset()
  assert(!dispatch.heat.stars&&!dispatch.units.length&&el('wanted').hidden)
  console.log('PASS single tap armed boarding, holster and exit restore, double tap only fires, real incident and reset')
  for(const [slot,id] of [['small','pop'],['big','burst'],['big','puff'],['big','minigun'],['big','bow'],['big','hose']]){
    reset()
    assert(balance.restore({[slot]:id,cash:0,karma:0},props.make))
    tick(6)
    assert.equal(qa.interaction?.primary.id,'board',id)
    assert.equal(qa.interaction?.alternate?.id,'vehicleShot',id)
    assert(input.button(qa.interaction,false))
    assert.equal(vehicle.phase,'entering',id)
  }
  reset()
  const view=el('view')
  const touch=(pointerId,clientX)=>({pointerId,clientX,pointerType:'touch',clientY:550,timeStamp:performance.now()})
  view.onpointerdown(touch(10,233));view.onpointerdown(touch(11,279))
  view.onpointermove(touch(11,379))
  view.onpointerup(touch(11,379));view.onpointerup(touch(10,233));tick(4)
  assert(qa.lens>.8)
  assert.equal(qa.interaction.primary.id,'fire')
  assert.equal(qa.interaction.alternate?.id,'board')
  input.button(qa.interaction,true)
  assert(vehicle.active&&!qa.lens&&!go.wrecked)
  console.log('PASS all loadouts retain door access, deliberate scope keeps primary fire')
  reset()
  dispatch.stage(5)
  tick(95)
  const members=dispatch.units
  assert(members.some(u=>u.kind==='tank')&&members.some(u=>u.kind==='truck')&&members.some(u=>u.p?.armed.military))
  assert(outside.responseVehicles.every(u=>u.mesh.visible&&u.sections.every(b=>outside.boxes.includes(b)&&qa.pavements.includes(b))))
  tick(88)
  assert(members.some(u=>u.kind==='truck'&&u.volley>=3)&&members.some(u=>u.kind==='tank'&&u.volley>0))
  const tank=members.find(u=>u.kind==='tank')
  assert(qa.toys.impact('puff',tank))
  tick(36)
  assert(tank.damage>0)
  reset()
  assert(!outside.people.some(p=>p.responseGuard)&&!outside.boxes.some(b=>b.responseUnit)&&!qa.pavements.some(b=>b.responseUnit))
  console.log('PASS Malmö full response with aiming, mounted bursts, player counterfire and complete cleanup')
  process.exit(0)
}
if(openingRun){
 const {player,tour,camera,T,vehicle}=qa
 const walk=n=>{
   window.onkeydown({code:'KeyW'})
   tick(n)
   window.onkeyup({code:'KeyW'})
 }
 const touch=(o,y)=>{
   const q=new T.Vector3(o.x,y,o.z).project(camera)
   assert(Math.abs(q.x)<1&&Math.abs(q.y)<1)
   tap(0,(q.x+1)*innerWidth/2,(1-q.y)*innerHeight/2)
 }
 const start=[player.x,player.z]
 assert(!qa.interaction&&tour.car.locked&&!tour.keys.base.visible)
 walk(23)
 assert.equal(qa.near,tour.guests[1])
 assert.equal(qa.interaction.primary.id,'hug')
 assert.equal(qa.interaction.alternate.id,'attack')
 walk(6)
 assert.equal(qa.interaction.target.object,tour.lamp)
 assert.equal(qa.interaction.alternate.id,'slam')
 walk(29)
 assert.equal(qa.near,tour.guests[0])
 assert(Math.abs(player.z-start[1])<.01&&player.x-start[0]>10)
 window.onkeydown({code:'KeyH'});window.onkeyup({code:'KeyH'})
 tick(40)
 assert.equal(qa.interaction.primary.id,'malmo-keys')
 assert(tour.car.locked&&tour.keys.base.visible)
 touch(tour.keys,.57);tick(3)
 assert(!tour.car.locked&&!tour.keys.base.visible)
 assert.equal(qa.interaction.primary.id,'board')
 touch(tour.car,1.12);tick(44)
 assert(vehicle.driving&&vehicle.occupied===tour.car)
 // Use the real chassis, world and obstacle solver at total-loss speed.
 const car=tour.car
 const home={x:car.x,z:car.z,angle:car.angle}
 const {boxes}=qa.outside
 const obstacle=(d,h)=>({x:home.x+d*Math.cos(home.angle),z:home.z-d*Math.sin(home.angle),w:.2,d:3,h})
 const barrier=obstacle(2.46,1.25)
 boxes.push(barrier)
 function impact(){
   Object.assign(car,home,{speed:38,vx:38*Math.cos(home.angle),vz:-38*Math.sin(home.angle)})
   vehicle.update(1/90,0,1)
 }
 function fly(direction){
   impact()
   assert.equal(car.stunt?.direction,direction,JSON.stringify([home,car.x,car.z,car.speed,car.stunt]))
   for(let i=0;i<172;i++)vehicle.update(1/90,0,0)
   assert(!car.stunt&&!car.totaled&&!car.tumble&&vehicle.driving)
   assert((car.x-home.x)*direction>1.8)
   assert.equal(vehicle.stats.dents,0)
 }
 fly(1)
 barrier.h=12
 fly(-1)
 const behind=obstacle(-2.51,12)
 boxes.push(behind)
 impact()
 assert(!car.stunt&&car.totaled,'wall on each side must reach the crash solver')
 boxes.splice(boxes.indexOf(behind),1)
 boxes.splice(boxes.indexOf(barrier),1)
 console.log('PASS Roadster at 38 m/s over barrier, backward from tall wall, trapped crash')
 el('reset').click();tick(3)
 assert.deepEqual([player.x,player.z],start)
 assert(!qa.interaction&&tour.car.locked&&!tour.keys.base.visible)
 const pedestrian=qa.actor(qa.outside.scene,4,player.x+1,player.z,Math.PI)
 pedestrian.additional=true
 qa.outside.people.push(pedestrian)
 assert(qa.reactions.start(pedestrian,false))
 tick(3)
 assert(!qa.props.items.some(i=>i.owner===pedestrian))
 tick(15)
 const loose=qa.props.items.filter(i=>i.owner===pedestrian)
 assert.equal(loose.length,1)
 assert.equal(loose[0].state,'ground')
 assert(loose[0].mesh.visible)
 assert.equal(qa.pickup,loose[0])
 assert.equal(qa.interaction.primary.id,'take')
 const prior=qa.balance.cash
 touch(qa.pickup,.12);await new Promise(r=>setTimeout(r,300));tick(18)
 assert.equal(loose[0].state,loose[0].id==='wallet'?'spent':'taken')
 if(loose[0].id==='wallet')assert.equal(qa.balance.cash,prior+5)
 else assert.equal(qa.balance.equipped,loose[0].id)
 console.log('PASS late arrival, real punch contact and tap to take',loose[0].id)
 qa.outside.people.splice(qa.outside.people.indexOf(pedestrian),1)
 pedestrian.g.visible=false
 el('reset').click();tick(4)
 const {props,balance}=qa
 const aimAt=(x,y,z)=>{
   camera.lookAt(x,y,z);camera.updateMatrixWorld();qa.targets(0)
 }
 const remove=props.place({id:'shotgun',x:player.x+1.1,z:player.z,key:'step'})
 const leave=props.place({id:'minigun',x:player.x+1.8,z:player.z,key:'swap'})
 tick(3)
 assert(!balance.equipped)
 walk(10)
 assert.equal(balance.equipped,'shotgun')
 assert(!balance.picking)
 const swap=props.items.find(i=>i.source==='find:swap')
 assert.equal(swap.state,'ground')
 aimAt(swap.x,swap.mesh.position.y,swap.z)
 assert(qa.pickup===swap&&qa.interaction.primary.label.startsWith('Swap'))
 window.onkeydown({code:'KeyZ'});window.onkeyup({code:'KeyZ'})
 qa.targets(0)
 assert(qa.lens&&qa.interaction.target===swap&&qa.interaction.primary.id==='fire'&&qa.interaction.alternate.id==='take')
 assert(qa.input.button(qa.interaction,true));tick(16)
 assert.equal(balance.equipped,'minigun')
 remove();leave()
 console.log('PASS walk-through empty slot, explicit swap only when full')
 el('reset').click();tick(4);walk(23)
 const bystander=tour.guests[1]
 const wallet=props.drop(pedestrian,false,true)
 assert.equal(wallet.id,'wallet')
 Object.assign(wallet,{x:player.x+2.15,z:player.z,level:player.level})
 tick(7)
 aimAt(bystander.x,1.26,bystander.z)
 assert(qa.near===bystander)
 aimAt(wallet.x,wallet.mesh.position.y,wallet.z)
 assert(qa.pickup===wallet&&!qa.near&&!qa.interaction.alternate)
 bystander.angry=true;bystander.action='run'
 aimAt(bystander.x,1.26,bystander.z)
 assert(qa.near===bystander)
 aimAt(wallet.x,wallet.mesh.position.y,wallet.z)
 assert(qa.pickup===wallet&&!qa.near)
 bystander.angry=false;bystander.action=null
 const cash=balance.cash
 walk(11)
 assert.equal(balance.cash,cash+5,JSON.stringify([player.x,player.z,wallet.x,wallet.z,wallet.state]))
 assert(!balance.picking)
 tick(4)
 assert.equal(balance.cash,cash+5)
 console.log('PASS camera from pedestrian to wallet at 2.15 m, pursuit override and one walk-over credit')
 el('reset').click();tick(4);walk(58)
 window.onkeydown({code:'KeyH'});window.onkeyup({code:'KeyH'});tick(40)
 assert(tour.car.locked&&tour.keys.base.visible)
 qa.warp(tour.keys.x-.72,tour.keys.z,-Math.PI/2)
 walk(2)
 assert(!tour.car.locked&&!tour.keys.base.visible)
 console.log('PASS walk over keys without tapping')
 console.log('PASS Malmö sidewalk, empty start, guest and pole, second guest, keys, drive and reset')
 process.exit(0)
}
if(stationRun){
 const {verifyStation}=await import('./station-input.mjs')
 await verifyStation({qa,el,tick,tap})
 process.exit(0)
}
if(gearRun){
 const {verifyGear}=await import('./gear-input.mjs')
 await verifyGear({qa,el,tick,tap})
 process.exit(0)
}
console.log('started',qa.player.x,qa.player.z,el('street').textContent,qa.outside.people.length,qa.doors.length)
assert.equal(el('street').textContent,'Neptunigatan')
assert(qa.outside.people.length>=20)
{
 const {x,z,angle}=qa.player
 const noMove=()=>{
   assert.equal(qa.player.x,x)
   assert.equal(qa.player.z,z)
   assert(!el('walkHint').hidden)
   assert(!tracked.some(s=>s?.includes('"first_move"')))
 }
 noMove()
 window.onkeydown({code:'KeyW'})
 noMove()
 // Give the real collision resolver an impassable local box for this tick.
 const obstacle={x,z,w:4,d:4,h:5}
 qa.pavements.push(obstacle)
 tick()
 assert.equal(qa.pavements.pop(),obstacle)
 noMove()
 window.onkeydown({code:'KeyS'})
 tick()
 noMove()
 window.onkeyup({code:'KeyS'})
 tick()
 window.onkeyup({code:'KeyW'})
 assert(Math.hypot(qa.player.x-x,qa.player.z-z)>.0001)
 assert(el('walkHint').hidden)
 assert.equal(tracked.filter(s=>s?.includes('"first_move"')).length,1)
 Object.assign(qa.player,{x,z,angle})
 console.log('PASS keydown, a blocked step and opposing keys preserve WASD. A real step dismisses once')
}
let meshes=0
qa.outside.scene.traverse(o=>{
 if(o.isMesh){meshes++;assert(o.matrixWorld.elements.every(Number.isFinite))}
})
assert(meshes>100)
{
 const count=globalThis.draws,report=console.error
 globalThis.forceDrawError=true
 try{
   console.error=(...args)=>{if(args[0]!=='Game frame')report(...args)}
   tick(1)
 }finally{console.error=report}
 assert(!globalThis.forceDrawError)
 tick(2)
 assert(globalThis.draws>count)
 assert(tracked.some(t=>t?.includes('health_frame')&&t.includes('draw.RangeError')))
 console.log('PASS isolated frame error reported and recovered')
}
let invitation
navigator.share=async data=>{invitation=data}
await el('shareHere').onclick({currentTarget:el('shareHere')})
assert.equal(new URL(invitation.url).searchParams.get('area'),'MMA-REACH-NEPTUNIGATAN-1')
assert(tracked.some(t=>t?.includes('invite_guide'))&&tracked.some(t=>t?.includes('shared')))
window.onkeydown({code:'KeyM',preventDefault(){}})
assert(!el('picker').hidden)
await qa.map.open.resolve('MMA-RUNDELEN')
tick()
assert.equal(el('legend').children[0].textContent,'Play here')
assert.equal(el('legend').children[1].textContent,'Build here')
function checkExpand(city){
 assert(!el('expandMap').hidden&&!el('expandMap').disabled&&el('plots').hidden)
 el('expandMap').click()
 assert(!el('plots').hidden&&el('plotIntro').textContent.includes(city))
 const choices=el('plotList').children
 assert(choices.length&&choices.length<=3)
 choices[0].click();tick()
 assert(el('plots').hidden&&el('spawn').hidden&&!el('providers').hidden)
 assert.equal(el('areaType').textContent,'Buildable area · '+city)
 el('unitClose').click();tick(2)
 console.log('PASS Expand the map hands off to existing builder',city)
}
checkExpand('Malmö')
function pickArea(x,y){
 const e={clientX:x,clientY:y,pointerId:500,button:0}
 el('plan').onpointerdown(e)
 el('plan').onpointerup(e)
 tick(2)
}
pickArea(195,422)
console.log('origin card',el('areaLabel').textContent,el('areaType').textContent,el('builderCredit').textContent)
assert(!el('spawn').hidden&&el('builderCredit').textContent.startsWith('Built by '))
el('unitClose').click();tick(2)
el('findMap').click()
const results=el('suggestions').children
const london=results.find(b=>b.textContent==='London · United Kingdom')
assert(london&&!results.some(b=>/Athens|Abu Dhabi/.test(b.textContent)))
const stockholm=results.find(b=>b.textContent==='Stockholm · Sweden')
assert(stockholm)
stockholm.click();tick()
checkExpand('Stockholm')
el('expandMap').click()
assert(!el('generateAreas').hidden)
el('generateAreas').click();tick()
assert.match(el('availability').textContent,/^Added [1-9]/)
assert(!el('plots').hidden&&el('plotList').children.length)
el('closePlots').click()
assert(el('plots').hidden)
console.log('Stockholm',el('availability').textContent)
el('findMap').click()
london.click();tick()
pickArea(195,422)
console.log('London card',el('areaLabel').textContent,el('areaType').textContent)
assert(!el('providers').hidden&&!el('unitIntro').hidden&&el('spawn').hidden&&el('builderCredit').hidden)
el('unitClose').click();tick(2)
qa.qaWorld.places.push({id:'W-LON-0',label:'Fore Street Avenue',handle:'Ava',status:'unverified'})
tick(2)
pickArea(195,422)
assert(!el('spawn').hidden&&el('builderCredit').textContent==='Built by @Ava'&&el('areaType').textContent.includes('Unverified'))
qa.qaWorld.places.pop()
el('unitClose').click()
el('resume').click()
tick()
const toDoor=name=>{
 const d=qa.doors.find(d=>d.label===name)
 qa.warp(d.x+1.85*d.nx,d.z+1.85*d.nz,Math.atan2(d.nx,d.nz))
 tick(7)
 console.log('door',qa.target?.label,qa.interaction?.primary.label)
 assert.equal(qa.target?.label,name)
 tap();tap(125);assert(el('editor').open);el('try').click();tick(3)
 assert(qa.inside)
 console.log('interior',qa.inside,qa.plan?.level,el('error').textContent)
}
// Tap the camera ray unless a case explicitly targets a projected object.
function tap(t=0,clientX=innerWidth/2,clientY=innerHeight/2){
 const e={pointerId:1,pointerType:'touch',clientX,clientY,timeStamp:now+t}
 el('view').onpointerdown(e)
 el('view').onpointerup({...e,timeStamp:e.timeStamp+32})
}
const {player,outside,toys,reactions,vistaFX}=qa
{
 const {outline}=await import('../src/focus.js')
 const {Scene}=await import('three')
 const select=outline(new Scene())
 const models=outside.people.filter(p=>p.head)
 for(const p of models){
   const far=p.far
   p.detail(true)
   const face=p.head.children.find(o=>o.isMesh)
   select(p.body)
   p.detail(false)
   select(null)
   assert(face.material.map&&face.geometry.attributes.uv,'selection must not strip the portrait on approach')
   assert(face.geometry.attributes.position.count>=64*27,'detailed head required on the near rig')
   for(const blink of [true,false]){
     p.head.blink(.8,blink)
     assert(face.geometry.attributes.uv.array.every(v=>Number.isFinite(v)&&v>=0&&v<=1))
   }
   select(p.body);p.detail(true);select(p.body);select(null)
   assert(!face.material.map,'return to low detail')
   p.detail(true,'portrait')
   const middle=face.geometry
   assert(face.material.map&&middle.attributes.uv,'keep the same portrait at street distance')
   assert(middle.index.array.every(v=>v>=0&&v<middle.attributes.position.count))
   p.detail(false)
   assert(middle.index.count<face.geometry.index.count)
   assert.equal(middle.attributes.position,face.geometry.attributes.position)
   p.detail(far)
 }
 console.log('PASS near/far outline, texture and blink transitions on',models.length,'characters')
}
{
 const door=qa.doors.filter(d=>d.label==='Ebbas hus').at(-1)
 const pipe=qa.drains.list.at(-1)
 const x=door.x+door.nx*1.25,z=door.z+door.nz*1.25
 const pan=(x,t)=>({pointerId:606,pointerType:'touch',clientX:x,clientY:490,timeStamp:now+t})
 el('view').onpointerdown(pan(300,0))
 el('view').onpointermove(pan(317,130))
 tick();assert(qa.reticle.hidden,'unzoomed pan should leave the view clear')
 el('view').onpointerup(pan(317,204))
 tick(2) // Let the released camera stick settle before moving to the test location.
 assert(qa.input.precise)
 for(const focus of [door,pipe,door]){
   qa.warp(x,z,Math.atan2(x-focus.x,z-focus.z));tick(5)
   assert.equal(qa.target===door,focus===door)
   assert.equal(!!qa.pipe,focus===pipe)
   assert.equal(outside.scene.getObjectByName('Entry frame').visible,focus===door)
 }
 el('reset').click();tick(3)
 console.log('PASS precise pan, same-position Ebba door and adjacent pipe selection')
}
{
 const p=outside.people[0],pole=outside.boxes.find(b=>b.kind==='sign')
 const walker=p.walker
 const x=pole.x-1.6,z=pole.z
 document.documentElement.requestFullscreen=async()=>{document.fullscreenElement=document.documentElement}
 document.exitFullscreen=async()=>{document.fullscreenElement=null}
 for(const [w,h] of [[844,390],[390,844]]){
   globalThis.innerWidth=w;globalThis.innerHeight=h
   await el('fullscreen').onclick()
   assert.equal(!!document.fullscreenElement,w>h)
   for(const a of [0,.9,0]){
     qa.warp(x,z,Math.atan2(-1.6,-a))
     for(let j=0;j<4;j++){
       Object.assign(p,{x:pole.x,z:pole.z+.9,level:0,walker:false,action:null})
       tick(1)
     }
     assert.equal(qa.near===p,!!a)
     assert.equal(qa.prop?.object===pole,!a)
   }
 }
 p.walker=walker
 el('reset').click();tick(3)
 console.log('PASS fullscreen API mock and pole/person targeting in portrait and landscape')
}
assert.equal(outside.boxes.filter(b=>b.stockProp).length,15)
{
 const lamp=outside.boxes.find(b=>b.kind==='lamp'&&!b.stockProp&&b.parts?.some(q=>q.head))
 const v=(x,y,z)=>player.g.position.clone().set(x,y,z)
 const {Raycaster}=await import('three')
 const cast=new Raycaster(v(lamp.x-1,1.3,lamp.z),v(1,0,0),0,1.4)
 const before=cast.intersectObject(outside.block)[0]
 const part=lamp.parts.find(q=>q.attr===before?.object.geometry.attributes.position&&
   before.face.a>=q.offset&&before.face.a<q.offset+q.src.length/3)
 assert(part&&!part.head)
 const original=part.attr,originalArray=original.array.slice(),lo=part.offset*3,hi=lo+part.src.length
 assert(toys.spark('pop',cast.ray.origin,cast.ray.direction,1.4))
 assert.equal(toys.result,'prop')
 assert.notEqual(part.attr,original)
 assert(!lamp.broken,'a shallow cut must not remove the whole collision')
 assert.deepEqual(original.array.subarray(0,lo),originalArray.subarray(0,lo))
 assert.deepEqual(original.array.subarray(hi),originalArray.subarray(hi))
 tick(2)
 const next=cast.intersectObject(outside.block)[0]
 assert(!next||next.distance>before.distance+.015,'the pole surface must recede')
 el('reset').click();tick(3)
 assert.equal(part.attr,original)
 assert.deepEqual(original.array,originalArray)
 assert(Math.abs(cast.intersectObject(outside.block)[0].distance-before.distance)<1e-5)
 console.log('PASS local pole recess, shared batch isolation and reset')
 assert(toys.spark('pop',v(lamp.x-1,4.23,lamp.z),v(1,0,0),30))
 assert.equal(toys.result,'glass')
 for(const part of lamp.parts)assert.equal(!!part.disabled,!!part.head)
 el('reset').click();tick(3)
 assert(!lamp.parts.some(p=>p.disabled))
 const signal=outside.boxes.find(b=>b.stockProp&&b.kind==='lamp')
 const a=signal.faceYaw,d=v(Math.cos(a),0,-Math.sin(a))
 assert(toys.spark('pop',v(signal.x,signal.h-.46,signal.z).addScaledVector(d,.65),d.negate(),30))
 assert.equal(toys.result,'glass')
 assert(signal.parts[4].disabled&&!signal.parts[3].disabled&&!signal.parts[5].disabled&&!signal.parts[0].disabled)
 el('reset').click();tick(3)
 assert(!signal.parts.some(p=>p.disabled))
 console.log('PASS lamp head, isolated amber lens and reset')
}
assert(qa.drains.list.length>=2)
const once=async()=>{tap();await new Promise(r=>setTimeout(r,290))}
{
 // The same full-height leaf must win even as the nearest actor changes.
 const d=qa.doors[0],npc=outside.people[0],view=el('view')
 const saved={x:npc.x,z:npc.z,walker:npc.walker,level:npc.level,action:npc.action,bump:npc.bump}
 const project=(x,y,z)=>{
   const q=qa.camera.position.clone().set(x,y,z).project(qa.camera)
   return [(1+q.x)*innerWidth/2,(1-q.y)*innerHeight/2]
 }
 const mouse=(button,x,y)=>({pointerId:5,pointerType:'mouse',button,clientX:x,clientY:y,timeStamp:now})
 const context=e=>{
   let consumed=false
   view.oncontextmenu({...e,preventDefault(){consumed=true}})
   return consumed
 }
 const press=e=>{
   view.onpointerdown(e)
   view.onpointerup({...e,timeStamp:e.timeStamp+35})
 }
 const present=()=>{
   qa.warp(d.x,d.z+2.17,0)
   tick(5)
   const xy=project(d.x,d.sill+d.height*.60,d.z)
   view.onpointermove(mouse(-1,...xy))
   for(let j=0;j<=12;j++){
     Object.assign(npc,{x:d.x+.24+2.5*(1-j/12),z:d.z+1.23,level:0,walker:false,bump:0,action:null})
     tick(1)
     assert(qa.target===d&&qa.interaction?.target===d&&qa.near===null,'door must retain focus at step '+j)
     assert(outside.scene.getObjectByName('Entry frame').visible&&!npc.body.getObjectByName('Focus contour'))
   }
   assert(Math.hypot(npc.x-player.x,npc.z-player.z)<Math.hypot(player.x-d.x,player.z-d.z))
   assert.equal(el('primaryName').textContent,'Open door')
   assert.equal(el('alternateName').textContent,'Edit room')
   return xy
 }
 const primary=el('try').onclick
 let entered=0
 el('try').onclick=(...args)=>{entered++;return primary(...args)}
 let xy=present()
 tap(0,...xy);assert.equal(entered,0)
 await new Promise(resolve=>setTimeout(resolve,300))
 assert(qa.inside&&entered===1&&!el('editor').open)
 el('exit').click();tick(3)
 xy=present()
 tap(0,...xy);tap(100,...xy)
 assert(el('editor').open&&!qa.inside)
 await new Promise(resolve=>setTimeout(resolve,300))
 assert.equal(entered,1)
 el('editor').close();tick(2)
 xy=present()
 const secondary=mouse(2,...xy)
 view.onpointerdown(secondary);assert(context(secondary))
 view.onpointerup({...secondary,timeStamp:now+28})
 assert(el('editor').open&&!qa.inside)
 assert(!context(mouse(2,...xy)),'leave room editor context menu native')
 el('editor').close();tick(3)
 xy=present()
 press(mouse(0,...xy))
 assert(qa.inside&&!el('editor').open)
 el('exit').click();tick(3)
 el('try').onclick=primary
 Object.assign(npc,saved)
 el('reset').click();tick(3)
 console.log('PASS door vs approaching actor, one contour, one touch entry, double only edits, left enters, right edits, native menu in editor')
}
{
 const d=qa.doors.filter(d=>d.label==='Ebbas hus').at(-1)
 const pipe=qa.drains.list.at(-1)
 const x=d.x+d.nx*1.25,z=d.z+d.nz*1.25
 qa.warp(x,z,Math.atan2(x-pipe.x,z-pipe.z));tick(6)
 assert(qa.pipe===pipe)
 const project=(o,y)=>{
   const q=qa.camera.position.clone().set(o.x,y,o.z).project(qa.camera)
   return [(1+q.x)*innerWidth/2,(1-q.y)*innerHeight/2]
 }
 const onPipe=project(pipe,1.3),onDoor=project(d,d.sill+d.height*.5)
 assert([...onPipe,...onDoor].every((n,i)=>n>0&&n<(i%2?innerHeight:innerWidth)))
 tap(0,...onPipe)
 assert(qa.interaction?.target===pipe)
 tap(110,...onDoor)
 assert(qa.interaction?.target===d&&!qa.gesture.active&&!el('editor').open)
 await new Promise(resolve=>setTimeout(resolve,300))
 assert(qa.inside&&!el('editor').open&&!qa.drains.moving)
 el('exit').click();tick(3)
 el('reset').click();tick(3)
 console.log('PASS direct taps on adjacent drainpipe then door do not combine or climb')
}
{
 qa.warp(154.43,-3.48,0);tick(18)
 // This legacy builder parcel is now on a continuous, playable street.
 // No forced overview or return arrow. Its original selector must still open.
 assert(el('edgeOffer').hidden&&el('returnArrow').hidden&&el('playLimit').hidden)
 el('globe').click();tick(2)
 pickArea(195,422);await Promise.resolve();tick(2)
 assert.equal(el('areaLabel').textContent,'Norra Vallgatan')
 assert(!el('providers').hidden&&!el('unitIntro').hidden&&el('spawn').hidden)
 el('unitClose').click();el('resume').click();el('reset').click();tick(12)
 console.log('PASS Norra Vallgatan is walkable with its existing map selection and three-step builder')
}
// Keep the isolated straight on open ground. The old x=300 test point now lies in the added city.
const {parkBus}=await import(process.cwd()+'/src/transit.js')
{
 const {outside,vehicle:driver,player}=qa
 const bus=outside.fleet.find(m=>m.bus),car=outside.fleet.find(m=>!m.bus&&!m.bike)
 for(const heavy of [true,false,'wreck']){
  const v=heavy?bus:car,o=heavy?car:bus
  Object.assign(v,{x:345,z:500,angle:0})
  Object.assign(o,{x:356.1,z:500,angle:0})
  Object.assign(car.wall,{x:car.x,z:500,w:4.5,d:1.93})
  bus.bend=0;parkBus(bus)
  if(heavy==='wreck')assert(qa.toys.crash(car))
  qa.warp(heavy?347.81:345,heavy?497.69:501.7,0)
  assert(driver.choose(true)===v&&driver.enter())
  for(let i=0;i<43;i++)driver.update(.016,0,0)
  assert(driver.phase==='entering'&&v.mesh.getObjectByName(v.bus?'Sliding bus doors':'Hinged front door'))
  for(let i=0;i<80;i++)driver.update(.016,0,0)
  for(let i=0;i<135;i++)driver.update(.016,0,.32)
  assert(o.x>356.3&&(heavy?o.x>358:o.x<357.5))
  console.log('push',heavy,driver.speed,v.x,o.x,o.vx,o.vz)
  el('reset').click();tick(2)
 }
}

{
 const bin=outside.boxes.find(b=>b.lid&&b.reward==='armor')
 qa.warp(bin.x,bin.z+1.15,0);tick(3)
 assert(qa.pickup?.bin)
 assert(qa.interaction?.primary.id==='search'&&qa.interaction.alternate.id==='gear:tipBin'&&!el('alternateHint').hidden)
 await once();tick(5);assert(bin.lid.rotation.x<-.2,'a single tap on the two-action bin must still open it')
 tick(16);assert.equal(qa.armor,60);assert(!qa.pickup?.bin)
 const v=el('view')
 const a={pointerId:6,pointerType:'touch',clientX:87,clientY:604,timeStamp:now}
 const p={x:player.x+2,z:player.z-4}
 assert(!qa.dodge.fire(p))
 assert(!qa.dodge.fire(p))
 v.onpointerdown(a)
 v.onpointermove({...a,timeStamp:now+56,clientX:173})
 assert(qa.dodge.rolling);assert.equal(qa.dodge.fire(p),false)
 v.onpointerup({...a,timeStamp:now+78,clientX:173})
 tick(15);assert(!qa.dodge.rolling)
 el('reset').click();tick(3)
 assert.equal(qa.armor,0)
 console.log('PASS bin, armor, touch flick and third-round dodge')
}
{
 const traffic=outside.fleet.filter(a=>a.lane)
 console.log('traffic',traffic.length,traffic.map(a=>[a.x,a.z,a.lane.velocity]))
 assert(traffic.length>=2)
 const m=traffic[0],x=m.x
 const wheel=m.rims[0],spin=m.wheelAngle
 const before=wheel.node.geometry.attributes.position.array.slice()
 tick(15)
 assert(Math.abs(m.x-x)>.4)
 assert.notEqual(m.wheelAngle,spin)
 assert.notDeepEqual(wheel.node.geometry.attributes.position.array,before)
 assert(m.pilot.head.blink)
 assert.equal(m.pilot.head.children.find(o=>o.isMesh).material.map.image.width,1920)
 for(const double of [true,false]){
   qa.warp(m.x,m.z-1.74,Math.PI)
   tick(5)
   assert(qa.vehicle.choose(true)===m&&m.pilot)
   const pilot=m.pilot
   assert.equal(pilot.guest,"musk")
   assert.equal(qa.interaction?.primary.id,'board')
   assert(el('alternateHint').hidden)
   tap()
   assert.equal(qa.vehicle.phase,'entering','single-action boarding must start on release')
   if(double)tap(125)
   tick(14)
   assert.equal(qa.vehicle.phase,'entering')
   assert(m.mesh.getObjectByName('Hinged front door'))
   assert(pilot.g.visible)
   tick(31)
   assert(qa.vehicle.driving&&!m.pilot&&outside.people.includes(pilot))
   assert(!m.mesh.getObjectByName('Hinged front door'))
   assert(qa.vehicle.exit())
   tick(24)
   assert(!qa.vehicle.active&&player.g.visible)
   el('reset').click();tick(3)
   assert(m.pilot===pilot&&!outside.people.includes(pilot))
 }
 tick(20)
 assert(m.lane.velocity>0)
 const eye=m.mesh.localToWorld(m.mesh.position.clone().set(0,1.12,2))
 const aim=eye.clone().set(0,0,-1).applyQuaternion(m.mesh.quaternion)
 const {Raycaster}=await import('three')
 const cast=()=>new Raycaster(m.mesh.localToWorld(eye.clone().set(0,1.12,2)),
   aim.clone().set(0,0,-1).applyQuaternion(m.mesh.quaternion),0,3)
 const first=cast().intersectObject(m.mesh)[0],pane=first.object,original=pane.geometry
 const intact=original.index.array.slice()
 function through(){
   const second=cast().intersectObject(pane)[0]
   assert(!second||second.distance>first.distance+.08,'the first sheet must be open on the same local ray')
   assert.deepEqual(original.index.array,intact,'shared fleet geometry changed')
   assert(!m.mesh.getObjectByName('Fractured pane'))
 }
 assert(toys.spark('pop',eye,aim,30))
 assert.equal(toys.result,'glass')
 assert.notEqual(pane.geometry,original)
 through()
 const old=m.mesh.position.clone()
 tick(18)
 assert(m.mesh.position.distanceTo(old)>.1)
 through()
 const point=m.mesh.position.clone().set(1.412,.328,3)
 const toward=point.clone().set(0,0,-1).applyQuaternion(m.mesh.quaternion)
 m.mesh.localToWorld(point)
 assert(toys.spark('vista',point,toward,130))
 assert(m.tyres?.has(3),'moving front tyre must detach')
 assert.equal(toys.result,'tyre')
 through()
 assert(qa.vehicle.condition(m)<1)
 for(let i=0;i<60&&qa.vehicle.condition(m)<1;i++)assert(qa.vehicle.repair(m,.1))
 assert(!m.tyres?.size&&!m.shell)
 assert.equal(pane.geometry,original)
 assert(Math.abs(cast().intersectObject(pane)[0].distance-first.distance)<1e-5)
 tick(18)
 const again=cast().ray
 assert(toys.spark('pop',again.origin,again.direction,30))
 through()
 el('reset').click();tick(3)
 assert.equal(pane.geometry,original)
 assert(Math.abs(cast().intersectObject(pane)[0].distance-first.distance)<1e-5)
 console.log('PASS moving traffic window, wheel hit, toolkit repair, repeat and reset')
 console.log('PASS traffic, single and double tap boarding, new pedestrian, parked exit, reset')
}
{
 assert(el('loadingScreen').hidden)
 el('help').click()
 assert(el('guide').open)
 el('dualView').click()
 assert.match(el('moveDirections').textContent,/right/)
 el('soloView').click()
 el('guide').close()
 for(const [id,value] of [['trump',1000000],['huang',1000000]]){
   const p=outside.people.find(p=>p.guest===id)
   assert(p&&!p.staysDown)
   qa.warp(p.x,p.z-1,Math.PI);tick(2)
   assert(p.head.blink&&p.head.scale.y<1.12)
   if(id==='huang')assert(p.trunk.children.find(o=>o.isMesh).material.isMeshPhongMaterial)
   qa.vistaFX.hit({p,at:p.g.position.clone()})
   tick(38)
   assert.equal(qa.balance.cash,value)
   tick(6)
   assert.equal(qa.balance.cash,value)
 }
 el('reset').click();tick()
 assert.equal(qa.balance.cash,0)
 console.log('PASS guide, only Trump pays out, no duplicates, reset')
}
const {drivingChecks}=await import('./driving-contacts.mjs')
drivingChecks(qa,()=>{el('reset').click();tick(2)})
// Test the real bundled chassis and wheel batches on an isolated straight.
{
 const v=outside.fleet.find(m=>!m.bus&&!m.bike)
 const driver=qa.vehicle
 const wall={x:415,z:500,w:.68,d:12,h:9}
 outside.boxes.push(wall)
 const startCar=()=>{
  Object.assign(v,{x:345,z:500,angle:0})
  qa.warp(345,501.7,0)
  assert(driver.choose(true)===v&&driver.enter())
  for(let i=0;i<43;i++)driver.update(.016,0,0)
  assert(driver.phase==='entering'&&v.mesh.getObjectByName(v.bus?'Sliding bus doors':'Hinged front door'))
  for(let i=0;i<80;i++)driver.update(.016,0,0)
  assert(driver.driving);v.mesh.visible=true;v.mesh.updateWorldMatrix(true,true)
 }
 startCar()
 const point=v.mesh.position.clone().set(v.x+1.412,.328,v.z+4)
 assert(toys.spark('pop',point,point.clone().set(0,0,-1)))
 assert(v.tyres?.has(3),'near front tyre has separated')
 assert(outside.scene.getObjectByName('Detached tyre'))
 for(let i=0;i<168;i++)driver.update(.016,0,1)
 assert(v.rims?.length&&Math.abs(v.wheelAngle)>.001)
 assert(driver.speed>8&&Math.abs(v.angle)>.01,'damaged car pulls to one side')
 el('reset').click();tick(2)
 assert.equal(v.tyres.size,0)
 startCar()
 // The revised throttle takes a real run-up. Place the wall after
 // reaching test speed so the exit and crash checks stay speed-based.
 wall.x=690
 for(let i=0;i<780&&driver.speed<=30.3;i++)driver.update(.016,0,1)
 assert(driver.speed>30)
 wall.x=v.x+9
 const throttle={pointerId:6,pointerType:'touch',clientX:64,clientY:490,timeStamp:now-585}
 el('view').onpointerdown(throttle)
 el('view').onpointermove({...throttle,clientY:420,timeStamp:now-350})
 tap();tap(125)
 assert.equal(driver.phase,'diving')
 el('view').onpointerup({...throttle,timeStamp:now+170})
 const leave=v.x
 let furthest=leave
 for(let i=0;i<120;i++){driver.update(.016,0,0);furthest=Math.max(furthest,v.x)}
 assert(furthest>leave+3&&v.x<furthest&&!driver.active&&qa.hp===100,'empty car coasts then recoils without injuring driver on foot')
 assert(v.wrecked,'unoccupied car hits the wall')
 el('reset').click();tick(2)
 startCar()
 let damaged=false
 for(let i=0;i<1100&&driver.active;i++){
   driver.update(.016,0,1)
   if(v.tumble){damaged=true;assert(!driver.exit(),'stay seated during the roll')}
 }
 assert(v.totaled&&v.wrecked&&qa.hp===10&&!driver.active&&damaged,'occupied catastrophic crash lands, preserves 10 HP and exits')
 assert(v.mesh.visible&&v.wall.vehicle===v&&v.wear.zones.front,'recognizable front crush remains solid')
 assert(driver.stats.totaled===1&&driver.stats.parts>0&&driver.stats.shattered>0,'crush, detachment, glass')
 el('reset').click();tick(2)
 wall.x=415
 {
   const commuter=outside.people.find(p=>p.outfit===6&&!p.guest&&!p.armed)
   const wasWalking=commuter.walker,bumps=driver.stats.bumps
   startCar()
   Object.assign(commuter,{x:361,z:500.2,level:0,action:'',bump:0,angry:false,walker:false})
   commuter.g.visible=true
   let airborne=0,steps=0,touch=0,frames=0,vel,afterDebounce
   let dynamic=false,settled=false,risen=false,follow=0,atRest
   for(let i=0;i<430;i++){
     driver.update(.016,0,touch?(driver.speed>.5?-1:0):1)
     if(!touch&&commuter.bump){
       touch=i
       vel=driver.speed
     }
     if(!touch)continue
     // Keep using the actual traffic and reaction updates while the car brakes.
     reactions.update(.016,true)
     const r=commuter.ragdoll
     if(r){
       frames++
       airborne=Math.max(airborne,r.hip.y)
       steps=Math.max(steps,r.solveCount)
       assert.equal(r.kind,'bump')
       assert(reactions.impacts.steps<=18)
       dynamic||=r.driven
       settled||=r.settled
       risen||=!!r.plan
       // Render and gameplay roots must agree, including after the car
       // debounce. The former .62 s endpoint is only for cheap reactions.
       assert(Math.hypot(commuter.g.position.x-commuter.x,commuter.g.position.z-commuter.z)<.002)
       if(!commuter.bump)afterDebounce??=[commuter.x,commuter.z]
       if(afterDebounce)follow=Math.max(follow,Math.hypot(commuter.x-afterDebounce[0],commuter.z-afterDebounce[1]))
       if(r.settled&&!r.plan)atRest??=[commuter.x,commuter.z]
     }
     if(!r&&i>touch+5)break
   }
   console.log('controlled car contact',{touch,vel,steps,airborne,frames,dynamic,follow,atRest})
   assert(touch&&steps>18&&frames>80&&airborne>1&&!commuter.ragdoll&&!commuter.bump)
   assert(dynamic&&settled&&risen&&follow>.12&&atRest)
   assert(Math.hypot(atRest[0]-commuter.x,atRest[1]-commuter.z)<1.7)
   assert(!commuter.vehicleHit)
   assert(driver.stats.bumps===bumps+1&&qa.hp===100)
   commuter.walker=wasWalking
   el('reset').click();tick(2)
   console.log('PASS one real car contact, joint motion, post-contact momentum, settle and recovery')
 }
 outside.boxes.splice(outside.boxes.indexOf(wall),1)
 el('reset').click();tick(3)
 console.log('PASS tyre detachment and steering, moving exit, coast, empty and occupied collisions')
}
{
 const cop=outside.people.find(p=>p.armed?.police)
 assert(cop?.head&&cop.armed.gun)
 const lanes=outside.people.filter(p=>p.track&&p.fixture)
 assert(lanes.length>0&&lanes.length<=4)
 for(const {track:[a,b],fixture:f} of lanes.filter(p=>p.fixture)){
   const len=Math.hypot(a.x-b.x,a.z-b.z)
   assert(len>=8&&Math.abs((b.x-a.x)*(a.z-f.z)-(a.x-f.x)*(b.z-a.z))/len<3)
 }
 const victim=outside.people[0]
 qa.warp(355,500,0)
 Object.assign(victim,{x:355,z:499,bump:0,action:''});victim.g.visible=true
 Object.assign(cop,{x:360,z:500,bump:0,action:''});cop.g.visible=true
 assert(reactions.start(victim,false,'bat'))
 let answered=false
 for(let i=0;i<390;i++){
  reactions.update(1/60,true)
  if(i===90)assert(player.combo&&victim.staysDown&&cop.angry)
  answered||=cop.armed.gun.visible&&cop.armed.spark.visible
 }
 assert(!player.combo&&answered&&qa.hp<100&&victim.staysDown)
 el('reset').click();tick(2)
 console.log('PASS near-object patrol, police response, melee sequence')
}
for(const d of qa.drains.list){
 qa.warp(d.x+d.nx*1.25,d.z+d.nz*1.25,Math.atan2(d.nx,d.nz));tick(7)
 assert.equal(qa.pipe?.mesh,d.mesh)
 assert(d.mesh.children.some(c=>c.name==='Focus contour'))
 await once();tick(90)
 console.log('pipe top',d.museum,qa.pipe?.label,player.level)
 assert(player.level>4)
 await once();tick(90)
 console.log('pipe base',player.level)
 assert.equal(player.level,0)
 el('reset').click();tick(3)
}
el("reset").click();tick(3)
qa.warp(71,5.21,0);tick(3)
qa.keys.add('KeyW');tick(2)
assert(qa.vault.active,'Canal bollard')
qa.keys.clear();tick(14)
assert(player.z<4.2&&player.level>.12&&!player.swimming)
el('reset').click();tick(3)
qa.warp(0,6,0)
const climbSteps=(key,n)=>{
 qa.keys.add(key)
 for(let i=0;i<n;i++){
  const y=player.level
  tick(1)
  assert(Math.abs(player.level-y)<.065&&!qa.vault.active,'Stair discontinuity '+player.level+' from '+y)
 }
 qa.keys.clear()
}
climbSteps('KeyW',37)
qa.keys.clear();tick(6)
console.log('step test',player.z,player.level)
assert(player.level>.6&&player.z>0)
climbSteps('KeyS',37)
assert(player.level<.05&&player.z>5.6)
el('reset').click();tick(3)
const walker=qa.dogWalker
for(const good of [true,false,'ranged']){
if(good==='ranged'){
  assert(qa.balance.start('claim',qa.props.items.find(a=>a.id==='pop'&&a.find)))
  tick(16)
}
qa.warp(walker.x,walker.z+2.5,0);tick(3)
for(let i=0;i<9&&!qa.pet;i++){
 const a=i*Math.PI/4
 qa.warp(qa.dog.position.x+Math.sin(a)*1.44,qa.dog.position.z+Math.cos(a)*1.44,a);tick(2)
}
assert(qa.pet&&qa.dog.getObjectByName('Focus contour'))
// A tap at screen centre can point at the wall above a low target.
 // Use the focused action for all three cases, including empty hands.
 const rail=el('actionHint'),rect=rail.getBoundingClientRect
 assert(qa.interaction.target===qa.pet)
 assert.equal(qa.interaction.primary.id,good==='ranged'?'shoot':'pet')
 if(!good)assert.equal(qa.interaction.alternate.id,'kick')
 rail.getBoundingClientRect=()=>({left:256,right:380,top:520,bottom:635})
 try{
   tap(0,335,551)
   if(good)await new Promise(r=>setTimeout(r,290))
   else tap(125,335,551)
 }finally{rail.getBoundingClientRect=rect}
 if(good==='ranged'){
   tick(11)
   assert(qa.dog.rotation.z>1.5&&outside.people.some(p=>p.angry)&&!qa.pet)
 }else if(good){assert.equal(qa.gesture.kind,'pet');tick(14);assert(walker.dog.wag>0)}
 else {assert.equal(qa.gesture.kind,'kick');tick(20);assert(outside.people.some(n=>n.angry))}
el('reset').click();tick(3)
}
el('reset').click();tick(3)
for(const side of [-1,1]){
 qa.warp(74.5,22.4+side*9.39,side>0?Math.PI:0)
 qa.keys.add('ShiftLeft');qa.keys.add('KeyW');tick(2)
 assert(qa.vault.active)
 qa.keys.clear();tick(22)
 assert(player.swimming&&player.level<-3&&player.bridgeSide===side)
 el('reset').click();tick(3)
}
qa.warp(-109.66,3.7,0);qa.keys.add("ShiftLeft");qa.keys.add("KeyD");tick(2)
assert(qa.vault.active)
qa.keys.clear();tick(15);assert(qa.player.x>-108.5&&!qa.vault.active)
el("reset").click();tick(3)
const stepKey=(key,n)=>{qa.keys.add(key);tick(n);qa.keys.clear();tick(2)}
const terrain=qa.groundMesh
for(const x of [54,-24]){
 qa.warp(x,36,Math.PI);tick(3)
 stepKey('KeyW',23)
 assert(player.level>.4&&player.z>39,'Börshuset corner platform')
 stepKey('KeyS',33)
 assert(player.z<37&&player.level<.1,'Step down '+x+' '+player.z+' '+player.level)
 el('reset').click();tick(3)
}
for(const [x,z,key] of [[42,39,'KeyS'],[42,46,'KeyW'],[-16,40,'KeyS'],[13,49,'KeyW'],[11,60,'KeyS']]){
 qa.mount(x,z);tick(2)
 stepKey(key,x===11?67:51)
 for(let i=0;i<46&&qa.lowerStep.active;i++)tick(1)
 assert(Math.abs(player.z-z)>6&&qa.hp===100,'Börshuset path '+x+','+z)
 assert(Math.abs(player.level-terrain.roofAt(player.x,player.z,20)-.055)<.09)
 el('reset').click();tick(3)
}
for(const k of ['bench','pane','tree','lamp','bollard']){
 const b=outside.boxes.find(b=>b.kind===k&&(k!=='tree'||b.x===-12.8)&&(k!=='bench'||b.z===4.45)&&(k!=='bollard'||Math.abs(b.z)<4))
 assert(b,k)
 const angle=k==='pane'?Math.PI/2:b.seat||0

 for(const single of [true,false]){
  if(k==='bollard'&&!single){
   qa.objects.act({object:b},false)
   assert(!qa.gesture.active,'No bystander in range')
   continue
  }
  qa.warp(b.x+Math.sin(angle)*1.58,b.z+Math.cos(angle)*1.58,angle);tick(4)
  if(k==='bench'||k==='pane'||k==='bollard'||k==='tree'){
   if(k==='tree')assert(qa.prop?.searchMask.geometry.attributes.position.count<b.parts.reduce((n,a)=>n+a.src.length/3,0))
   assert(qa.prop?.object===b,k+' '+single+' '+el('hint').textContent)
   if(single)await once()
   else {tap();tap(125)}
  }else qa.objects.act({object:b},single)
  const expected={bench:['sit','kick'],pane:['wipe','smash'],tree:['apple','branch'],lamp:['spin','slam'],bollard:['sit']}
  assert.equal(qa.gesture.kind,expected[k][+!single])
  tick(72)
  if(k==='bench'||k==='bollard')assert.equal(qa.seat.stage,single?'rest':'free')
  if(k==='bench'||k==='pane')assert.equal(!!b.broken,!single)
  if(k==='tree'&&!single)assert(qa.balance.equipment?.branch)
  if(qa.seat.stage==='rest'){
   stepKey('KeyS',18)
   assert.equal(qa.seat.stage,'free')
  }
  el('reset').click();tick(3)
 }
}
console.log('PASS both corner platforms, five roof traversals, street props and branch pickup')
const bats=qa.props.items.filter(a=>a.id==='bat'&&a.home)
const originalBats=bats.filter(o=>!o.source?.startsWith('find:malmo:street:'))
assert.equal(originalBats.length,5)
const placedBats=JSON.parse(fs.readFileSync('src/play/districts.json')).malmo.world.filter(o=>o.kind==='bat')
assert.equal(bats.length,5+placedBats.length)
for(const row of placedBats)assert(bats.some(o=>o.x===row.x&&o.z===row.z))
for(const a of bats)assert(qa.safeStep(a.x,a.z), 'Off street '+a.x+','+a.z)
for(const a of bats)assert(!outside.boxes.some(b=>!b.broken&&Math.abs(b.x-a.x)<b.w/2+.24&&Math.abs(b.z-a.z)<b.d/2+.24))
for(const v of [outside.fleet.find(m=>m.bus),outside.fleet.find(m=>!m.bus&&!m.bike)]){
 const meshes=[]
 v.mesh.visible=true
 v.mesh.traverse(o=>{if(o.isMesh)meshes.push([o,o.material])})
 qa.warp(v.x+3,v.z,0)
 assert(toys.impact('puff',v))
 toys.update(.04,true)
 assert(!v.wrecked&&outside.scene.children.find(c=>c.name==='Arcade comet').visible)
 for(let i=0;i<12;i++)toys.update(.065,true)
 for(const name of ['Loose wheels','Loose doors','Window fragments']){
   const pool=outside.scene.getObjectByName(name)
   assert(pool.visible&&pool.count>=(name==='Window fragments'?32:v.bus?6:4))
   assert(pool.instanceMatrix.array.every(Number.isFinite))
 }
 for(let i=12;i<80;i++)toys.update(.065,true)
 assert(v.wrecked&&meshes.length&&meshes.every(([m,s])=>m.material!==s))
 assert(v.mesh.children.some(o=>o.name==='Open burnt chassis'&&o.visible))
 assert.notEqual(qa.vehicle.choose(true),v)
 assert(!toys.impact('puff',v))
 toys.reset();assert(!v.wrecked&&meshes.every(([m,s])=>m.material===s))
}
el('reset').click();tick(3)
const bike=outside.fleet.find(m=>m.bike)
assert(bike)
assert(toys.impact('puff',bike))
tick(58)
assert(bike.wrecked&&bike.wall.broken&&!bike.mesh.visible)
el('reset').click();tick(3)
assert(!bike.wrecked&&!bike.wall.broken&&bike.mesh.visible)
for(const b of [outside.boxes.find(b=>b.shelter),outside.boxes.find(b=>b.kind==='sign'&&b.parts),outside.boxes.find(b=>b.tree&&b.parts),outside.boxes.find(b=>b.stockProp&&b.h===3.12)]){
 assert(b)
 qa.warp(b.x+5,b.z,0)
 assert(toys.impact('puff',b))
 tick(41)
 assert(b.broken)
 el('reset').click();tick(3);assert(!b.broken)
}
{
 const origin=player.g.position.clone()
 for(const b of [outside.boxes.find(b=>b.kind==='sign'),outside.boxes.find(b=>b.tree)]){
   origin.set(b.x-2,b.signY||1.25,b.z)
   assert(toys.spark('vista',origin,origin.clone().set(1,0,0)))
   assert(b.broken)
   el('reset').click();tick(3)
 }
 origin.set(-6,1.3,10)
 assert(toys.spark('pop',origin,origin.clone().set(0,-1,0)))
 tick(1)
 assert(!outside.scene.getObjectByName('Impact chip'),'nonbreakable ground must not acquire floating marks')
 assert(outside.scene.getObjectByName('Shot trail').visible)
 tick(12)
 assert(!outside.scene.getObjectByName('Shot trail').visible)
 el('reset').click();tick(3)
 console.log('PASS signs, trees, ground impacts and fading trails')
}
{
 // Both machines share the actual prototype. Stream the edited one out
 // and in to prove that only its local cut survives.
 const {Scene,Raycaster,Vector3}=await import('three')
 const {cargo}=await import('../src/play/cargo.js')
 const env={scene:new Scene(),boxes:[]},actor={x:0,z:0,level:0}
 const props=cargo({outside:env,player:actor,pavements:env.boxes})
 for(const x of [2,6])props.place({id:'vending',x,z:1,yaw:.55})
 function sync(){props.sync(true);env.scene.updateMatrixWorld()}
 sync()
 const [a,b]=env.boxes,source=a.mesh.geometry
 assert.equal(b.mesh.geometry,source)
 const origin=a.mesh.localToWorld(new Vector3(.35,.52,1))
 const direction=new Vector3(0,0,-1).applyQuaternion(a.mesh.quaternion)
 const probe=()=>new Raycaster(origin,direction).intersectObject(a.mesh)[0]
 const before=probe()
 props.hit(a,0,1,7,false,before)
 assert(!a.broken&&a.mesh.geometry!==source)
 assert.equal(b.mesh.geometry,source)
 const depth=probe().distance-before.distance
 assert(depth>.015)
 actor.x=97;sync()
 assert(!a.mesh)
 actor.x=0;sync()
 assert(Math.abs(probe().distance-before.distance-depth)<1e-5)
 props.reset();sync()
 assert.equal(a.mesh.geometry,source)
 assert(Math.abs(probe().distance-before.distance)<1e-5)
 console.log('PASS isolated cargo cut, rotated placement, stream reload and reset')
}
const person=outside.people[0]
person.g.visible=true
person.bump=0
qa.warp(person.x+112,person.z,0)
const other=outside.people[1]
other.x=person.x+1;other.z=person.z
assert(toys.impact('puff',person))
assert(!person.staysDown)
for(let i=0;i<38;i++)toys.update(.05,true)
assert(other.staysDown&&person.staysDown)
vistaFX.update(2)
for(let i=0;i<220;i++)reactions.update(.05,true)
assert(person.staysDown&&person.action==='fall'&&!person.head.visible)
vistaFX.reset()
assert(person.head.visible)
el('reset').click();tick(3)
for(const item of [undefined,'bat','pop']){
 person.g.visible=true
 qa.warp(person.x+1,person.z,0)
 assert(reactions.start(person,false,item))
 for(let i=0;i<110;i++)reactions.update(.05,true)
 assert.equal(person.action==='fall',!!item)
 el('reset').click();tick(3)
}
console.log('PASS vehicle burn and reset, actor state, five collectible locations')
function pinch(from=279,to=379){
 const view=el('view')
 const touch=(pointerId,clientX)=>({pointerId,clientX,pointerType:'touch',clientY:550,timeStamp:now})
 view.onpointerdown(touch(10,233))
 view.onpointerdown(touch(11,from))
 view.onpointermove(touch(11,to))
 view.onpointerup(touch(11,to))
 view.onpointerup(touch(10,233))
 tick(4)
}
function simultaneousAim(){
 const view=el('view')
 const touch=(pointerId,clientX,clientY,offset)=>({pointerId,clientX,clientY,pointerType:'touch',timeStamp:now+offset})
 view.onpointerdown(touch(8,270,515,0))
 view.onpointermove(touch(8,295,515,110));tick()
 view.onpointerdown(touch(7,86,541,0))
 view.onpointermove(touch(7,86,499,80));tick()
 view.onpointerup(touch(7,86,499,102))
 assert(!player.pulse,'left slide should move without firing')
 view.onpointermove(touch(8,297,514,120))
 view.onpointerdown(touch(7,86,541,140))
 view.onpointermove(touch(8,298,514,155))
 view.onpointerup(touch(7,86,541,170))
 assert(player.pulse>0,'left tap while dragging right should fire')
 view.onpointerup(touch(8,298,514,200))
}
qa.warp(-6,10,0);tick(3)
pinch()
assert(qa.inspect>.8&&qa.lens===0&&player.g.visible&&camera.zoom>2)
tick(5)
const arm=player.limbs.find(l=>l.s>0)
assert(arm.elbow.rotation.x!==0)
const visor=player.g.getObjectByName('Lookout hand')
assert(visor.visible&&!qa.reticle.hidden)
for(const angle of [0,.24,-.24]){
 qa.aim(angle);tick(6)
 const tip=player.trunk.worldToLocal(visor.localToWorld(player.g.position.clone().set(.145,.002,-.028)))
 const brow=player.g.position.clone().set(-.026,.095,.113).applyMatrix4(qa.gaze.transform)
 brow.y+=.61
 assert(tip.distanceTo(brow)<.005,'index must stay above the eye as the head tilts')
}
{
 const {Raycaster,Vector2}=await import('three')
 const cast=new Raycaster()
 for(const [w,h] of [[844,390],[390,844]]){
   globalThis.innerWidth=w;globalThis.innerHeight=h
   await el('fullscreen').onclick()
   for(const pitch of [0,.24,-.24]){
     qa.aim(pitch);tick(6)
     assert(player.g.visible&&!qa.reticle.hidden)
     for(const x of [-14,0,14])for(const y of [-10,0,10]){
       cast.setFromCamera(new Vector2(2*x/w,2*y/h),camera)
       const hits=cast.intersectObject(player.body,true).filter(hit=>hit.object.visible)
       assert.equal(hits.length,0,'body obstructs reticle at '+[w,h,pitch,x,y])
     }
   }
 }
 console.log('PASS unobstructed shoulder reticle across pitch, portrait and landscape')
}
qa.aim(0)
qa.warp(-.2,7.2,0);tick(5)
assert(outside.scene.getObjectByName('Entry frame').visible)
assert(!qa.target,'inspection from the pavement cannot enter remotely')
assert.match(el('hint').textContent,/Move closer/)
qa.warp(-.2,4.87,0);tick(6)
assert.equal(qa.target?.label,'Malmö C')
assert(outside.scene.getObjectByName('Entry frame').visible)
console.log('PASS shoulder ray on station door from pavement and steps, brow contact at three pitches')
pinch(379,240)
assert(!qa.inspect&&camera.zoom===1&&qa.reticle.hidden)
assert(!visor.visible)
el('reset').click();tick(3)
console.log('PASS empty-handed shoulder zoom, shade pose and release')
for(const id of ['pop','burst','puff']){
 const a=qa.props.items.find(a=>a.id===id&&a.find)
 assert(a)
 qa.warp(a.x,a.z+.72,0)
 assert(qa.balance.start('claim',a))
 tick(22)
 assert.equal(qa.balance.equipped,id)
 pinch()
 console.log('pinch',id,qa.lens,!!qa.near,qa.player.g.visible,qa.reticle.hidden)
 assert(qa.lens>.8&&!qa.near&&qa.player.g.visible&&!qa.reticle.hidden)
 simultaneousAim()
 el('reset').click();tick(3)
}
toDoor('Posthuset')
assert(qa.plan?.pitched)
qa.warp(1.34,-.2,0);tick(5);await once();tick(5)
assert(qa.trip)
tick(95)
assert(qa.roof?.pitched&&Math.abs(player.level-terrain.roofAt(player.x,player.z,30)-.055)<.1)
assert.equal(qa.pickup?.id,'vista')
tap();tap(125);tick(5)
assert(qa.inside)
el('exit').click()
tick(6)
toDoor('Glasvasen')
qa.warp(1.34,-.2,0);tick(5)
assert.equal(qa.route,'lift')
console.log('lift',qa.route,el('hint').textContent)
tap();tap(125);tick(2)
assert(el('floorPicker').open&&!qa.trip,'a double tap should open stops without riding')
assert.deepEqual(el('.liftStops').children.map(b=>[b.textContent,b.disabled]),[['Roof',false],['Lobby',true]])
{
  const sheet=el('floorPicker'),rect=sheet.getBoundingClientRect
  sheet.getBoundingClientRect=()=>({left:30,right:350,top:200,bottom:390})
  const backdrop={target:sheet,clientX:317,clientY:550}
  sheet.onclick(backdrop)
  const roofStop=el('.liftStops').children[0]
  roofStop.onclick({target:roofStop,detail:1})
  assert(sheet.open&&!qa.trip,'ignore the trailing click of the tap that opened a short list')
  sheet.onpointerdown(backdrop);sheet.onclick(backdrop)
  assert(!sheet.open&&!qa.trip,'a new backdrop tap cancels without travelling')
  sheet.getBoundingClientRect=rect
}
qa.warp(1.34,-.2,0);tick(3)
await once();tick(3)
assert.equal(qa.trip?.mode,'lift')
console.log('going up',qa.trip?.mode)
tick(95)
assert(qa.roof.level>20)
assert(qa.balance.start('claim',qa.vista))
tick(24)
assert(qa.reticle.hidden&&player.g.visible)
pinch()
assert(qa.lens>.8&&!qa.reticle.hidden&&!player.g.visible)
simultaneousAim()
assert(player.pulse>0,'scoped tap must fire without a deferred timer')
tick(14)
pinch(379,240)
assert(!qa.lens&&qa.reticle.hidden&&player.g.visible)
assert(qa.balance.drop(player))
tick(12)
console.log('roof',qa.roof?.level,qa.player.level,el('hint').textContent)
tap();tap(125);tick(5)
assert(qa.inside&&qa.player.level===0)
console.log('back',qa.inside,qa.player.level)
qa.warp(-1.34,.1,0);tick(3)
console.log('stair',qa.route)
tap();tap(125);assert.equal(qa.gesture.kind,'railSlide');tick(17)
assert(player.g.position.y>.8)
tick(32);qa.warp(-1.34,.1,0);tick(3)
await once();tick(66)
assert(qa.roof.level>20)
console.log('stair top',qa.roof?.level)
const origin=qa.hook.origin,baseSite=qa.roof
qa.warp(origin.x,origin.z,0);tick(3)
assert.equal(qa.route,'hook')
await once();tick(6)
assert(qa.hook.moving)
tick(58)
assert(qa.hook.top&&qa.roof.level>baseSite.level+1.9)
assert(qa.roof.supports(qa.player.x,qa.player.z))
console.log('Grapple',baseSite.level,qa.roof.level)
assert.equal(qa.route,'hook')
await once();tick(64)
assert(!qa.hook.top&&qa.roof===baseSite)
qa.warp(84,-20,0);tick(83)
console.log('fall',qa.hp)
assert.equal(qa.hp,0)
console.log('PASS',meshes,'mesh transforms, pitched and flat lift trips, roof return, stairs and fall')

// V22. A visible attacker takes priority, and contours and warnings must clear.
{
 el('reset').click();tick(2)
 const cop=outside.people.find(p=>p.armed?.police)
 qa.warp(-6,10,Math.PI/2)
 Object.assign(cop,{x:-10,z:10,angry:true,action:'run',bump:0,level:0,t:.15})
 cop.armed.wait=.38
 cop.g.visible=true
 tick(3)
 assert.equal(qa.near===cop,true)
 let contours=0
 cop.body.traverse(o=>{if(o.name==='Focus contour'&&o.material.fragmentShader.includes('1.,.09,.12'))contours++})
 assert(contours>0)
 tick(4)
 assert(qa.hp===100&&cop.armed.gun.visible&&qa.dodge.alert)
 tick(15);assert.equal(qa.hp,100)
 tick(16);assert.equal(qa.hp,80)
 el('reset').click();tick(2)
 cop.body.traverse(o=>{if(o.name==='Focus contour')assert(!o.material.fragmentShader.includes('1.,.09,.12'))})
 const sign=outside.boxes.find(b=>b.kind==='sign')
 qa.warp(sign.x+1.1*Math.sin(sign.faceYaw),sign.z+1.1*Math.cos(sign.faceYaw),sign.faceYaw)
 tick(2)
 for(let i=0;i<5;i++){
   qa.objects.act({object:sign},false)
   assert.equal(qa.gesture.kind,'tag')
   tick(50)
   assert(!qa.gesture.active)
   assert.equal(outside.scene.children.filter(c=>c.name==='Marker ink').length,1)
 }
 el('reset').click();tick(2)
 assert(!sign.tag&&!outside.scene.children.some(c=>c.name==='Marker ink'))
 console.log('PASS threat priority, red silhouette, incoming shot, five marker passes and cleanup')
 let nearest=Infinity
 for(const [x,z] of [[-67,-6],[-6,10],[-128,-28],[43,23],[66,-5]]){
   qa.warp(x,z,0);tick(10)
   for(let i=0;i<600;i++){
     reactions.update(1/35,true)
     const actors=outside.people.filter(p=>p.g.visible)
     for(const [j,p] of actors.entries())for(const q of actors.slice(j+1)){
       nearest=Math.min(nearest,Math.hypot(p.x-q.x,p.z-q.z))
     }
   }
 }
 assert(nearest>=.75,'Closest NPCs '+nearest)
 console.log('PASS 3000 crowd frames, minimum centre spacing',nearest)
}
// V22. Load the same ZIP schema as production into a running scene. No
// privileged endpoint or live database is used for these fixture streets.
{
 const {zones}=await import('../src/districts.js')
 const {localZone}=await import('../src/world-atlas.js')
 const {revision,storeZip}=await import('../src/world-kits.js')
 const {packTint}=await import('../src/locker.js')
 const tint=packTint(player)
 const shirt=player.trunk.children.find(o=>o.isMesh).geometry.attributes.color
 assert(tint('mint')>20)
 const before=shirt.array.slice()
 tint('blue');assert.notDeepEqual(shirt.array,before)
 tint('mint');assert.deepEqual(shirt.array,before)
 assert.equal(el('radar').width,256)
 el('reset').click();tick(4)
 for(const id of ['south','bridge','east']){
   const zone=zones.find(z=>z.id===id),spec=localZone(zone)
   const design={building:null,floors:4,height:15,finish:'red-brick',roof:'flat',frontage:0,approach:'minX',spacing:3.4,source:'Synthetic test'}
   const sceneData={format:'junction/district/1',area:id,revision:revision(spec),design,activity:'busy'}
   if(id==='south'){
     // The package declares just one entry but draws two extra leaves
     // on the long façade and a separately authored call button.
     design.frontage=16
     const [a,b]=spec.building.slice(15,17),len=Math.hypot(a[0]-b[0],a[1]-b[1])
     const nx=(a[1]-b[1])/len,nz=(b[0]-a[0])/len
     function panel(at,w,y,h,d){
       const data=Buffer.alloc(23*6)
       for(const [j,i] of [0,1,2,0,2,3].entries()){
         const t=at+(i===0||i===3?-1:1)*w*.5/len
         data.writeFloatLE(a[0]+t*(b[0]-a[0])+d*nx,j*23)
         data.writeFloatLE(y+(i>=2?h:0),j*23+4)
         data.writeFloatLE(a[1]+t*(b[1]-a[1])+d*nz,j*23+8)
         data.fill(125,j*23+20,j*23+23)
       }
       return data.toString('base64')
     }
     sceneData.art={version:1,textures:{},parts:[
       ['solid',panel(.2,1.58,0,2.4,.08),null],
       ['solid',panel(.72,1.9,0,2.6,.09),null],
       ['solid',panel(.74,.12,1.1,.19,.16),{name:'Door buzzer',message:'Ring',tap:'ring',double:'rattle'}]
     ]}
   }
   const bytes=storeZip({'scene.json':JSON.stringify(sceneData)})
   const unit=await qa.map.open.resolve(id)
   const {scene,barriers}=await unit.loadReach(bytes)
   publishHooks.addStreet(unit,scene,null,barriers)
   assert(unit.attached&&unit.loaded)
   assert.deepEqual(unit.corners,zone.rings[0])
   assert(barriers.some(b=>b.h===15&&b.x>125&&b.x<188))
   assert(scene.userData.entrances.every(d=>d.x>125&&d.x<188))
   assert(qa.safeStep(...unit.center),'Blocked spawn '+id)
 }
 assert(outside.block.userData.bankScenery.every(s=>!s.group.parent&&s.barriers.every(b=>b.broken)))
 for(let x=95;x<=123;x+=.25)assert(qa.safeStep(x,22.4),'Bridge seam '+x)
 qa.warp(96,22.4,-Math.PI/2);stepKey('KeyW',54)
 console.log('Norra arrival',player.x,player.z,el('street').textContent)
 assert(player.x>104&&el('street').textContent==='Norra Vallgatan')
 qa.warp(110,22.4,Math.PI/2);stepKey('KeyW',54)
 assert(player.x<102&&el('street').textContent!=='Norra Vallgatan')
 console.log('PASS three Norra Vallgatan blocks, walk both ways across the bridge, radar and daypack')
 const streetDoors=qa.doors.filter(d=>d.slot.startsWith('south.entry.'))
 console.log('Norra doors',streetDoors.map(d=>[d.x,d.z,d.nx,d.nz]))
 assert.equal(streetDoors.length,3)
 for(const [i,d] of streetDoors.entries()){
   qa.warp(d.x+1.86*d.nx,d.z+1.86*d.nz,Math.atan2(d.nx,d.nz));tick(7)
   assert(qa.target===d,'Unreachable entrance '+i)
   if(i===1){
     tap();tap(125);assert(el('editor').open)
     el('try').click()
   }else{await once()}
   tick(5)
   assert(qa.inside&&qa.plan?.level>14,'Interior access '+i)
   el('exit').click();tick(2)
 }
 qa.warp(122,0,0)
 let closest=Infinity
 for(let i=0;i<80;i++){
   tick(1)
   for(const p of outside.people.filter(p=>p.g.visible&&p.level<.8)){
     for(const m of outside.fleet.filter(a=>!a.bike&&!a.bus)){
       const u=(p.x-m.x)*Math.cos(m.angle)-(p.z-m.z)*Math.sin(m.angle)
       const v=(p.x-m.x)*Math.sin(m.angle)+(p.z-m.z)*Math.cos(m.angle)
       closest=Math.min(closest,Math.max(Math.abs(u)-2.25,Math.abs(v)-.965))
     }
   }
 }
 assert(closest>.2,'Pedestrian touches a car '+closest)
 console.log('PASS three package doors, intercom and roof availability, min pedestrian gap',closest)
 qa.warp(-6,10,0);tick(2)
 el('reset').click();tick(2);qa.warp(-6,10,0);tick(2)
 // Central and Norra retain their original cyclic routes and bay stop.
 // District drivers can park at a real segment end until out of view.
 const liveCars=outside.fleet.filter(a=>a.lane&&!a.lane.route?.city)
 const localCars=outside.fleet.filter(a=>a.lane?.route?.city)
 assert.equal(liveCars.length,3)
 assert.equal(localCars.length,6)
 assert(localCars.every(m=>m.pilot&&m.lane.route.segment.drive))
 const startTraffic=liveCars.map(m=>m.lane.progress)
 const {roadAxis}=await import('../src/frontage.js')
 let parked=false,departed=false
 for(let i=0;i<570;i++){
   qa.vehicle.idle(.07)
   for(const m of liveCars){
     const l=m.lane
     if(l.north)assert(m.x<115.3-(m.z+12.6)*.07)
     else if(!l.route)assert((m.z-roadAxis(m.x))*l.dir.x>1.7)
     assert(m.rims?.length&&m.rims[0].vertices.length>100)
     if(l.rest>1)parked=true
     if(l.visited&&m.x<-6)departed=true
   }
 }
 assert(localCars.some(m=>m.lane.progress>1),'No occupied district car moved')
 console.log('traffic after 40s',liveCars.map(m=>[m.x,m.z,m.lane.velocity]))
 assert(parked&&departed)
 assert(liveCars.every((m,i)=>Math.abs(m.lane.progress-startTraffic[i])>.5))
 assert(liveCars.every(m=>m.lane.velocity>0&&m.lane.progress<m.lane.length))
 console.log('PASS 40 seconds of traffic, three routes and off-camera recycling')
 el('reset').click();tick(2)
 const preview=await qa.map.open.resolve('south')
 await qa.offerSubmission(preview,new Uint8Array([0]))
 assert(el('playerCard').open&&!el('playNow').hidden)
 assert(el('submitPlace').hidden)
 qa.qaWorld.signed=true
 const save=globalThis.fetch
 globalThis.fetch=async()=>Response.json({profile:{handle:'TestGuest',xp:0,color:'blue'}})
 await el('register').onsubmit({preventDefault(){}})
 assert(!el('playNow').hidden&&!el('submitPlace').hidden)
 el('playNow').click();tick(2)
 assert(!el('playerCard').open&&Math.hypot(player.x-preview.center[0],player.z-preview.center[1])<.2)
 assert(!qa.qaWorld.places.some(p=>p.id==='south'))
 el('profileButton').click()
 await el('submitPlace').onclick({currentTarget:el('submitPlace')})
 assert(el('submitPlace').hidden&&!el('playNow').hidden&&qa.qaWorld.places[0].status==='unverified')
 el('playNow').click()
 globalThis.fetch=save
 console.log('PASS Play now guest and profile flow, private preview separate from explicit publish')
}

{
 const {S,stops}=await import('../src/stockholm/places.js')
 const tickUntil=async f=>{
   for(let j=0;j<90&&!f();j++){tick(1); await new Promise(r=>setTimeout(r,20))}
   assert(f())
 }
 el('reset').click();tick(2)
 el('globe').click();tick()
 el('stockholmMap').click()
 await tickUntil(()=>el('areaLabel').textContent==='Sergels torg')
 assert(!el('spawn').hidden&&!el('invite').hidden)
 el('spawn').click()
 await tickUntil(()=>qa.stockActive&&el('picker').hidden)
 tick(2)
 const {north,player,camera}=qa
 assert.equal(el('city').textContent,'Stockholm')
 assert.equal(el('street').textContent,'Sergels torg')
 assert(north.city.group.visible&&!qa.outside.block.visible)
 assert(camera.far>600)
 console.log('Stockholm play',north.life.pool.length,'residents',north.life.routes.length,'routes',north.city.fleet.filter(a=>a.bike).length,'bikes',north.city.fleet.length,'vehicles')
 assert(north.city.fleet.some(m=>m.bike)&&north.city.fleet.some(m=>!m.bike))
 const traffic=north.city.fleet.filter(a=>a.lane)
 console.log('Stockholm traffic',traffic.length,'lanes',traffic.map(m=>[Math.round(m.x-S),Math.round(m.z-S)]))
 assert(traffic.length>=5)
 assert.equal(north.city.tram.fleet.length,5)
 const driver=qa.vehicle
 const {sin,cos,hypot}=Math
 // Set up on the clear side of the bike by the T-Centralen sign
 // and use the same enter, throttle and dismount actions as the HUD.
 const ride=north.city.fleet.find(m=>m.bike&&Math.abs(m.x-S+120.1)<.01)
 assert(ride)
 qa.warp(ride.x+1.52*cos(ride.angle),ride.z-1.52*sin(ride.angle),ride.angle+Math.PI/2)
 assert(north.safe(player.x,player.z,0))
 assert(driver.choose(true)===ride&&driver.enter())
 for(let i=0;i<80;i++)driver.update(.016,0,0)
 assert(driver.driving)
 const [bx,bz]=[ride.x,ride.z]
 for(let i=0;i<80;i++)driver.update(.016,0,.8)
 assert(hypot(ride.x-bx,ride.z-bz)>1)
 for(let i=0;i<60&&driver.speed>.12;i++)driver.update(.016,0,-.8)
 assert(driver.exit())
 for(let i=0;i<80;i++)driver.update(.016,0,0)
 assert(!driver.active&&north.safe(player.x,player.z,0))
 assert(qa.arriveStockholm(stops[1]))
 const seat=north.apron.find(b=>b.floor<0&&b.x===S-90)
 assert(seat)
 qa.warp(seat.x,seat.z+.644,0)
 qa.keys.add('KeyW');tick(22);qa.keys.delete('KeyW')
 tick(2)
 assert.equal(qa.seat.stage,'rest')
 qa.keys.add('KeyS');tick(22);qa.keys.delete('KeyS')
 assert.equal(qa.seat.stage,'free')
 assert.equal(player.level,stops[1].y)
 assert(qa.arriveStockholm(stops[0]))
 console.log('PASS Stockholm bike pickup, riding and dismounting, lower level bench and stand')
 // Take the dedicated bicycle from the south approach over Slussbron.
 const lampBike=north.city.fleet.find(m=>m.bike&&m.z-S>1427&&m.z-S<1429&&m.x-S> -178&&m.x-S< -174)
 assert(lampBike,'Slussen bike')
 const X=lampBike.x-S,Z=lampBike.z-S,a=lampBike.angle
 qa.warp(S+X+1.52*cos(a),S+Z-1.52*sin(a),a+Math.PI/2)
 player.level=0
 assert(driver.choose(true)===lampBike&&driver.enter(),'board at Slussbron')
 for(let j=0;j<70;j++)driver.update(.016,0,0)
 let maxY=0,passed=false
 for(let j=0;j<1580;j++){
   driver.update(.016,0,1)
   const x=player.x-S,z=player.z-S
   player.level=qa.stockholmFloor(player.x,player.z,player.level)
   const u=cos(a)*(x-X)-sin(a)*(z-Z)
   assert(Math.abs(player.level-lampBike.mesh.position.y)<.06,'wheel/road separation')
   maxY=Math.max(maxY,player.level)
   if(u>141){passed=true;break}
 }
 assert(passed&&maxY>3.6&&player.level<.09,'bridge grade '+maxY+' at '+(player.x-S)+', '+(player.z-S))
 for(let j=0;j<300&&driver.speed>.23;j++)driver.update(.016,0,-.8)
 assert(driver.exit())
 for(let i=0;i<80;i++)driver.update(.016,0,0)
 assert(!driver.active)
 console.log('PASS Slussbron cycle crossing with measured wheel height')
 assert(qa.arriveStockholm(stops[0]))
 const down=()=>{
   qa.keys.add('KeyW');tick(124);qa.keys.delete('KeyW')
   console.log('Stairs',player.x-S,player.level,player.z-S)
   assert(player.x-S>-104&&Math.abs(player.level+4.48)<.1)
 }
 down()
 el('reset').click();tick()
 assert.equal(player.x,stops[0].spawn[0])
 for(const dest of stops){
   assert(qa.arriveStockholm(dest),dest.label)
   tick(3)
   assert(Math.abs(player.level-dest.y)<.2,dest.label+' height')
   assert.equal(el('street').textContent,dest.label)
   assert(camera.position.y>player.level)
 }
 // The last arrival is Katarinahissen. Try each pair of entrance pads.
 assert(player.level>35)
 const pickLanding=()=>{
   el('stockLift').onclick({detail:1})
   el('stockLift').onclick({detail:2})
   assert(el('floorPicker').open)
   const buttons=el('.liftStops').children
   assert.equal(buttons.length,2)
   assert.equal(buttons.filter(b=>b.disabled).length,1)
   buttons.find(b=>!b.disabled).click();tick(2)
   assert(!el('floorPicker').open)
 }
 const changeFloor=()=>{
   assert(!el('stockLift').hidden)
   el('stockLift').click();tick(2)
 }
 pickLanding();assert.equal(player.level,0)
 changeFloor();assert(player.level>35)
 qa.warp(S-236.57,S+1613.9,0);tick(2)
 pickLanding();assert.equal(player.level,0)
 changeFloor();assert(player.level>35)
 assert(qa.arriveStockholm(stops[3]))
 qa.keys.add('KeyW');tick(145);qa.keys.delete('KeyW')
 assert(Math.abs(player.level)<.15)
 assert(north.life.pool.length<=32)
 el('globe').click();tick()
 el('findMap').click();tick()
 const mma=el('suggestions').children.find(b=>b.textContent==='Spawn · Malmö C · Börshuset')
 assert(mma)
 mma.click();tick(2)
 assert(!qa.stockActive&&el('picker').hidden&&qa.outside.block.visible&&!north.city.group.visible)
 assert.equal(camera.far,2190) // Malmö skyline is back, including Turning Torso
 assert.equal(el('city').textContent,'Malmö Central')
 console.log('PASS Stockholm map jump, on foot descent, reset, every arrival, the Slussen and Mosebacke lifts, Soltrappan and return to Malmö')
}

// Keep the actual station actors and their scenery under observation for
// 42 seconds of simulation. No per-walker assignment or behavior overrides.
// The separate browser run also exercises the camera cull and live traffic.
{
 const {density}=await import('../src/crowd.js')
 const residents=qa.outside.people,group=residents.slice(0,13)
 el('reset').click();tick(2)
 qa.warp(-4,17,0)
 tick(3)
 const seen=new Set(),looks=group.map(p=>p.identity)
 let spacing=Infinity,phones=0,waiting=0
 for(let n=0;n<1470;n++){
   density(residents,player,0,0)
   for(const p of group){p.g.visible=true;p.detail(false)}
   reactions.update(1/35,true)
   for(let j=0;j<group.length;j++){
     const p=group[j]
     assert.equal(p.identity,looks[j])
     if(p.chat?.with?.chat?.with===p)seen.add('pair')
     if(p.resting?.stage==='rest'){
       assert(outside.boxes.some(b=>b.kind==='bench'&&b.taken&&Math.hypot(p.x-b.x,p.z-b.z)<.66))
       seen.add('seated')
     }
     if(p.phone?.visible)phones++
     if(p.routine&&p.level>.5)seen.add('stairs')
     if(p.routine?.index===1&&p.z>=30.89)seen.add('across')
     if(p.routine?.index===0&&p.routine?.checks>0)waiting++
     if(p.routine?.index===1&&p.z>22&&p.z<26){
       seen.add('zebra')
       assert(Math.min(Math.abs(p.x+17),Math.abs(p.x-29))<1.38)
     }
     for(let k=j+1;k<group.length;k++)spacing=Math.min(spacing,Math.hypot(p.x-group[k].x,p.z-group[k].z))
   }
 }
 assert(spacing>.705&&phones>8&&waiting>22,JSON.stringify({spacing,phones,waiting}))
 for(const key of ['pair','seated','stairs','across','zebra'])assert(seen.has(key),key)
 el('reset').click();tick(2)
 assert(group.every(p=>!p.chat&&!p.resting&&!p.phone?.visible&&!p.mind.events.length))
 console.log('PASS station pair, seat, phone, station steps, curb wait and marked crossing, minimum separation',spacing.toFixed(2))
}
