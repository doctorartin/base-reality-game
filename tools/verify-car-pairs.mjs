import './malmo/headless.mjs'
import assert from 'node:assert/strict'
import {Group,Scene,PerspectiveCamera,Vector3} from 'three'
import {fleetMesh} from '../src/play/garage.js'
import {ride} from '../src/ride.js'
import {cityResponse} from '../src/play/response.js'
import {boxContact} from '../src/impact.js'
import {tuneFor} from '../src/drive-feel.js'
function road(traffic=false){
  const scene=new Scene(),boxes=[],outside={scene,boxes,fleet:[],people:[]}
  if(traffic)outside.fleet.push({mesh:fleetMesh('compact'),x:46,z:7,wall:{h:1.55},angle:0})
  const camera=new PerspectiveCamera(88,.48,.045,180)
  camera.position.set(132,3,1);camera.lookAt(141,1,1);camera.updateMatrixWorld()
  const player={g:new Group(),x:140,z:1,level:0,angle:0,stride:0}
  const hits=[]
  const vehicle=ride(outside,player,()=>{},(_,loss,total)=>hits.push([loss,total]),camera)
  const car=vehicle.install('compact',{id:'driver',x:140,z:1,angle:0})
  assert(vehicle.seat(car))
  car.tune=tuneFor('sport')
  const response=cityResponse({outside,player,camera,vehicle,barriers:[boxes],
    ground:()=>0,clear:()=>true,sight:()=>true,street:()=>null,hurt:()=>false})
  const step=(dt=1/60)=>{vehicle.update(dt,0,0);response.update(dt)}
  return {scene,player,boxes,outside,car,vehicle,hits,response,step}
}
// Measure inward travel of the actual bumper vertices in each local mesh.
function dent(m,end){
  let depth=0
  const p=new Vector3()
  for(const {original,g,toCar} of m.shell.parts){
    const src=original.attributes.position,dst=g.attributes.position
    for(let i=0;i<src.count;i++){
      const before=p.fromBufferAttribute(src,i).applyMatrix4(toCar).x
      if(end*before<m.length*.4||p.y<.45)continue
      const after=p.fromBufferAttribute(dst,i).applyMatrix4(toCar).x
      depth=Math.max(depth,end*(before-after))
    }
  }
  return depth
}
for(const rear of [false,true])for(const offset of [0,.54]){
  const {car,vehicle,step,hits}=road()
  const dir=rear?-1:1
  const other=vehicle.install('estate',{id:'2',x:140+dir*6,z:1+offset,angle:0})
  const striker=rear?other:car,leader=rear?car:other
  striker.vx=striker.speed=13
  for(let i=0;i<20&&!hits.length;i++)step()
  assert(striker.wear.zones.front&&leader.wear.zones.rear)
  assert(leader.vx-striker.vx>4)
  assert(dent(leader,-1)>.12&&dent(striker,1)>.12)
  assert(dent(leader,1)<.001&&dent(striker,-1)<.001)
  if(offset)assert(Math.abs(car.hitYaw)+Math.abs(other.yawRate)>.1)
  for(let i=0;i<16;i++)step()
  assert(!boxContact(car,car.x,car.z,car.angle,{vehicle:other}))
  assert.equal(hits.length,1)
  vehicle.reset()
  assert(!other.shell&&!car.wear)
}
console.log('PASS two-car recoil, offset yaw, front and rear mesh compression and reset')

for(const fps of [30,60,90])for(const rear of [true,false]){
  const {car,step,boxes,response,hits}=road()
  boxes.push({x:140,z:3.1,w:70,d:2,h:5})
  const tick=()=>step(1/fps)
  response.stage(2);tick()
  const u=response.units.find(p=>p.kind==='patrol')
  assert(u)
  Object.assign(u,{x:car.x+(rear?-5:5),z:car.z-.23,angle:0,speed:rear?14:0,stun:0,path:null})
  if(rear){
    car.contactTime=.45;car.lastLoss=20
  }else{
    tick() // Refresh the patrol’s collision sections at its new position.
    u.stun=1;car.speed=car.vx=14
  }
  for(let i=0;i<fps*.36&&!hits.length;i++)tick()
  const a=rear?u:car,b=rear?car:u
  assert(a.wear?.zones.front&&b.wear?.zones.rear)
  assert(dent(a,1)>.11&&dent(b,-1)>.11)
  assert(u.recoilTime>0&&b.vx-a.vx>3)
  for(let i=0;i<fps*.4;i++)tick()
  assert(!boxContact(car,car.x,car.z,car.angle,u.wall))
  assert.equal(hits.length,1)
  response.reset()
  assert(!u.shell&&!u.wear)
}
console.log('PASS patrol strikes from either direction by a wall at 30, 60 and 90 Hz')

{
  const {car,step,boxes,vehicle,hits}=road(true)
  const lane=vehicle.addTraffic(boxes,{x:134,z:1,angle:0,length:40})
  lane.lane.velocity=9
  step()
  assert(!lane.wear&&!car.wear&&!hits.length,'braking lookahead never causes damage')
  for(let i=0;i<30&&!hits.length;i++)step()
  assert(lane.lane.parked&&lane.wear?.zones.front&&car.wear?.zones.rear)
  assert(car.vx>lane.vx)
}
console.log('PASS lane driver impact only at physical contact')

for(const speed of [1,4,11]){
  const {car,vehicle,step,hits}=road()
  const other=vehicle.install('estate',{id:'tail',x:135.25,z:1,angle:Math.PI})
  car.speed=car.vx=-speed
  for(let i=0;i<32&&!hits.length;i++)step()
  if(speed===1)assert(!car.wear&&!other.wear&&!hits.length)
  else{
    assert(car.wear?.zones.rear&&other.wear?.zones.rear)
    assert(dent(car,-1)>.06&&dent(other,-1)>.06)
    assert(car.vx>other.vx)
  }
}
console.log('PASS reversing tail to tail and low-speed contact')
// A moving chase must allow contact under braking without ramming
// the same stationary car on every new pathfinding tick.
for(const fps of [30,60]){
  const {car,step,vehicle,hits,response}=road()
  const dt=1/fps
  response.stage(2);step(dt)
  const u=response.units.find(p=>p.kind==='patrol')
  car.vx=car.speed=20
  Object.assign(u,{x:car.x-11,z:car.z,angle:0,speed:20,path:null})
  for(let i=0;i<fps;i++)step(dt)
  for(let i=0;i<fps*4;i++){
    car.pedalHeld=true
    vehicle.update(dt,0,0);response.update(dt)
    assert(!boxContact(car,car.x,car.z,car.angle,u.wall))
  }
  assert.equal(hits.length,1)
  assert(car.wear?.zones.rear&&u.wear?.zones.front)
}
console.log('PASS chase braking at 30 and 60 Hz with one hit and no overlap')
