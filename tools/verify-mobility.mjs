// Run from the game checkout: node tools/verify-mobility.mjs
// Real Three objects + ride input on a synthetic, level scene. No GPU,
// production package, account, personal imagery or network dependency.
import './malmo/headless.mjs'
import assert from 'node:assert/strict'
import * as T from 'three'
const {ride}=await import('../src/ride.js')
const {startFleet,vehicleFits}=await import('../src/play/mobility.js')
const {fleetMesh,fleetDetail}=await import('../src/play/garage.js')
const {afloat,automaticBerth,coastalBerth}=await import('../src/play/coast.js')
const {vehicleSizes}=await import('../src/play/catalog.js')
const {engineNote,sound}=await import('../src/soundscape.js')
const {cos,sin,hypot,PI}=Math

function scene(crash){
  const outside={fleet:[],boxes:[],people:[],scene:new T.Scene()}
  const player={g:new T.Group(),body:new T.Group(),trunk:new T.Group(),limbs:[],
    x:140,z:2.41,level:0,angle:0,stride:0,pace:0,swimming:false}
  const notices=[]
  const driver=ride(outside,player,t=>notices.push(t),crash)
  const run=(n,steer=0,power=0)=>{
    for(let i=0;i<n;i++)driver.update(1/60,steer,power)
  }
  function board(m){
    assert(driver.choose(true)===m&&driver.enter(),m.kind+' must be boardable')
    run(110)
    assert.equal(driver.phase,'driving')
    assert(driver.occupied===m)
  }
  function exit(){
    assert(driver.exit())
    run(110)
    assert.equal(driver.phase,'foot')
  }
  return {outside,player,driver,board,exit,run,notices}
}
const speeds={}
for(const [kind,[l,w,h]] of Object.entries(vehicleSizes)){
  const spec=vehicleFits(kind)
  if(kind==='bicycle'||kind==='bus')continue // existing templates require native source models
  const mesh=fleetMesh(kind,2)
  const box=new T.Box3().setFromObject(mesh).getSize(new T.Vector3())
  assert(box.x<l+.04&&box.z<w+.04,kind+' bounds '+box.toArray())
  if(!spec.boat)assert(box.y<h+.04)
  let draws=0,triangles=0
  mesh.traverse(o=>{
    if(!o.isMesh)return
    draws++
    triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3
  })
  assert(draws<=5&&triangles<4400,kind+' full-detail budget')
  if(['compact','estate','ev','petrol','sport','police','van','truck'].includes(kind)){
    const m={mesh,kind}
    fleetDetail(m,true)
    assert(m.distantBody.visible&&m.distantBody.children.length===1)
    assert(m.distantBody.children[0].geometry.index.count/3<triangles)
    assert(mesh.children[0].layers.mask===0)
    m.shell={};fleetDetail(m,true)
    assert(!m.distantBody.visible&&mesh.children[0].layers.mask===1)
    m.shell=null;fleetDetail(m,true);fleetDetail(m,false)
    assert(!m.distantBody.visible&&mesh.children[0].layers.mask===1)
  }
  if(spec.boat)continue
  const {driver,board,exit,run,outside}=scene()
  const m=driver.install(kind,{x:140,z:1,id:'demo',angle:0})
  assert(m)
  assert(!driver.install(kind,{x:146,z:1,id:'demo',angle:0}),'duplicate id')
  board(m)
  run(180,0,1)
  assert(m.x>142,kind+' must move')
  speeds[kind]=m.speed
  const note=engineNote(m,m.speed,.5)
  assert(note&&note.rate>0)
  run(16,.73,.6)
  assert(m.angle<-.005,kind+' must turn')
  driver.pose()
  for(let i=0;i<120&&m.speed>.1;i++)run(1,0,-1)
  assert(m.speed<=.1,kind+' service brake')
  run(165)
  exit()
  assert(driver.remove(m)&&!driver.remove(m))
  assert.equal(outside.boxes.length,0)
  assert.equal(outside.fleet.length,0)
}
assert(speeds.sport>speeds.ev&&speeds.ev>speeds.petrol&&speeds.estate>speeds.compact)
assert(speeds.motorcycle>speeds.scooter&&speeds.van>speeds.truck&&speeds.truck>speeds.forklift)
assert.equal(vehicleFits('airplane'),null)
console.log('PASS distinct power, boarding, turning, exit and bounded coachwork')

