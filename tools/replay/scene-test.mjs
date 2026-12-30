// Deterministic synthetic poses, game-world coordinates and packet fixtures.
// No browser, server, real profiles, drafts or production telemetry.
import assert from 'node:assert/strict'
import {gzipSync} from 'node:zlib'
import {Group,PerspectiveCamera,Euler,Matrix4} from 'three'
import {captureScene} from '../../src/replay/scene.js'
import {car,flags,person,sceneSize,sceneSummary,sceneView,validScene} from '../../src/replay/scene-wire.js'
import {scenePair,poseActor,poseCamera,poseVehicle} from '../../src/replay/scene-pose.js'
import {packFrame,validateChunk,expandFrames,version} from '../../src/replay/wire.js'

const near=(x,y,max=.0051)=>assert.ok(Math.abs(x-y)<max,`${x} too far from ${y}`)
const newLook=()=>({rotation:new Euler(0,0,0,'YXZ'),transform:new Matrix4()})
const node=()=>new Group()
function rig(outfit=0,z=0){
  const limbs=Array.from({length:2},()=>({hip:node(),knee:node(),foot:node(),arm:node(),elbow:node()}))
  const p={g:node(),distant:node(),body:node(),trunk:node(),head:node(),limbs,outfit}
  p.distant.visible=false
  p.g.position.z=z
  p.trunk.position.y=.825
  return p
}
const solid=()=>({mesh:node(),kind:'van'})
const city=()=>({
  camera:new PerspectiveCamera(68,390/844,.045,130),player:rig(),gaze:newLook(),
  outside:{scene:node(),people:[],fleet:[]},vehicle:{active:false,driving:false,occupied:null,speed:0},
  homes:{hits:{revision:0,pool:{shown:new Map()}},active:new Map()},dispatch:{units:[]},
  hp:100,wanted:0,ready:true,map:true,help:true,touch:true
})
const mount=(s,p)=>{
  if(p.mesh){s.outside.scene.add(p.mesh);s.outside.fleet.push(p)}
  else{s.outside.scene.add(p.g,p.distant);s.outside.people.push(p)}
  return p
}
function frame(s){
  s.camera.updateMatrixWorld()
  const f=captureScene(s)
  assert.ok(validScene(f))
  assert.ok(f.length>=sceneSize,'Unexpected redaction')
  return f
}
const s=city()
s.camera.position.set(-.23456,1.614,4.926)
s.camera.rotation.set(.1054,3.11236,.02,'YXZ')
s.player.g.position.set(.313,.0222,-.6702)
s.player.g.rotation.y=.57
s.player.limbs[1].arm.rotation.set(.567,-.7,.113)
s.gaze.rotation.set(.28,.14,0,'YXZ')
const first=frame(s)
assert.equal(first.length,108)
assert.deepEqual(sceneSummary(first),{city:'malmo',mode:'walk',x:.31,z:-.67,yaw:.57,view:3.1124,
  hp:100,wanted:0,speed:0,available:['move','look','dual','map','help']})
const camera=new PerspectiveCamera(),hero=rig(),gaze=newLook()
const pair=scenePair(first,null,0)
poseCamera(camera,pair)
poseActor(hero,pair.a.player,pair.b.player,0,gaze)
near(camera.position.distanceTo(s.camera.position),0,.009)
near(camera.quaternion.angleTo(s.camera.quaternion),0,.0001)
near(camera.aspect,s.camera.aspect,.00051)
near(camera.fov,s.camera.fov)
near(hero.g.position.distanceTo(s.player.g.position),0,.009)
near(hero.limbs[1].arm.quaternion.angleTo(s.player.limbs[1].arm.quaternion),0,.024)
near(gaze.rotation.y,s.gaze.rotation.y,.013)
const second=first.slice()
second[16]=-first[16]
second[12]+=100
poseCamera(camera,scenePair(first,second,.5))
near(camera.position.x,first[12]/100+.5)
near(Math.abs(camera.rotation.y),Math.PI,.0001)
for(const [index,amount] of [[12,2000],[8,1300],[2,1],[20,500]]){
  const changed=second.slice()
  changed[index]+=amount
  assert.equal(scenePair(first,changed,.5).t,0)
}
assert.equal(scenePair(first,second,1).a.camera.yaw,-3.1124)
assert.equal(scenePair(first,null,.5).t,0)
const stock=city()
stock.stock=true
stock.camera.position.set(8045,15,8094)
stock.player.g.position.set(8042,14,8090)
assert.equal(sceneView(frame(stock)).city,'stockholm')
assert.equal(scenePair(first,frame(stock),.5).t,0)
console.log('PASS camera pose, shortest arc interpolation, seek and city/viewport cuts')

