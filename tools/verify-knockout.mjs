// SPDX-License-Identifier: MIT
import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {actor,pose,resetActor} from '../src/people.js'
import {riderPose,swimPose,vehicleFits} from '../src/play/mobility.js'
import {seating} from '../src/seat.js'
import {knockoutFall} from '../src/knockout.js'

const player=actor(new Scene(),0,0,0,0),fall=knockoutFall(player)
const head=()=>player.trunk.localToWorld(new Vector3(0,.66,0))
const hand=()=>player.limbs[0].elbow.localToWorld(new Vector3(0,-.314,0))
function frame(dt){
  // The game rebuilds the base animation, then applies the final pose.
  pose(player,dt)
  fall.pose(dt)
}
function settle(opts={},hz=60){
  const origin=head(),wrist=hand(),dt=1/hz
  fall.start(opts)
  const r=player.ragdoll
  assert(fall.active&&r.kind==='down'&&!r.driven)
  assert(head().distanceTo(origin)<.02,'started at the live joints')
  let flex=0,previous=origin
  for(let i=0;i<5*hz&&!fall.settled;i++){
    frame(dt)
    if(i===5)fall.start(opts)
    assert.equal(player.ragdoll,r,'duplicate events cannot restart the solve')
    const now=head()
    assert(now.distanceTo(previous)<dt*13+.04,'continuous collapse')
    flex=Math.max(flex,Math.abs(now.distanceTo(hand())-origin.distanceTo(wrist)))
    previous=now
  }
  assert(fall.settled&&r.grounded&&r.solveCount>20&&flex>.06,'articulated ground contact')
  const steps=r.solveCount,rest=head()
  // A stale gesture or near-camera hide cannot restore the standing pose.
  player.action='';player.g.visible=false
  for(let i=0;i<6*hz;i++)frame(dt)
  assert(player.g.visible&&player.action==='down'&&!r.plan&&head().distanceTo(rest)<.001)
  assert.equal(r.solveCount,steps,'a resting body does not consume physics steps')
  return r
}
function restart(){
  fall.reset()
  assert(!fall.active&&!fall.settled&&!player.ragdoll&&!player.action&&!player.staysDown)
  assert(player.g.visible&&head().y>player.level+1.4)
  player.swimming=false
  resetActor(player)
}

for(const hz of [30,60,120]){
  Object.assign(player,{angle:1.28,level:hz===120?31.5:0,pace:1,stride:1.17})
  pose(player)
  const r=settle({},hz)
  assert(r.oy===player.level&&head().y<player.level+.42)
  restart()
}
player.fallSpeed=13
const landing=settle()
assert(!player.fallSpeed&&landing.landed<1.6&&head().y<.42)
restart()
player.level=8
pose(player)
const airborne=settle({floor:3})
assert(airborne.landed>1&&player.level===3&&head().y<3.42)
restart()
fall.start()
for(let i=0;i<12;i++)frame(1/60)
assert(!fall.settled&&player.ragdoll.solveCount>0)
restart()
frame(1/60)
assert(!player.ragdoll&&head().y>1.4)
console.log('PASS collapse at 30–120 Hz, held pose, mid-fall reset, roof, climb and hard landing')

const wall={x:0,z:-.85,w:6,d:.8,h:4}
const room=settle({boxes:[wall]})
assert(room.walls.includes(wall)&&head().z>-.45&&head().y<.42)
restart()
const seat=seating(player),chair={x:0,z:0,w:1.9,d:.56,h:.91,seat:0}
player.z=.6
assert(seat.sit(chair,[chair],[]))
seat.update(.51,0,0,[chair],[],true)
pose(player);seat.pose()
settle({seat,boxes:[chair]})
assert(!seat.active&&!chair.taken&&chair.h===.91&&head().y<.62)
restart()
const water=-4.2
Object.assign(player,{swimming:true,level:water-1.29,pace:1})
pose(player);swimPose(player)
settle({water})
assert(Math.abs(head().y-water)<.26&&player.level===water-1.29)
restart()
console.log('PASS interior collision, chair release and waterline')

const vehicle={active:true,driving:true}
for(const kind of ['motorcycle','jetski','forklift','speedboat']){
  const car=vehicle.occupied={kind,...vehicleFits(kind),angle:0,lift:0,roll:0}
  car.wall={x:0,z:0,w:car.length,d:car.width,h:car.height,vehicle:car}
  player.level=car.boat?water:0
  player.angle=Math.PI/2
  pose(player);riderPose(player,car,1)
  const rider=settle({vehicle,boxes:[car.wall]})
  if(kind==='motorcycle'||kind==='jetski'){
    assert(!rider.walls.length&&Math.abs(rider.hip.z)>car.width*.5&&head().y<player.level+.42)
  }else{
    const height=head().y-player.level
    assert(height>(car.boat?.62:1)&&height<car.height&&car.wall.h===car.height)
  }
  restart()
}
vehicle.occupied={bus:true}
player.g.visible=false
fall.start({vehicle})
frame(1/60)
assert(fall.active&&fall.settled&&!player.g.visible&&!player.ragdoll&&vehicle.active)
restart()
player.action='knockdown'
player.bump=.51
fall.pose(1/60);fall.reset()
assert(player.action==='knockdown'&&player.bump===.51,'inactive controller leaves patrol recovery alone')
console.log('PASS rider fall, closed cabin visibility and independent patrol state')