for(const angle of [0,.31,PI/4,PI/2,PI]){
  const {driver,outside}=scene(),apron=[]
  const at=(d,id)=>({id,x:140+sin(angle)*d,z:1+cos(angle)*d,angle})
  const a=driver.install('sport',at(1.42,'demo'),[apron])
  const b=driver.install('ev',at(-1.42,'rival'),[apron])
  assert(a&&b&&driver.seat(a))
  b.rider=true
  assert(driver.position(b,b.x+.09*cos(angle),b.z-.09*sin(angle),angle))
  assert(!driver.position(b,a.x,a.z,angle),'occupied lane')
  assert(driver.remove(a)&&driver.remove(b))
  assert.equal(driver.phase,'foot')
  assert.equal(apron.length+outside.boxes.length,0)
}
{
  const {driver,outside}=scene()
  let tyres=0,wreck=0
  outside.restoreTyres=()=>tyres++
  outside.restoreWreck=()=>wreck++
  const m=driver.install('van',{x:140,z:1,id:'workshop',angle:0})
  assert(!driver.repair(m,.05))
  m.wrecked=true;m.tyres=new Set([1])
  assert.equal(driver.condition(m),0)
  for(let i=0;i<30;i++)assert(driver.repair(m,.05))
  assert(driver.condition(m)>0&&driver.condition(m)<1)
  for(let i=0;i<100;i++)driver.repair(m,.05)
  assert.equal(driver.condition(m),1)
  assert.equal(tyres,1);assert.equal(wreck,1)
}
console.log('PASS rotated lanes, pilot clearance, temporary ride cleanup and repair bindings')

{
  const {driver,outside,board,run,exit}=scene()
  // Gear supplies this same cargo/solid interface in the full game.
  const box={x:142.45,z:1,w:.86,d:.86,h:.82,cargo:true,liftable:true,
    lift(x,y,z){Object.assign(this,{x,y,z,broken:true,lifted:true})},
    release(x,y,z){Object.assign(this,{x,y,z,broken:false,lifted:false})}}
  box.wall=box
  outside.cargo=new Set([box]);outside.boxes.push(box)
  const f=driver.install('forklift',{x:140,z:1,id:'lift',angle:0})
  board(f)
  assert.equal(driver.forkTarget,box)
  driver.hoist();run(62)
  assert(box.lifted&&box.y>1&&f.forks.position.y>1)
  run(125,0,1);run(60)
  assert(f.x>143&&box.x>f.x+1)
  const solid={x:f.x+2.56,z:f.z,w:.65,d:.65,h:1.55}
  outside.boxes.push(solid)
  driver.hoist();run(60)
  assert(box.lifted,'do not unload through a wall')
  outside.boxes.pop()
  driver.hoist();run(60)
  assert(!box.lifted&&!box.broken&&box.x>f.x+2.25&&box.y===0)
  driver.hoist();run(60)
  assert(box.lifted)
  const wall={x:f.x+2.94,z:f.z,w:.08,d:10,h:3}
  outside.boxes.push(wall)
  f.speed=f.vx=4.5
  run(3,0,1)
  assert(f.unsteady&&f.wear&&!box.lifted&&!box.broken,'hard contact through raised cargo')
  assert(box.x+box.w/2<=wall.x-wall.w/2,'release on clear side only')
  run(100)
  exit()
}
console.log('PASS cargo pickup, travel, blocked release, deposit, collision and exit')

