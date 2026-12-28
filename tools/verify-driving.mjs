// Fast deterministic input, contact and renderer-independent effect probes.
// See verify-game.mjs for the real fleet and verify-driving.py for the browser.
import assert from 'node:assert/strict'
import * as T from 'three'
import {models,startMotion,chassis} from '../src/chassis.js'
import {controls} from '../src/controls.js'
import {approach,boxContact,resolveImpact,settle,destabilise,crashHealth} from '../src/impact.js'
import {tracks,rearLights,tailSignal} from '../src/drive-effects.js'
import {boomRange,streetRig} from '../src/chase-camera.js'
import {engineNote,sound} from '../src/soundscape.js'
const h=1/90
const car=(kind='ev',angle=0,x=0,z=0)=>{
  const m={x,z,angle,length:4.5,width:1.93,spec:models[kind],tesla:kind==='roadster'}
  startMotion(m)
  return m
}
const run=(m,t,turn,gas,rec=()=>{})=>{
  for(let i=0;i<Math.round(t/h);i++){
    chassis(m,turn,gas,h)
    m.x+=h*m.vx;m.z+=h*m.vz
    rec(m)
  }
}
const times={}
for(const [kind,[low,high,top]] of Object.entries({
  ev:[9,12,55],petrol:[9,12,47],compact:[9,12,43],estate:[10,13,51],
  sport:[5,7,77],roadster:[3.5,4.5,77],van:[13,17,39],truck:[19,29,28],police:[7,9,57]
})){
  const m=car(kind)
  let t=0
  run(m,.2,0,1)
  const first=m.speed
  run(m,.2,0,1)
  assert(m.speed-first>first*1.35,kind+' progressive launch')
  for(t=.4;t<35&&m.speed<100/3.6;t+=h)chassis(m,0,1,h)
  times[kind]=Number(t.toFixed(2))
  assert(t>=low&&t<=high,kind+' 0–100 km/h in '+t)
  run(m,32,0,1)
  assert.equal(m.speed,top)
  run(m,24,0,.51)
  assert.equal(m.speed,m.spec.top*.51)
  run(m,1,0,.51)
  assert(!m.braking)
  m.lights=rearLights(new T.Group())
  const held=m.speed
  run(m,.5,0,0);tailSignal(m,true)
  assert(m.speed<held&&m.speed>held*.9&&!m.braking&&!m.lights.userData.stop)
  run(m,.16,0,-1);tailSignal(m,true)
  assert(m.speed>0&&m.braking&&m.lights.count===2&&m.lights.userData.stop)
  for(let i=0;i<400&&m.speed>0;i++)chassis(m,0,-1,h)
  assert.equal(m.speed,0)
  run(m,.18,0,-1);tailSignal(m,true)
  assert(!m.speed&&m.lights.count===2,'pause before reverse')
  run(m,8,0,-1);tailSignal(m,true)
  assert.equal(m.speed,-m.spec.reverse)
  assert(!m.braking&&m.lights.count===4)
  run(m,.45,0,0)
  assert(m.speed<-.8*m.spec.reverse&&!m.braking)
  run(m,10,0,0)
  assert.equal(m.speed,0)
  run(m,4,0,.04)
  assert.equal(m.speed,.04*top,'low setpoint holds')
}
assert(times.roadster<times.sport&&times.sport<times.ev&&times.ev<times.petrol)
console.log('PASS launch, top speed, speed hold, lift-off, braking, reverse, lights. 0–100 km/h seconds',times)
{
  const view={setPointerCapture(){}}
  const api=controls(view,{paused:()=>false,driving:()=>true,aim(){},look(){},exit(){}})
  const width=globalThis.innerWidth
  globalThis.innerWidth=390
  let clock=0
  const finger=(type,id,x,y=560)=>view[type==='lostpointercapture'?'onlostpointercapture':'onpointer'+type]({timeStamp:clock+=15,
    pointerId:id,clientX:x,clientY:y,pointerType:'touch'})
  const read=()=>api.motion(h,true)
  for(const end of ['up','cancel','lostpointercapture']){
    finger('down',1,72)
    finger('move',1,80,503)
    assert.deepEqual(read(),[0,1])
    finger('move',1,92,503)
    const trim=read()[0]
    assert(trim>0&&trim<.2,'small corrections stay small')
    finger('move',1,119,503)
    assert.deepEqual(read(),[1,1],'one-thumb full lock')
    finger('down',2,300)
    finger('move',2,301,530)
    assert.deepEqual(read(),[1,1],'vertical look keeps solo steering')
    finger('move',2,249,530)
    assert.deepEqual(read(),[-1,1])
    finger(end,2,249,530)
    assert.deepEqual(read(),[0,1],'no steering snap after handoff')
    finger('move',1,10,541)
    const slow=read()
    assert(slow[0]===-1&&slow[1]>.1&&slow[1]<.3,'a fresh sweep steers without a re-grip')
    finger('down',2,310);finger('move',2,366)
    assert.deepEqual(read(),[1,slow[1]])
    finger('up',1,10,541)
    finger('down',1,81);finger('move',1,24,619)
    finger('up',2,366)
    assert.deepEqual(read(),[0,-1],'right-first handoff preserves reverse')
    finger('up',1,24,619)
    assert.deepEqual(read(),[0,0])
  }
  api.reset()
  if(width==null)delete globalThis.innerWidth
  else globalThis.innerWidth=width
  console.log('PASS touch dead zone, progressive steering, one thumb, split wheel release, cancellation and re-grip')
}
for(const kind of ['sport','ev','petrol']){
  const m=car(kind)
  m.vx=m.speed=18
  let peak=0
  run(m,.47,.94,1,m=>{peak=Math.max(peak,m.skid)})
  assert(peak>.15)
  const yaw=m.angle
  run(m,.58,0,1)
  assert(Math.abs(yaw-m.angle)<.18&&m.angle<-.25&&Math.abs(m.turn)<.002&&!m.slide)
  const after=m.angle
  run(m,.37,0,1)
  assert(Math.abs(m.angle-after)<.001,'no unwanted auto-straightening')
  run(m,.54,-.95,1)
  assert(m.turn>.3&&m.angle>after+.14)
  run(m,.52,1,-1)
  assert(m.turn<-.4&&m.slide&&m.braking&&m.brakeSlide>0)
  run(m,.66,0,.32)
  assert(!m.slide&&Math.abs(m.turn)<.001)
  const light=car(kind),heavy=car(kind)
  light.vx=heavy.vx=light.speed=heavy.speed=34
  run(light,1,.2,1);run(heavy,1,.7,1)
  assert(Math.abs(light.turn)<.35*Math.abs(heavy.turn)&&!light.slide&&!heavy.slide)
}
console.log('PASS opposing fast turns, intentional brake drift, neutral recovery')
const wall={x:2.27,z:0,w:.05,d:32}
for(const [vx,vz,kind] of [[.84,0,'brush'],[4,20,'scrape'],[11,14,'angled'],[14,4,'direct']]){
  const q={nx:1,nz:0}
  assert.equal(approach({vx,vz},null,q).kind,kind)
  assert.equal(approach({vx:vx+12,vz},{vx:12},q).kind,kind,'relative velocity')
}
for(const angle of [0,.38,-.74,1.33]){
  const m=car('ev',angle)
  const into=18*Math.cos(angle)
  m.vx=into;m.vz=-18*Math.sin(angle)
  const q=boxContact(m,2.25-2.25*Math.cos(angle)-.965*Math.abs(Math.sin(angle))+.04,0,angle,wall)
  assert(q&&q.nx>.99)
  const f=resolveImpact(m,null,q)
  assert(Math.abs(f.closing-into)<.001&&!f.total)
  if(angle===1.33)assert(f.kind==='scrape'&&Math.abs(m.vz)>17&&Math.abs(m.vx)<.01&&!f.first.torque)
  assert(!resolveImpact(m,null,q),'a separating pair cannot add energy')
}
const a=car('ev'),b=car('petrol',Math.PI,4.51)
a.vx=20;b.vx=-18
const pair=resolveImpact(a,b,boxContact(a,.03,0,0,{vehicle:b}))
assert(pair.total&&a.vx<0&&b.vx>0&&pair.first.loss<pair.second.loss)
const c=car(),d=car('petrol',Math.PI/2,3.21,.32)
c.vx=13
const side=resolveImpact(c,d,boxContact(c,.04,0,0,{vehicle:d}))
assert(!side.total&&Math.abs(side.second.lateral)>.96&&Math.abs(side.second.torque)>.1)
assert.equal(crashHealth(100,30,true),10)
assert.equal(crashHealth(6,30,true),6)
assert.equal(crashHealth(1,15,false),1)
assert.equal(crashHealth(0,30,true),0)
assert(crashHealth(100,12,false)>crashHealth(100,20,false))
console.log('PASS thin wall, shallow tangent, side and opposing contacts, relative mass and HP clamps')
let roofs=0,upright=0
for(const loss of [12,14,16,19,21,24,27,29]){
  for(const lateral of [.1,.45,.8,1]){
    const m=car()
    if(!destabilise(m,{loss,lateral,arm:.42,dir:1,torque:1.2},false,21))continue
    for(let i=0;i<450&&m.tumble;i++)settle(m,h)
    assert(!m.tumble&&m.alt===0)
    if(m.inverted)roofs++
    else upright++
  }
}
assert(roofs&&upright>=5*roofs)
console.log('PASS landing basins on fixed trip cases', {roofs,upright})
const street=new T.Scene(),ink=tracks(street,()=>0)
const m=car()
m.speed=m.vx=22
for(let i=0;i<6;i++)run(m,.59,i%2?-1:1,.71,m=>{ink.add(m);ink.advance(h,m)})
assert(ink.count>70&&ink.count<=288&&ink.cloud.count>0&&ink.cloud.count<=40)
assert(ink.mesh.instanceMatrix.array.every(Number.isFinite))
ink.advance(1.3,{x:999,z:999})
assert(!ink.cloud.count&&!ink.count)
for(let i=0;i<30;i++){
  ink.scrape(m,{x:i,z:1,nx:0,nz:1},-32)
  ink.advance(.04,m)
  assert(ink.sparks.count>0&&ink.sparks.count<=48)
}
assert(ink.sparks.instanceMatrix.array.every(Number.isFinite))
ink.advance(.4,m)
assert(!ink.sparks.count&&!ink.sparks.visible)
assert.equal(boomRange(0,1,0,0,1,.4,7,[{x:0,z:3,h:8,d:.03,w:4}],m)<2.9,true)
assert.equal(boomRange(0,1,0,0,1,.4,7,[{x:0,z:3,h:.3,d:.03,w:4}],m),7)
assert.equal(engineNote({bike:true},6,1),null)
for(const [v,bed] of [[{bus:true},'diesel'],[car('petrol'),'motor'],[car('ev'),'electric'],[car('sport'),'electric']]){
  assert.equal(engineNote(v,12,.3).bed,bed)
  assert(engineNote(v,12,1).rate>engineNote(v,12,0).rate)
  assert(engineNote(v,40,1).volume<.19)
  assert(!engineNote({...v,wrecked:true},12,0))
}
console.log('PASS wheel-aligned skid and smoke budgets, cleanup, camera obstruction and class/load sound selection')
{
  const actor={x:0,z:0,level:0,angle:Math.PI},partner={x:0,z:-1}
  const camera=new T.PerspectiveCamera(91,390/844,.072,130),rig=streetRig()
  let blockers=[]
  function sweep(yaw,point){
    const dx=Math.sin(yaw),dz=Math.cos(yaw)
    const reach=boomRange(0,1.41,0,dx,dz,.14,3.26,blockers,null)
    point.set(dx*reach,1.41+.14*reach,dz*reach)
  }
  function frame(subject=null,manual=false){
    const yaw=rig.pairedYaw(actor,subject,0,h,manual)
    camera.rotation.set(-.14,yaw,0,'YXZ')
    sweep(yaw,camera.position)
    return rig.frame(camera,actor,subject,h,sweep,manual)
  }
  assert.equal(frame(),3.26)
  for(const w of [.08,16]){
    blockers=[{x:0,z:.7,h:4,d:.08,w}]
    let previous=0
    for(let i=0;i<90;i++){
      frame()
      assert(Math.abs(camera.rotation.y-previous)<4.61*h)
      const limit=new T.Vector3()
      sweep(camera.rotation.y,limit)
      assert(camera.position.z<=limit.z+1e-6)
      previous=camera.rotation.y
    }
    assert(frame()>3,'recovers a clear view beside a post or wall')
    blockers=[]
    for(let i=0;i<100;i++)frame()
    assert(Math.abs(camera.rotation.y)<.003,'eases back behind the player')
  }
  for(let i=0;i<90;i++)frame(partner)
  camera.updateMatrixWorld()
  const marks=[actor,partner].map(p=>new T.Vector3(p.x,1.06,p.z).project(camera))
  assert(marks[0].x*marks[1].x<0&&marks.every(p=>Math.abs(p.x)<.8))
  for(let i=0;i<90;i++)frame(partner,true)
  assert(Math.abs(camera.rotation.y)<.003,'manual look releases automatic framing')
  assert.equal(actor.angle,Math.PI)
  console.log('PASS on-foot camera sweeps, heading recovery and paired portrait framing')
}
{
  const gains=[]
  globalThis.AudioContext=class{
    state='running';currentTime=0
    createDynamicsCompressor(){return {threshold:{},knee:{},ratio:{},attack:{},release:{},connect(){}}}
    createGain(){return {gain:{setTargetAtTime(){}},connect(){}}}
    createBuffer(channels,n){return {getChannelData:()=>new Float32Array(n)}}
    createBufferSource(){return {playbackRate:{},connect(amp){gains.push(amp.gain)},start(){},stop(){}}}
  }
  sound.enable(true)
  const ctx={player:{x:0,z:0,pace:1,stride:3},vehicle:{},outside:{fleet:[],people:[]}}
  sound.update(.03,ctx)
  assert.equal(gains.length,0,'no street-level air loop')
  ctx.player.stride=3.25
  sound.update(.03,ctx)
  assert(gains[0].value>.1&&gains[0].value<.36)
  sound.play('punch')
  assert.equal(gains[1].value,.43)
  sound.play('explosion');sound.play('crash');sound.play('scrape')
  assert(gains[2].value<.31&&gains[3].value>gains[2].value&&gains[4].value<.6)
  sound.enable(false)
  sound.play('thud')
  assert.equal(gains.length,5)
  delete globalThis.AudioContext
  console.log('PASS quiet idle street, footstep and impact gains, mute')
}

