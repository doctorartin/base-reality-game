// Fast deterministic input, contact and renderer-independent effect probes.
// See verify-game.mjs for the real fleet and verify-driving.py for the browser.
import assert from 'node:assert/strict'
import * as T from 'three'
import {models,startMotion,chassis} from '../src/chassis.js'
import {boxContact,resolveImpact,settle,destabilise,crashHealth} from '../src/impact.js'
import {tracks,rearLights,tailSignal} from '../src/drive-effects.js'
import {boomRange} from '../src/chase-camera.js'
import {engineNote} from '../src/soundscape.js'
const h=1/90
const car=(kind='ev',angle=0,x=0,z=0)=>{
  const m={x,z,angle,length:4.5,width:1.93,spec:models[kind]}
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
const straight=[]
for(const kind of ['sport','ev','petrol']){
  const m=car(kind)
  run(m,2,0,1)
  straight.push(m.speed)
  run(m,14,0,1)
  assert.equal(m.speed,m.spec.top)
  run(m,5,0,.51)
  assert.equal(m.speed,m.spec.top*.51)
  run(m,1,0,.51)
  assert(!m.braking)
  m.lights=rearLights(new T.Group())
  run(m,.16,0,-1);tailSignal(m,true)
  assert(m.speed>0&&m.braking&&m.lights.count===2&&m.lights.userData.stop)
  run(m,4,0,-1);tailSignal(m,true)
  assert.equal(m.speed,-m.spec.reverse)
  assert(!m.braking&&m.lights.count===4)
  run(m,1,0,0)
  assert(Math.abs(m.speed)<.01)
}
assert(straight[0]>straight[1]+4&&straight[1]>straight[2]+3)
console.log('PASS model-specific launch, setpoint hold, braking, reverse, lights. 2 s km/h',straight.map(n=>Math.round(n*3.6)))
for(const kind of ['sport','ev','petrol']){
  const m=car(kind)
  run(m,2.4,0,1)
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
  run(m,.52,1,.05)
  assert(m.turn<-.4&&m.slide&&m.braking&&m.brakeSlide>0)
  run(m,.66,0,.32)
  assert(!m.slide&&Math.abs(m.turn)<.001)
}
console.log('PASS opposing fast turns, intentional brake drift, neutral recovery')
const wall={x:2.27,z:0,w:.05,d:32}
for(const angle of [0,.38,-.74,1.33]){
  const m=car('ev',angle)
  const into=18*Math.cos(angle)
  m.vx=into;m.vz=-18*Math.sin(angle)
  const q=boxContact(m,2.25-2.25*Math.cos(angle)-.965*Math.abs(Math.sin(angle))+.04,0,angle,wall)
  assert(q&&q.nx>.99)
  const f=resolveImpact(m,null,q)
  assert(Math.abs(f.closing-into)<.001&&!f.total)
  if(angle===1.33)assert(Math.abs(m.vz)>16&&Math.abs(m.vx)<1)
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
run(m,2,0,1)
for(let i=0;i<6;i++)run(m,.59,i%2?-1:1,.71,m=>{ink.add(m);ink.advance(h,m)})
assert(ink.count>70&&ink.count<=288&&ink.cloud.count>0&&ink.cloud.count<=40)
assert(ink.mesh.instanceMatrix.array.every(Number.isFinite))
ink.advance(1.3,{x:999,z:999})
assert(!ink.cloud.count&&!ink.count)
assert.equal(boomRange(0,1,0,0,1,.4,7,[{x:0,z:3,h:8,d:.03,w:4}],m)<2.9,true)
assert.equal(boomRange(0,1,0,0,1,.4,7,[{x:0,z:3,h:.3,d:.03,w:4}],m),7)
assert.equal(engineNote({bike:true},6,1),null)
for(const [v,bed] of [[{bus:true},'diesel'],[car('petrol'),'motor'],[car('ev'),'electric'],[car('sport'),'electric']]){
  assert.equal(engineNote(v,12,.3).bed,bed)
  assert(engineNote(v,12,1).rate>engineNote(v,12,0).rate)
  assert(!engineNote({...v,wrecked:true},12,0))
}
console.log('PASS wheel-aligned skid and smoke budgets, cleanup, camera obstruction and class/load sound selection')