const patch={surface:'water',ring:[[7,-24],[31,-24],[31,24],[7,24]]}
const pkg={id:'basin',street:{patches:[patch]}}
const site={id:'basin',kind:'area',bounds:[-34,-26,34,26],reserve:[],spawn:[-7,0]}
const launch={kind:'speedboat',id:'launch',x:9,z:6,turn:85}
const berth=coastalBerth(pkg,site,launch)
assert(berth&&berth.index===0&&berth.x<7)
assert(!coastalBerth(pkg,site,{...launch,x:6}))
assert(!coastalBerth(pkg,site,{...launch,z:-18}))
assert(!coastalBerth(pkg,site,launch,[{x:6.1,z:6,w:.8,d:.8}]))
const automatic=automaticBerth(pkg,site)
assert.equal(automatic.kind,'jetski')
assert.deepEqual(automaticBerth(pkg,site),automatic)
assert(!automaticBerth(pkg,site,[launch]),'explicit placement wins')
assert(!automaticBerth(pkg,site,[],[{x:0,z:0,w:1,d:52}]),'island shore inaccessible')
assert(automaticBerth(pkg,{...site,bounds:[-90,-90,90,90]},[],[],null,undefined,true),'defer existing flood')
assert(!automaticBerth({street:{patches:[{...patch,surface:'lawn'}]}},site))
assert(!automaticBerth({street:{patches:[{...patch,ring:[[7,0],[11,0],[11,4],[7,4]]}]}},site))
console.log('PASS pure berth validation, flood reachability, explicit override and no ornamental water')

const water={}
for(const rows of [[{...launch,access:berth}],[]]){
  const {driver,player,outside,board,exit,run}=scene()
  const angle=.437,c=cos(angle),s=sin(angle)
  const world=(u,v)=>[140+u*c+v*s,1-u*s+v*c]
  const here=(x,z)=>[(x-140)*c-(z-1)*s,(x-140)*s+(z-1)*c]
  const [startX,startZ]=world(...site.spawn)
  const asset={pkg,site,world,here,startX,startZ,angle,blocks:[],play:rows.length?{vehicles:rows}:null}
  if(!rows.length){
    const removeEmpty=startFleet(driver,{...asset,play:{vehicles:[]}},[])
    assert.equal(outside.fleet.length,0,'no override after checked plan omits unsafe water')
    removeEmpty()
  }
  const remove=startFleet(driver,asset,[])
  const [m]=outside.fleet,d=m.landing
  assert.equal(outside.fleet.length,1)
  assert.equal(m.kind,rows.length?'speedboat':'jetski')
  assert(hypot(...here(m.x,m.z))>7)
  const duplicate=startFleet(driver,asset,[])
  assert.equal(outside.fleet.length,1)
  duplicate()
  Object.assign(player,{x:d.x,z:d.z})
  const port=driver.marina
  assert(port.atDock()===d&&port.canBoard(m))
  assert(port.climb(d))
  for(let i=0;i<92;i++)port.swim(0,0,1/60)
  assert(player.swimming&&port.canBoard(m))
  for(let i=0;i<8;i++){
    const t=i*Math.PI/4,cam={x:player.x+6*sin(t),y:2,z:player.z+6*cos(t),pitch:-.2}
    port.protect(cam,null)
    assert(m.basin.wet(cam.x,cam.z,.3),'swim camera stays on the water side')
  }
  assert(port.climb(d))
  for(let i=0;i<92;i++)port.swim(0,0,1/60)
  assert(!player.swimming)
  board(m)
  assert(driver.exit())
  run(32)
  outside.boxes.push({x:d.x,z:d.z,w:.65,d:.65,h:1.4})
  run(72)
  assert(driver.driving,'occupied landing aborts disembarkation')
  outside.boxes.pop()
  exit()
  assert(!player.swimming&&hypot(player.x-d.x,player.z-d.z)<.01)
  board(m)
  run(105,0,1)
  assert(hypot(player.x-d.x,player.z-d.z)>6)
  water[m.kind]=m.speed
  port.update(.04,true,m)
  assert(outside.scene.getObjectByName('Surface wake').count>0)
  exit()
  assert(player.swimming&&port.canBoard(m))
  const start=[player.x,player.z]
  for(let i=0;i<6;i++)port.swim(.018*cos(angle),-.018*sin(angle),1/60)
  assert(hypot(player.x-start[0],player.z-start[1])>.04)
  board(m)
  run(700,0,1)
  assert(afloat(m.kind,m.x,m.z,m.angle,m.basin.wet))
  assert(m.speed<.5,'bank stops forward motion')
  run(98,-.6,-1)
  assert(m.speed<-.5,'free to reverse from bank')
  remove()
  assert.equal(outside.fleet.length+port.docks.length,0)
}
assert(water.jetski>water.speedboat)
console.log('PASS rotated creator waters, shore exit, swimming, remount, wake handling, bank and reset')