// Sample the actual render surfaces along the southern approach. A straight
// continuation of the main road curb here would run across the slip road.
{
  const {frontage}=await import('../src/frontage.js')
  const {southReturn}=await import('../src/junction.js')
  const scene=new T.Group(),granite=new T.MeshBasicMaterial(),paint=granite.clone()
  let setts
  function mesh(g,geo,material,x,y,z){
    const obj=new T.Mesh(geo,material?.isMaterial?material:new T.MeshBasicMaterial())
    obj.position.set(x,y,z);g.add(obj);return obj
  }
  const kit={granite,paint,mesh,asphalt:new T.Texture(),age:{lane(){}},post(){},
    group:g=>{const a=new T.Group();g.add(a);return a},
    box:(g,m,x,y,z,w,h,d)=>mesh(g,new T.BoxGeometry(w,h,d),m,x,y,z),
    texture:w=>w===384?(setts=granite.clone()):new T.Texture()}
  const {edge}=frontage(scene,()=>null,kit)
  scene.updateMatrixWorld()
  const path=southReturn()
  assert.equal(path[0][0],-53.5)
  assert(Math.abs(path.at(-1)[0]+25.912)<.001)
  for(let x=-25;x<=-19;x++)path.push([x,edge(x,1)])
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0))
  const objects=scene.children.filter(m=>[granite,paint,setts].includes(m.material))
  function sample(x,z){
    ray.ray.origin.set(x,.16,z)
    return ray.intersectObjects(objects,false)[0]?.object.material
  }
  for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[u,v]=path[i],dx=u-x,dz=v-z,len=Math.hypot(dx,dz)
    for(let d=.001;d<len;d+=.05){
      // Check the bend itself on the bisector rather than extending a
      // segment normal through the other side of a mitred corner.
      const k=d/len
      for(const [offset,m] of [[0,granite],[.32,setts],[-.208,paint]]){
        if(offset&&Math.min(d,len-d)<.18)continue
        const hit=sample(x+k*dx-offset*dz/len,z+k*dz+offset*dx/len)
        assert(hit===m,'edge at '+[x+k*dx,z+k*dz,offset])
      }
    }
  }
  const [tipX,tipZ]=path.at(3)
  for(const [offset,m] of [[0,granite],[.32,setts],[-.208,paint]]){
    assert(sample(tipX,tipZ+offset)===m,'connected corner at '+offset)
  }
  assert(!sample(-29,edge(-29,1)),'open slip road')
  assert(sample(-17,edge(-17,1))!==granite,'flush pedestrian crossing')
  console.log('PASS continuous Skeppsbron granite, setts and edge paint, open fork and crossing')
}
