import assert from 'node:assert/strict'
import {launchRoadster,flyRoadster} from '../src/tesla-stunt.js'

const car=(more={})=>({x:8,z:6,angle:0,speed:18,tesla:true,landings:0,...more})
const yes=()=>true
for(const x of [{tesla:false},{speed:0},{speed:3},{lockout:.2},{wrecked:true},{stunt:{}}]){
  const m=car(x),before=structuredClone(m)
  assert(!launchRoadster(m,yes,yes))
  assert.deepEqual(m,before)
}
const roof=car()
assert(launchRoadster(roof,yes,()=>false))
assert(roof.braking&&roof.lockout>0)
assert(!roof.stunt&&!roof.speed)
for(const side of [-1,1])for(const speed of [3.15,-7,18])for(const angle of [0,.9,-1.34,Math.PI]){
  const m=car({speed,angle})
  const sign=Math.sign(speed)
  const travel=(x,z)=>((8-x)*Math.cos(angle)+(z-6)*Math.sin(angle))*sign
  const clear=(x,z)=>travel(x,z)<=4.1
  assert(launchRoadster(m,clear,yes,side))
  assert(!m.speed&&m.stunt)
  let height=0,roll=0,previous=0
  for(let i=0;i<200;i++){
    const end=flyRoadster(m,1/90,clear)
    const d=travel(m.x,m.z)
    assert(d+1e-7>=previous&&d<=4.1)
    previous=d
    if(!end){
      assert(m.alt>=0&&m.alt<=4.65&&side*m.roll>=roll)
      roll=side*m.roll
      height=Math.max(height,m.alt)
      continue
    }
    assert.equal(i,167)
    assert(height>3.65&&roll>6.28&&previous>=3.2)
    assert(!m.stunt&&!m.roll&&!m.alt&&!m.pitch&&!m.lift&&!m.airTime)
    assert(m.lockout>0&&m.landings===1)
    m.speed=speed
    assert(!launchRoadster(m,clear,yes))
    break
  }
  assert.equal(m.landings,1)
}
const late=car()
assert(launchRoadster(late,yes,yes))
for(let i=0;i<180;i++)flyRoadster(late,1/90,x=>x>=6.5)
assert(late.x>=6.5&&late.x<6.56&&late.landings===1)
console.log('PASS 24 forward and reverse rebounds, clearance, late obstruction, ceiling brake, cooldown and ordinary-car isolation')

// Use real camera projections. Aiming at either visible end must not select
// blank sky or require touching the player's back at the centre of the car.
import * as T from 'three'
import {roadsterTarget} from '../src/opening-props.js'
for(const [x,z,yaw] of [[-21.58,32.26,.026],[7967.49,8008.81,-1.29]]){
  const mesh=new T.Group()
  mesh.rotation.y=yaw
  mesh.position.set(x,0,z)
  mesh.updateMatrix()
  const score=roadsterTarget({mesh})
  const point=(u,y,v)=>new T.Vector3(u,y,v).applyMatrix4(mesh.matrix)
  for(const aspect of [390/844,1120/630]){
    const cam=new T.PerspectiveCamera(65,aspect,.045,130)
    for(const side of [-1,1]){
      cam.position.copy(point(0,1.58,side*9))
      cam.lookAt(point(0,.82,0))
      cam.updateMatrixWorld()
      for(const u of [-2,-.44,0,1.94])assert(score(cam,point(u,.58,side*.77).project(cam)))
      assert(score(cam,point(.59,1.28,side*.72).project(cam)))
      for(const p of [point(0,1.99,0),point(-2.87,.52,0),point(1.9,1.39,side*.84)])assert(!score(cam,p.project(cam)))
      assert(!score(cam,null))
    }
  }
}
console.log('PASS Tesla bonnet, door and tail targeting, roof and side misses, portrait and landscape in both cities')

// A bare punch and a post contact share the original one-time case.
// A guest landing, a second contact and the existing knockout path cannot
// each credit a fresh case. Reset must restore the original behavior.
import {prizes} from '../src/cameos.js'
{
  const actor={guest:'trump',x:13,z:7},other={guest:'huang',x:32,z:0}
  const scene=new T.Scene(),player={x:13,z:7},credits=[]
  globalThis.document={createElement:()=>({getContext:()=>({fillText(){},fillRect(){}})})}
  try{
    const cases=prizes({scene,people:[actor,other]},player,{reward:n=>credits.push(n)},()=>{},()=>{})
    const step=(collect=true)=>cases.tick(.05,true,collect)
    for(let i=0;i<60;i++)step()
    assert(!credits.length&&!scene.children.length)
    assert(!cases.spill(other))
    assert(cases.spill(actor))
    assert(!cases.spill(actor))
    for(let i=0;i<32;i++)step(false)
    assert(!credits.length&&scene.children.length===1)
    player.x=27;step()
    assert(!credits.length)
    player.x=13;step()
    assert.deepEqual(credits,[1000000])
    assert(!scene.children.length&&!cases.spill(actor))
    actor.staysDown=true
    for(let i=0;i<45;i++)step()
    assert.deepEqual(credits,[1000000])
    cases.reset()
    for(let i=0;i<45;i++)step()
    assert.deepEqual(credits,[1000000,1000000])
    assert(!cases.spill(actor))
  }finally{delete globalThis.document}
}
console.log('PASS one local cameo case per reset, no award on arrival, at a distance or in a car')