// Stage the closing speed and the gap only. Every following move uses the
// normal occupied and unoccupied controllers, including the 90 Hz sweeps.
// The articulated and pedal frames below stand in for the two city-only
// mesh templates. Their hinge, spans, controls and contact code are real.
function frame(world,kind,x=140,id=kind){
  const {outside,driver}=world
  const spec=vehicleFits(kind),mesh=new T.Group()
  const m={kind,id,x,z:1,angle:0,...spec,mesh,wall:{h:spec.height}}
  function body(group,length,z){
    const part=new T.Mesh(new T.BoxGeometry(spec.width,1,length),new T.MeshStandardMaterial())
    part.position.set(0,.61,z);group.add(part)
  }
  if(m.bus){
    m.front=new T.Group();m.joint=new T.Group();m.tail=new T.Group()
    m.tail.position.z=-1.475
    mesh.add(m.front,m.joint,m.tail)
    body(m.front,10,3.75);body(m.tail,7.2,-3.6)
    m.spans=Array.from({length:10},()=>({h:3.1}));m.wall=m.spans[0]
  }else{
    body(mesh,spec.length,0);mesh.children[0].rotation.y=PI/2
  }
  driver.attachFleet({vehicles:[m]},outside.boxes)
  return m
}
function near(world,kind,x=140,id=kind,basin){
  if(kind==='bicycle'||kind==='bus')return frame(world,kind,x,id)
  const landing={x,z:2.41,edgeX:x,edgeZ:2.15,nx:0,nz:1}
  return world.driver.install(kind,{x,z:1,id,angle:0,basin,landing})
}
function start(world,m){
  if(m.bus)Object.assign(world.player,{x:m.x+2.81,z:-1.3})
  world.board(m)
}
// Use a real installed car and collision slices. Stage the initial motion
// so contact angle, rather than a change in launch time, controls the case.
function strip(speed,angle=0,tesla=false){
  const losses=[],offences=[],edits=[]
  const world=scene((m,loss,total)=>losses.push({m,loss,total}))
  const {outside,driver}=world
  const m=driver.install(tesla?'sport':'ev',{id:'driver',x:140,z:1,angle})
  if(tesla)Object.assign(m,{tesla,spec:null,landings:0})
  assert(driver.seat(m))
  outside.onTrafficOffence=(kind,car,target)=>offences.push({kind,car,target})
  outside.buildingImpact=hit=>edits.push(hit)
  Object.assign(m,{speed,vx:speed*cos(angle),vz:-speed*sin(angle)})
  return {...world,m,losses,offences,edits}
}
for(const side of [-1,1])for(const tesla of [false,true]){
  const {driver,run,outside,m,losses,offences,edits}=strip(18,-.24*side,tesla)
  const z=1+side*(.965+sin(.24)*2.25+.072)
  outside.boxes.push({x:170,z,d:.05,w:130,h:8})
  const cues=[],play=sound.play
  sound.play=kind=>cues.push(kind)
  let firstX,lastX
  for(let i=0;i<60;i++){
    run(1,side*.26,18/m.spec.top)
    if(driver.stats.sparks){
      firstX??=m.x;lastX=m.x
      assert(driver.stats.sparks<=48)
    }
    assert(!m.stunt&&!m.tumble&&!m.inverted&&!m.braking)
    assert(Math.abs(z-m.z)>m.width*.5,'stays on this side of the wall')
  }
  assert(m.x>155&&m.speed>16&&lastX-firstX>10,'moves along wall with continuing sparks')
  sound.play=play
  assert(cues.length>=2&&cues.length<=4&&cues.every(k=>k==='scrape'),'bounded scrape sound only')
  assert(driver.stats.scrapes===1&&!driver.stats.impacts&&!driver.stats.shattered)
  assert.equal(losses.length+offences.length+edits.length,0)
  assert(m.wear.scuffs[side===1?'right':'left']>0)
  assert(m.shell.parts.some(({g,original})=>g.attributes.position.array.some((p,i)=>
    Math.abs(original.attributes.position.array[i]-p)>.003)),'rub visible on the private body mesh')
  assert(!m.wear.power&&!m.wear.steer&&!m.wear.grip&&!m.wear.axles)
  run(66,-side*.36,0)
  assert(!driver.stats.sparks&&Math.abs(z-m.z)>1.5,'can steer away')
  driver.reset()
  assert(!m.wear&&!driver.stats.sparks&&!driver.stats.scrapes)
}
console.log('PASS sustained side scrapes, contact sparks, cosmetic wear, steering clear, no HP, surface cut, offence or boost')
const wall={x:142.6,z:1,w:.15,d:22,h:7}
for(const ob of ['wall','car','person','nudge','uncut']){
  const {driver,run,outside,m,offences,edits}=strip(ob==='nudge'?2:13)
  const p={x:142.6,z:1}
  if(ob==='wall'||ob==='uncut')outside.boxes.push(wall)
  if(ob==='uncut')outside.buildingImpact=()=>null
  if(ob==='person'||ob==='nudge')outside.people.push(p)
  const other=ob==='car'&&near({driver},'petrol',145)
  run(26)
  assert.equal(offences.length,ob==='nudge'||ob==='uncut'?0:1,ob)
  if(ob==='nudge')assert(p.gentle&&driver.stats.bumps===1)
  if(!offences.length)continue
  const [{kind,car,target}]=offences
  assert.equal(car,m)
  assert.equal(kind,ob==='person'?'person':'collision')
  if(ob==='person')assert.equal(target,p)
  if(ob==='wall')assert.equal(target,edits[0])
  if(ob==='car')assert.equal(target.vehicle,other)
}
for(const vx of [5,17]){
  const {run,outside,m,losses,offences}=strip(18)
  const hits=[]
  const unit={x:145,z:1,length:4.5,width:1.9,angle:0,vx,vz:0,impact:v=>hits.push(v)}
  for(let i=-2;i<=2;i++)outside.boxes.push({x:unit.x+i*.9,z:1,w:.9,d:1.9,h:1.6,kind:'response',responseUnit:unit})
  run(8)
  assert(!offences.length)
  if(vx===5)assert(hits.length===1&&hits[0]>12&&hits[0]<13)
  else assert(!hits.length&&!losses.length&&m.speed>16,'co-moving unit')
}
console.log('PASS player damage and pedestrian reporting, nudge and unconfirmed surface exclusions, relative response contacts')
for(const ob of ['minor','parking','low barrier','tall wall','trapped']){
  const {run,outside,m,losses}=strip(ob==='parking'?3:31,0,true)
  const bin={kind:'bin',model:new T.Group(),x:142.9,z:1,w:.4,d:.4,h:.9}
  outside.boxes.push(ob==='minor'?bin:{...wall,h:ob==='low barrier'?1.4:7})
  if(ob==='trapped')outside.boxes.push({...wall,x:137.4})
  run(9)
  if(ob==='minor')assert(bin.broken&&m.speed>29&&!m.stunt&&!losses.length)
  if(ob==='parking')assert(!m.stunt&&!m.tumble&&!m.totaled)
  if(ob==='trapped')assert(!m.stunt&&m.totaled&&losses[0].total)
  if(ob==='low barrier'||ob==='tall wall'){
    assert.equal(m.stunt?.direction,ob==='low barrier'?1:-1)
    run(125)
    assert(!m.stunt&&m.landings===1&&!losses.length&&!m.wear)
  }
}
console.log('PASS Roadster knocks minor props aside, parks, boosts over or away from hard contacts and crashes when trapped')
const basin={wet:(x,z,r)=>x+r<180&&x-r>101&&Math.abs(z)+r<16,y:-1.3,dry:()=>true}
for(const [kind,speed] of Object.entries({bus:16,bicycle:6.1,scooter:6.4,motorcycle:19,forklift:4.54,speedboat:15,jetski:16})){
  const world=scene(),{outside,driver,run}=world
  const m=near(world,kind,140,kind,basin)
  start(world,m)
  const root=m.front||m.mesh,original=root.children[0].geometry
  const pos=original.attributes.position.array.slice()
  if(m.boat){
    const q=m.length*.2
    m.x=180-q*2-hypot(q,m.width)*.5-.076
  }else outside.boxes.push({x:m.x+m.length/2+.065,z:m.z,w:.048,h:3,d:18})
  m.speed=m.vx=speed
  run(2,0,1)
  assert(driver.stats.impacts>0&&driver.stats.dents===1,kind+' single hard contact')
  assert(driver.condition(m)<1&&m.wear?.zones.front>0,kind+' local wear')
  assert(m.shell.parts.some(({g,original})=>g.attributes.position.array.some((p,i)=>
    Math.abs(original.attributes.position.array[i]-p)>.002)),kind+' bends a private mesh')
  assert.deepEqual(original.attributes.position.array,pos,kind+' template preserved')
  assert(!m.inverted&&!m.tumble,kind+' no car flip')
  if(m.bike)assert.equal(driver.phase,'tumble',kind+' unseats after a hard impact')
  else assert(m.unsteady>.18&&Math.abs(m.hitYaw)>.09,kind+' temporary loss of control')
  run(95)
  assert(Math.abs(m.angle)>.025,kind+' impact changes heading')
  if(m.bike)assert(m.flat&&!driver.active&&Math.abs(m.roll)>1.1,kind+' settles on side')
  else assert(!m.unsteady&&driver.driving,kind+' control returns')
  if(m.boat)assert(afloat(kind,m.x,m.z,m.angle,basin.wet)&&Math.abs(m.roll)<.43)
  driver.reset()
  assert(!m.wear&&!m.flat&&driver.condition(m)===1&&root.children[0].geometry===original,kind+' reset')
}
console.log('PASS hard contact, bounded yaw/control loss, frame damage and restoration on all non-car classes')

