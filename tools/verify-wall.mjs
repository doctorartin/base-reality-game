import './malmo/headless.mjs'
import assert from 'node:assert/strict'
import * as T from 'three'
import {tuneFor} from '../src/drive-feel.js'
import {es} from '../src/malmo/places.js'
import {navigation} from '../src/malmo/navigation.js'
import {ride} from '../src/ride.js'
import {boxContact} from '../src/impact.js'
const {cos,sin,abs,PI}=Math

// Place one barrier just beyond the exposed corner. All subsequent
// movement, impacts, mesh changes and resets run through the city driver.
function stage(degrees,speed,side=1,mapped=false){
  const outside={fleet:[],boxes:[],people:[],scene:new T.Scene()}
  const player={g:new T.Group(),body:new T.Group(),trunk:new T.Group(),limbs:[],
    x:140,z:2.41,level:0,angle:0,stride:0,pace:0,swimming:false}
  const losses=[],holes=[]
  outside.buildingImpact=e=>holes.push(e)
  const driver=ride(outside,player,()=>{},(m,loss,total)=>losses.push({loss,total}))
  const angle=-side*degrees*PI/180
  const m=driver.install('sport',{id:'demo',x:140,z:1,angle})
  assert(driver.seat(m))
  Object.assign(m,{tune:tuneFor('sport'),speed,vx:speed*cos(angle),vz:-speed*sin(angle)})
  const reach=abs(sin(angle))*m.length*.5+abs(cos(angle))*m.width*.5
  const wall={x:170,z:m.z+side*(reach+.065),w:180,d:.1,h:7}
  if(mapped){
    const z=m.z+side*((m.length-m.width)*.5*abs(sin(angle))+m.width*.5+.015)
    const poly=[[es(80,z),es(250,z),es(250,z+side*12),es(80,z+side*12)]]
    outside.malmo={nav:navigation({houses:[{poly,h:7,rise:0,base:0}],ground:{closed:[]}})}
  }else outside.boxes.push(wall)
  function run(frames,turn=0,power=0){
    for(let i=0;i<frames;i++){
      driver.update(1/90,turn,power)
      assert(!(mapped?outside.malmo.nav.car(m,m.x,m.z,cos(m.angle),sin(m.angle)):boxContact(m,m.x,m.z,m.angle,wall)))
      assert(!m.tumble&&!m.inverted)
    }
  }
  return {m,driver,losses,run,outside,wall,holes}
}
function cornerDepth(m,side){
  let depth=0
  for(const {g,original} of m.shell.parts){
    const src=original.attributes.position,dst=g.attributes.position
    for(let i=0;i<src.count;i++){
      if(src.getX(i)>1.9&&src.getZ(i)*side>.48)
        depth=Math.max(depth,src.getX(i)-dst.getX(i))
    }
  }
  return depth
}
for(const mapped of [false,true])for(const side of [-1,1]){
  for(const degrees of [5,25,42,45,55,66,72,81]){
    const {m,run,losses,driver,holes}=stage(degrees,34,side,mapped)
    const tangent=m.vx
    run(1)
    assert(m.vx>.93*tangent&&m.vx<=34.01&&abs(m.vz)<.32,[mapped,side,degrees,m.vx,m.vz,tangent].join())
    if(degrees===45)assert(m.vx>27)
    if(degrees===42){
      const start=cornerDepth(m,side)
      run(6)
      const half=cornerDepth(m,side)
      run(15)
      assert(start<half&&half<cornerDepth(m,side),'corner folds progressively')
      run(34)
    }else run(55)
    assert.equal(holes.length,0)
    assert(driver.stats.sparks>0&&driver.stats.sparks<=48)
    assert(!m.totaled&&abs(m.angle)<.05&&m.speed>.6*tangent,[mapped,side,degrees,m.speed,m.angle,tangent].join())
    assert(m.x>140+.4*tangent)
    assert(!m.wear.power&&!m.wear.axles)
    if(degrees===5)assert.equal(losses.length,0)
    else{
      assert.equal(losses.length,1)
      assert(!losses[0].total)
      assert(m.wear.zones[side>0?'frontRight':'frontLeft']>.25)
      assert(cornerDepth(m,side)>.13&&cornerDepth(m,-side)<.05)
    }
    const z=m.z
    run(100,-side*.5,1)
    assert(!driver.stats.sparks&&(z-m.z)*side>1&&m.speed>5,[mapped,side,degrees,m.speed,m.angle,z,m.z,driver.stats.sparks].join())
    const parts=m.shell.parts
    driver.reset()
    assert(!m.wear&&!m.wallSlide&&!driver.stats.sparks)
    assert(parts.every(({node,original})=>node.geometry===original))
  }
}
console.log('PASS box and mapped wall contact on both sides, glancing scuff, 25–81° corner folds, speed, sparks, steering away and reset')
for(const mapped of [false,true])for(const degrees of [86,90])for(const speed of [16,34]){
  const {m,run,losses,driver,holes}=stage(degrees,speed,1,mapped)
  run(20)
  assert.equal(holes.length,1)
  assert.equal(losses.length,1)
  assert.equal(losses[0].total,speed>=27)
  assert(m.speed===0&&m.vx===0&&m.vz===0&&m.wear.zones.front)
  if(speed>=27)assert(m.totaled&&m.wrecked)
  else{
    assert(!m.wrecked)
    run(90,0,-1)
    assert(m.speed<-.5)
  }
  driver.reset()
  assert(!m.totaled&&!m.wrecked&&!m.wear)
}
console.log('PASS near-square and square stops, reverse, severe total and repair')
for(const mapped of [false,true])for(const side of [-1,1])for(const steer of [-1,0,1])for(const speed of [0,16]){
  const {m,driver,run,holes,losses}=stage(90,speed,side,mapped)
  // Release and press again after a crash. A stopped car cannot turn
  // or make smoke on its own. A parked nose against a wall works too.
  run(40)
  assert(!m.wheelSlip&&!driver.stats.smoke&&m.speed===0)
  let rearOnly=false,marks=0,smoke=0,sparks=0
  for(let i=0;i<270;i++){
    const front=m.wheelAngle,back=m.rearAngle
    run(1,i>65?0:steer,1)
    if(m.wheelSlip>2&&m.wallDrive.time<.14&&driver.stats.smoke){
      assert.equal(m.wheelAngle,front)
      rearOnly||=abs(m.rearAngle-back)>.07
    }
    assert(!m.spinout&&!m.totaled)
    marks=Math.max(marks,driver.stats.marks)
    smoke=Math.max(smoke,driver.stats.smoke)
    sparks=Math.max(sparks,driver.stats.sparks)
  }
  assert(rearOnly&&smoke>8&&smoke<=40&&sparks>0&&marks>=2)
  assert(!m.wallDrive&&!m.wheelSlip&&m.speed>10&&abs(sin(m.angle))<.03)
  assert((140-m.x)*side*(steer||1)>9)
  assert.equal(holes.length,speed?1:0)
  assert.equal(losses.length,speed?1:0)
  driver.reset()
  assert(!driver.stats.smoke&&!driver.stats.sparks)
}
for(const side of [-1,0,1]){
  const {m,driver,run,outside}=stage(90,0)
  const barriers=[1,-1].filter(s=>!side||s===side).map(s=>({x:m.x+1.35*s,z:2,w:.38,d:19,h:8}))
  outside.boxes.push(...barriers)
  for(let i=0;i<195;i++){
    run(1,0,1)
    for(const box of barriers)assert(!boxContact(m,m.x,m.z,m.angle,box))
    if(!side&&i>55)assert(m.wheelSlip>8&&driver.stats.smoke&&m.speed===0)
  }
  if(side)assert((140-m.x)*side>6)
  else{
    assert(m.wallDrive)
    run(1)
    assert(!m.wheelSlip&&!m.wallDrive)
    run(90,0,-1)
    assert(m.speed< -2&&!driver.stats.smoke)
  }
}
console.log('PASS rear axle, smoke, both wall normals and directions, blocked swing, release and reverse')
{
  const {m,driver,losses}=stage(90,34)
  m.tesla=true
  driver.update(1/90,0,1)
  assert(m.stunt?.direction===-1&&!losses.length&&!m.wear)
}
{
  const {m,driver,outside,wall}=stage(90,34)
  outside.boxes.splice(outside.boxes.indexOf(wall),1)
  const other=driver.install('sport',{id:'target',x:m.x,z:m.z+m.length+.04,angle:m.angle})
  assert(other)
  driver.update(1/90,0,1)
  assert(m.totaled&&other.totaled&&m.vz<0&&other.vz>0)
}
console.log('PASS tuned Roadster escape and two-car recoil')
