// Touch packets through the same independent movement/view path as the game.
import assert from 'node:assert/strict'
import {controls} from '../src/controls.js'
import {chooseContact} from '../src/focus.js'
globalThis.innerWidth=390
let view=0,clock=0,shots=0,zoom=1
const pad={setPointerCapture(){}}
const subject={target:{},primary:{id:'fire'}}
const settings=d=>{
  d.sensitivity=1
  d.scoped=zoom>1
  d.precision=(input.precise&&!d.scoped?.69:1)/zoom
}
const input=controls(pad,{
  paused:()=>false,offer:()=>subject,immediate:()=>zoom>1,aim(){},act(){shots++},
  begin(d){d.yaw=d.heading=d.face=d.target=-view;settings(d)},
  steer(d){settings(d);view=-d.yaw},magnify(n){zoom+=n}
})
const finger=(type,pointerId,clientX,clientY,ms=16)=>pad['onpointer'+type]({pointerId,clientX,clientY,pointerType:'touch',timeStamp:clock+=ms})
function tick(n=1,hz=60){
  let x,z
  for(let i=0;i<n;i++)[x,z]=input.motion(1/hz)
  return [x*Math.cos(view)-z*Math.sin(view),-x*Math.sin(view)-z*Math.cos(view)]
}
const run=()=>{
  const [x,z]=tick(18)
  assert(Math.abs(x)<.005&&z<-.99,'forward run veered '+[x,z])
}
const start=()=>{input.reset();zoom=1;view=0;finger('down',1,76,670);finger('move',1,76,621);run()}
const check=([x,z],angle)=>{
  assert(Math.hypot(x-Math.sin(angle),z+Math.cos(angle))<.005,'wrong world velocity '+[x,z]+' at '+angle)
}
const push=angle=>finger('move',1,76+49*Math.sin(angle),670-49*Math.cos(angle))
const pan=(yaw)=>finger('move',2,280+Math.sign(yaw)*9+yaw/.022,653)
for(const sign of [1,-1])for(const count of [1,6,24,48]){
  // No left events at all during the sweep. The view and velocity must
  // turn together, regardless of how the browser batches the right drag.
  start()
  finger('down',2,280,653)
  for(let i=1;i<=count;i++){
    const a=sign*Math.PI*i/count
    pan(a)
    check(tick(),a)
    assert(Math.abs(view+a)<.00001)
  }
  check(tick(150),sign*Math.PI)
  push(Math.PI)
  check(tick(),0)
  finger('up',2,280+sign*152,653)
  const back=view
  run()
  assert.equal(view,back)
  assert(input.orbiting)
  finger('up',1,76,719)
  assert.equal(Math.hypot(...tick()),0)
}
console.log('PASS held forward turns with manual view through 90° and 180° at variable event rates')

for(const sign of [1,-1]){
  start()
  finger('down',2,280,653)
  for(let i=1;i<=24;i++){
    const a=sign*Math.PI*i/24
    pan(a)
    push(-a)
    check(tick(),0)
  }
  finger('move',1,76,670)
  assert.equal(Math.hypot(...tick()),0)
  assert(!input.orbiting&&input.looking)
  push(0)
  check(tick(),sign*Math.PI)
  finger('up',1,76,621)
  assert(input.looking&&!input.orbiting)
  finger('down',1,76,670)
  push(Math.PI/4)
  check(tick(),sign*Math.PI+Math.PI/4)
  pan(sign*Math.PI/2)
  check(tick(24),sign*Math.PI/2+Math.PI/4)
  finger('cancel',2,280,653)
  check(tick(10),sign*Math.PI/2+Math.PI/4)
}
console.log('PASS counter-steering keeps a straight course, neutral, new diagonal, regrip and cancellation')

// Crossing the origin in one packet or in several has the same result.
// The solo camera waits, follows the new course once, then stays behind.
for(const hz of [30,60,120])for(const viaCentre of [false,true]){
  start()
  if(viaCentre){
    finger('move',1,76,670)
    assert.equal(Math.hypot(...tick()),0)
  }
  push(Math.PI)
  check(tick(1,hz),Math.PI)
  check(tick(hz*1.5-1,hz),Math.PI)
  assert(Math.abs(view)<1e-10)
  for(let i=0;i<hz*5;i++){
    // Light radial drift, including a new touch packet every frame.
    finger('move',1,76,718+3*Math.sin(i/15))
    check(tick(1,hz),Math.PI)
    assert(Math.abs(view)<=Math.PI+.001)
  }
  assert(Math.cos(view)<-.9999)
  push(Math.PI/2)
  check(tick(1,hz),Math.PI*1.5)
}
start()
for(const angle of [Math.PI,0,Math.PI,0]){
  push(angle)
  check(tick(),angle)
}
assert(Math.abs(view)<1e-10)
finger('move',1,76,690)
const short=tick()
assert(Math.abs(short[1]-.5)<.001,'short downward drag moves immediately')
console.log('PASS immediate reversal and proportional speed, 1.5 s grace, no automatic orbit loops at 30/60/120 Hz')

// A stationary right contact can take over even inside the tap gate.
// Let go, then reclaim the camera just before follow would have resumed.
for(const dragged of [false,true]){
  start()
  push(Math.PI)
  check(tick(85),Math.PI)
  finger('down',2,280,653)
  if(dragged)finger('move',2,280,609)
  check(tick(180),Math.PI)
  assert(input.cameraHeld)
  assert(Math.abs(view)<1e-10)
  finger('up',2,280,dragged?609:653,3100)
  check(tick(85),Math.PI)
  assert(Math.abs(view)<1e-10)
  finger('down',2,280,653)
  tick(12)
  finger('cancel',2,280,653)
  check(tick(90),Math.PI)
  assert(Math.abs(view)<1e-10)
  check(tick(120),Math.PI)
  assert(Math.cos(view)<-.9999)
  assert(!input.orbiting&&!input.cameraHeld)
}
input.reset()
assert(!input.looking&&!input.orbiting)
assert.equal(shots,0)
console.log('PASS stationary and vertical right holds block follow, release and cancellation renew grace without firing')

// Looking between two pursuers, a closer silhouette must not pull the
// selected target away from the centre. Never acquire through cover.
const officer=(distance,offset)=>({x:0,z:distance,g:{visible:true},responseGuard:true,offset})
const close=officer(3,.014),linedUp=officer(15,.001),blocked=officer(3,null),far=officer(35,0)
const choose=tracking=>chooseContact([blocked,close,linedUp,far],{x:0,z:0},close,true,p=>p.offset,true,17,tracking)
assert.equal(choose(false),close)
assert.equal(choose(true),linedUp)
linedUp.offset=.013
assert.equal(choose(true),close)
console.log('PASS camera alignment during pursuit, occlusion, range and tie break')

// Keep the slower sight adjustment and map movement into the same view.
// Magnification suppresses automatic follow when the right thumb lifts.
start()
zoom=2
tick()
finger('down',2,280,653)
pan(Math.PI)
check(tick(),Math.PI/2)
assert(Math.abs(view+Math.PI/2)<.01)
push(Math.PI)
check(tick(),-Math.PI/2)
finger('up',2,432,653)
check(tick(200),-Math.PI/2)
assert(Math.abs(view+Math.PI/2)<.01)
assert.equal(shots,0)
console.log('PASS reduced yaw at magnification with view-relative steering and stable aim')