for(const [kind,other,speed] of [
  ['ev','motorcycle',17],['motorcycle','ev',18],['scooter','compact',6.9],['bicycle','scooter',6],
  ['forklift','compact',4.4],['bus','truck',15],['bus','bus',15],['truck','bus',13],
  ['speedboat','jetski',16],['jetski','speedboat',16]
]){
  const world=scene(),{driver,run}=world
  const a=near(world,kind,140,'active',basin)
  const b=near(world,other,140+(a.length+vehicleFits(other).length)/2+.11,'parked',basin)
  assert(a&&b,kind+' to '+other)
  start(world,a)
  const x=b.x,z=b.z
  a.speed=a.vx=speed
  run(12,0,0)
  assert(hypot(b.x-x,b.z-z)>.025,kind+' moves '+other)
  assert(a.speed<speed-.08,kind+' loses speed on '+other)
  assert(a.wear||b.wear,kind+' to '+other+' has local wear')
  run(300)
  for(const m of [a,b]){
    if(m.boat)assert(afloat(m.kind,m.x,m.z,m.angle,basin.wet)&&!m.inverted)
    assert(Number.isFinite(m.x+m.z+m.angle+m.vx+m.vz),kind+' finite '+m.kind)
  }
}
console.log('PASS reciprocal car, two-wheeler, forklift, bus and watercraft contacts')

for(const kind of ['scooter','motorcycle','bicycle','bus','forklift','speedboat','jetski']){
  const world=scene(),{outside,driver,run}=world
  const m=near(world,kind,140,kind,basin)
  start(world,m)
  if(m.boat){
    const q=m.length*.2
    m.x=180-q*2-hypot(q,m.width)*.5-.04
  }else outside.boxes.push({x:m.x+m.length/2+.03,z:m.z,w:.048,h:3,d:18})
  m.speed=m.vx=.75
  run(40,0,.03)
  assert(driver.driving&&!m.unsteady&&!m.wear,kind+' parking speed is not a crash')
}
{
  const world=scene(),{driver,run}=world
  const limit={...basin,boundary:(x,z)=>180-x}
  const jet=near(world,'jetski',140,'edge',limit)
  start(world,jet)
  const q=jet.length*.2
  jet.x=180-q*2-hypot(q,jet.width)*.5-.04
  jet.speed=jet.vx=19
  run(18,0,1)
  assert(afloat(jet.kind,jet.x,jet.z,jet.angle,limit.wet)&&!jet.wear&&!driver.stats.impacts)
}
console.log('PASS gentle nudges and playable water limits do not cause wear')