const secret='This is a private field'
const hidden={get player(){throw Error('Touched private player')},get camera(){throw Error('Touched private camera')}}
for(const [boundary,token] of [[{custom:true},[1,2,6]],[{inside:true,stock:true},[1,1,2]],
  [{train:true},[1,0,4]],[{hidden:true},[1,0,6]]]){
  const f=captureScene(Object.assign(Object.create(hidden),boundary))
  assert.deepEqual(f,token)
  assert.equal(sceneView(f).camera,null)
  assert.equal(sceneSummary(f).x,null)
  assert.deepEqual(sceneSummary(f).available,[])
  assert.ok(!validScene([...f,0]))
}
function reject(a){
  assert.ok(!validScene(a))
  assert.equal(sceneSummary(a),null)
  assert.equal(sceneView(a),null)
}
for(const f of [[],null,{},[1,2,0],[1,2,4],[1,2,2],[1,3,2],first.slice(0,-1),[...first,1],
  [...first,...Array(220).fill(0)]])reject(f)
for(const [i,value] of [[0,2],[1,2],[2,6],[3,1<<20],[4,1024],[5,101],[6,6],[7,-501],
  [8,400001],[9,60001],[10,secret],[12,NaN],[15,-31417],[16,1.2],[18,911],[19,24001],[20,0],
  [21,1024],[22,1<<24],[47,1],[83,1]]){
  const broken=first.slice()
  broken[i]=value
  reject(broken)
}
console.log('PASS privacy boundaries, unsupported frames and strict integer/range/layout checks')

const a=city()
a.camera.position.set(0,1.5,5)
const focus=mount(a,rig(2,0)),fallen=mount(a,rig(3,-2)),walk=mount(a,rig(6,-3))
mount(a,rig(7,-4))
const custom=mount(a,rig(8,3))
custom.placeActor={name:secret}
fallen.ragdoll={}
fallen.limbs[0].knee.rotation.x=1.435
fallen.body.position.set(-.4,.3,.57)
walk.limbs[1].arm.rotation.x=.593
a.interaction={target:focus,primary:{id:'hug',label:secret},alternate:{id:'smash'}}
const nearFrame=frame(a),actors=sceneView(nearFrame)
assert.equal(actors.people.length,3)
assert.deepEqual(actors.people.map(p=>p.id),[1,2,3])
assert.deepEqual(actors.actions,['hug','break'])
assert.ok(actors.available.includes('interact')&&actors.available.includes('damage'))
assert.ok(actors.bits&flags.peopleLimit)
assert.ok(actors.people[0].bits&person.selected)
assert.ok(actors.people[1].bits&person.detail)
assert.ok(actors.people[1].bits&person.fall)
assert.deepEqual(actors.people.map(p=>p.pose.length),[15,15,4])
assert.equal(nearFrame.length,sceneSize+15)
const other=rig(3)
const [left,right,compact]=actors.people
poseActor(other,right,null,0)
near(other.limbs[0].knee.rotation.x,fallen.limbs[0].knee.rotation.x,.013)
near(other.body.position.z,fallen.body.position.z)
poseActor(other,compact,null,0)
near(other.limbs[1].arm.rotation.x,walk.limbs[1].arm.rotation.x,.013)
near(other.limbs[0].knee.rotation.x,0)
poseActor(other,right,left,.75)
near(other.g.position.z,right.z)
const duplicate=nearFrame.slice()
duplicate[58]=duplicate[37]
reject(duplicate)
reject(nearFrame.slice(0,-1))
assert.ok(!JSON.stringify(nearFrame).includes(secret))
console.log('PASS ordered focus, fallen secondary actor, compact stride, slot reuse and redaction')

const d=city(),v=mount(d,solid())
d.camera.position.set(0,3,7)
v.mesh.position.set(.114,1.74,.858)
v.mesh.rotation.set(.12,2.47,-1.79,'YXZ')
v.mesh.userData.fleetKey='van-5'
Object.assign(v,{speed:-18,tumble:{},airTime:.3,contactTime:.02,
  wear:{zones:{front:1,rear:.2,left:.006,right:0}},lights:{visible:true,count:4}})
d.interaction={target:v,primary:{id:'board'}}
assert.ok(sceneSummary(frame(d)).available.includes('drive'))
d.interaction=null
Object.assign(d.vehicle,{active:true,driving:true,occupied:v,speed:18})
d.player.g.visible=false
const bus=mount(d,{...solid(),bus:true,tail:node()})
bus.tail.rotation.y=.461
const privateCar=mount(d,solid())
privateCar.place={name:secret}
const drive=frame(d),road=sceneView(drive)
assert.equal(road.mode,'drive')
assert.equal(road.speed,-65)
assert.ok(!road.available.includes('drive'))
assert.ok(!road.available.includes('move'))
assert.ok(!road.player.visible)
poseActor(hero,road.player,null,0,gaze)
assert.equal(hero.g.visible,false)
near(hero.g.position.x,d.player.g.position.x)
near(hero.g.position.z,d.player.g.position.z)
assert.equal(road.vehicles.length,2)
const [van,articulated]=road.vehicles
assert.equal(van.model,'van')
assert.equal(van.paint,5)
for(const bit of [car.occupied,car.spin,car.air,car.impact,car.damage,car.lamps,car.reverse])assert.ok(van.bits&bit)
assert.deepEqual(van.wear,{front:15,rear:3,left:1,right:0})
const replayCar={...solid(),bus:true,tail:node(),joint:node()}
poseVehicle(replayCar,articulated,null,0)
near(replayCar.tail.rotation.y,.461)
near(replayCar.joint.rotation.y,.461/2)
poseVehicle(replayCar,van,{...van,z:van.z+40},.5)
near(replayCar.mesh.position.distanceTo(v.mesh.position),0,.009)
near(replayCar.mesh.quaternion.angleTo(v.mesh.quaternion),0,.0001)
const damaged=drive.slice()
damaged[89]|=car.occupied
reject(damaged)
const malformed=drive.slice()
malformed[86]=1
reject(malformed)
const shape={x:0,y:1.1,z:.4,angle:.124,w:1.42,h:1.87,d:.4}
const panel=cuts=>({kind:'wall',exterior:true,damage:2,cuts})
d.homes.hits.revision=2
d.homes.active.set(1,{b:{},panels:{list:[panel([shape])],slabs:[]}})
d.homes.active.set(2,{b:{asset:{name:secret}},panels:{get list(){throw Error('Read custom panel')}}})
const cut=frame(d)
assert.deepEqual(sceneView(cut).damage,[{kind:'wall',...shape}])
reject(cut.slice(0,-1))
reject([...cut.slice(0,-1),0])
const pieces=Array.from({length:7},(_,i)=>({...shape,x:i+1,volume:{glass:true}}))
d.homes.hits.pool.shown.set(3,{b:{},panels:{list:[panel(pieces)],slabs:[]}})
const broken=sceneView(frame(d))
assert.equal(broken.damage.length,4)
assert.ok(broken.bits&flags.damageLimit)
assert.deepEqual(broken.damage.map(k=>k.kind),['wall','window','window','window'])
const keyDrop=node()
keyDrop.add(node())
keyDrop.children[0].rotation.y=.47
d.outside.scene.add(keyDrop)
d.tour={keys:{base:keyDrop}}
assert.equal(sceneView(frame(d)).keys.yaw,.47)
console.log('PASS signed speed, spin, impact, measured wear, bus bend, nearby apertures and custom exclusions')

// Six independently seekable, twenty-second chunks, including an exterior
// wall strike and a switch from walking to driving. Scene traffic only.
let total=0,bytes=0,checkpoints=0
for(let i=0;i<1200;i+=200){
  const start=i*100
  const c={v:version,start,end:start+19900,frames:[],events:[],lost:0}
  let previous=null,checkpoint=-1
  const expected=[]
  for(let j=0;j<200;j++){
    const n=i+j,t=n*100,state=n>=611?d:a
    const theta=Math.sin(.8+n*.06)
    state.player.g.position.x=n*.21
    state.camera.position.x=n*.21-.8
    state.camera.rotation.set(theta*.1,theta*.4,0,'YXZ')
    state.player.limbs[0].hip.rotation.x=theta*.66
    state.player.limbs[1].hip.rotation.x=-theta*.66
    if(n<611){
      focus.g.position.x=n*.21
      focus.limbs[0].arm.rotation.x=Math.sin(n*.2)
      walk.g.position.x=n*.18
    }else{
      v.mesh.position.x=n*.21
      v.mesh.rotation.y=theta*.25
      v.mesh.rotation.z=theta*.23
      shape.x=n*.21
      d.homes.hits.revision=n>=830?3:0
    }
    const f=frame(state)
    const row=packFrame(t,f,previous,checkpoint)
    if(!row[1]){checkpoint=t;checkpoints++}
    c.frames.push(row)
    expected.push({t,scene:f})
    previous=f
  }
  assert.ok(validateChunk(c))
  assert.deepEqual(expandFrames(c),expected)
  const json=JSON.stringify(c)
  total+=json.length
  bytes+=gzipSync(json).length
}
assert.ok(checkpoints>=60)
assert.ok(bytes<=250000)
console.log('PASS 1,200 synthetic frames, two minutes at 10 Hz, scene-only bytes',{total,gzip:bytes,checkpoints})
