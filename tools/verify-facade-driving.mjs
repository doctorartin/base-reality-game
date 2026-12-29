// Real vehicle, navigation and façade cuts on small deterministic streets.
import './malmo/headless.mjs'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import * as T from 'three'
import {ride} from '../src/ride.js'
import {roadster} from '../src/opening-props.js'
import {tuneFor} from '../src/drive-feel.js'
import {navigation} from '../src/malmo/navigation.js'
import {es} from '../src/malmo/places.js'
import {quad} from '../src/stockholm/geometry.js'
registerHooks({load(url,ctx,next){
  if(url.endsWith('.webp'))return {format:'module',shortCircuit:true,source:'export default ""'}
  return next(url,ctx)
}})
const {walkIns}=await import('../src/rooms/walk-in.js')
const {sin,cos,abs,hypot,PI}=Math
const x=210,z=4,h=1/90
function stage(angle,speed){
  const scene=new T.Scene(),outside={fleet:[],boxes:[],people:[],scene}
  const player={g:new T.Group(),x:x+1.9*sin(angle),z:z+1.9*cos(angle),level:0,angle:0,stride:0}
  const losses=[],hits=[],offences=[]
  const driver=ride(outside,player,()=>{},(_,loss,total)=>losses.push({loss,total}))
  const source=driver.install('sport',{id:'fleet',x:300,z:10,angle:0})
  const {car}=roadster(outside,driver,{x,z,angle},false,[])
  driver.remove(source)
  car.locked=false
  assert.equal(driver.choose(true),car)
  assert(driver.enter())
  for(let i=0;i<48;i++)driver.update(1/30,0,0)
  assert(driver.driving)
  Object.assign(car,{tune:tuneFor('sport'),speed,vx:speed*cos(angle),vz:-speed*sin(angle)})
  outside.onTrafficOffence=(kind,m,target)=>offences.push(target)
  outside.buildingImpact=e=>hits.push(e)
  return {scene,outside,driver,car,losses,hits,offences,player}
}

// A full second of unimpeded travel, including frames shorter than the
// fixed step. Check the reading against measured displacement, not input.
for(const fps of [30,60,120])for(const speed of [20,-5]){
  const {driver,car}=stage(.47,speed)
  const pedal=speed/(speed<0?car.spec.reverse:car.spec.top)
  for(let i=0;i<fps;i++)driver.update(1/fps,0,pedal)
  const metres=hypot(car.x-x,car.z-z)
  assert(abs(metres-abs(speed))<1e-5)
  assert.equal(Math.round(driver.groundSpeed*3.6),Math.round(metres*3.6))
}
console.log('PASS 20 m forward and 5 m reverse in one second read 72 and 18 km/h at 30, 60 and 120 Hz')

// Start with an unmounted interior as in normal driving. The collision
// must cut actual triangles and bring the matching room into view.
function strike(degrees,speed,cut,blocked=false){
  const angle=PI/2+degrees*PI/180
  const {scene,outside,driver,car,losses,hits,offences,player}=stage(angle,speed)
  const group=new T.Group()
  group.name='Malmö · sammanhängande stad'
  scene.add(group)
  const ring=[[x-8,0],[x+8,0],[x+8,-13],[x-8,-13]].map(q=>es(...q))
  const house={id:12345,ring,x:ring[0][0],z:ring[0][1],poly:[ring],base:0,floors:1,h:9,rise:0,front:[]}
  const data={houses:[house],ground:{closed:[]}},nav=navigation(data)
  const wall=new T.Mesh(new T.PlaneGeometry(16,9),new T.MeshBasicMaterial({side:T.DoubleSide}))
  wall.name='Fixture · Street detail'
  wall.position.set(x,4.5,0)
  group.add(wall)
  const homes=walkIns(outside,player,()=>false)
  outside.malmo={data,nav,group}
  homes.bind(outside.malmo)
  function update(){
    scene.updateMatrixWorld(true)
    homes.update(1/30,false,null,true)
  }
  const solid=u=>new T.Raycaster(new T.Vector3(u,1.15,2),new T.Vector3(0,0,-1),0,3)
    .intersectObject(wall).length>0
  update()
  assert(!homes.active.size&&solid(x))
  outside.buildingImpact=e=>{
    hits.push(e)
    return homes.hits.vehicle(e)
  }
  if(blocked)outside.boxes.push({x,z:6.4,w:30,d:.1,h:8})
  const escape=cut&&!degrees&&!blocked
  // Follow a rescue to touchdown. Inspect angled hits before the car
  // has travelled beyond this short façade.
  const frames=escape?180:degrees?18:60
  let boosted=false
  for(let i=0;i<frames;i++){
    const u=car.x,v=car.z
    driver.update(h,0,speed/car.spec.top)
    if(!i||car.stunt){
      const actual=hypot(car.x-u,car.z-v)/h
      assert(abs(driver.groundSpeed-actual)<1e-6,'ground speed follows the chassis')
      if(!i)assert(abs(actual-speed)<1e-6)
      if(car.stunt&&actual>1){
        assert.equal(car.stunt.direction,-1)
        boosted=true
      }
    }
    if(i%3===2)update()
  }
  assert.equal(boosted,escape)
  assert.equal(car.landings,+escape)
  assert.equal(hits.length,+cut)
  assert.equal(offences.length,+cut)
  if(cut){
    assert.equal(offences[0],hits[0])
    assert(abs(hits[0].closing-speed*sin(angle))<.05)
    assert(homes.active.get('malmo:12345')?.panels.breaches.length)
  }
  if(escape)assert(!losses.length&&!car.wear&&car.z>z)
  else assert.equal(losses.length,1)
  if(degrees)assert(driver.stats.scrapes)
  if(blocked)assert(car.totaled&&losses[0].total)
  assert(!car.stunt&&!car.tumble)
  assert.equal(solid(x),!cut)
  assert(solid(x+4))
  homes.update(h,true)
  assert.equal(Number.isFinite(homes.step(x,-.35,0)),cut)
  assert.equal(homes.step(x+4,-.35,0),false)
  homes.reset()
  assert(solid(x))
}
strike(0,38,true)
strike(0,38,true,true)
for(const a of [-12,15])strike(a,38,true)
for(const a of [30,-45])strike(a,38,false)
strike(0,7,false)
console.log('PASS Roadster mesh cut, walkable gap, intact neighbour, Reset, reverse rescue, blocked crash, angle and speed exclusions')

// A light car-to-car rub just before a square wall strike must neither
// consume the surface contact nor charge a second traffic offence.
{
  const {outside,driver,car,hits,offences}=stage(PI/2,38)
  const peer=driver.install('sport',{id:'peer',x:x+2,z,angle:car.angle})
  outside.boxes.push({x,z:-.05,w:24,d:.1,h:9})
  Object.assign(car,{vx:7,skate:.15})
  driver.update(h,0,1)
  assert(car.contactTime&&car.lastPeer===peer&&!car.stunt)
  for(let i=0;i<8;i++)driver.update(h,0,1)
  assert(hits.length===1&&hits[0].closing>36&&car.stunt?.direction===-1)
  assert.equal(offences.length,1)
}
console.log('PASS separate wall strike during two-car contact cooldown')

// A raised obstacle still triggers forward recovery. A sideways skid
// with the same clear flight path loads the side suspension instead.
{
  const {outside,driver,car,hits,losses}=stage(0,38)
  outside.boxes.push({x:x+2.55,z,w:.1,d:8,h:1.3})
  driver.update(h,0,0)
  assert.equal(car.stunt?.direction,1)
  for(let i=0;i<175;i++)driver.update(h,0,0)
  assert(car.x>x+5&&car.landings===1&&!losses.length&&!hits.length)
}
for(const side of [-1,1]){
  const {outside,driver,car,hits,losses}=stage(0,0)
  Object.assign(car,{vz:side*14,skate:.2})
  outside.boxes.push({x,z:z+side*1.1,w:20,d:.1,h:7})
  for(let i=0;i<20;i++){
    driver.update(h,0,0)
    assert(!car.stunt&&!car.tumble&&!car.alt&&abs(car.pitch)<.005)
  }
  assert(losses.length===1&&losses[0].loss>12&&!hits.length)
}
console.log('PASS forward recovery over a low obstacle and no rocket or nose kick on broadside impact')

// At 2.1 m wide, both sides can enter the normal probe on one tick.
// The wider pair tests fast, shallow contact above the old speed cap.
for(const side of [-1,1])for(const [width,angle,tilt] of [[2.1,.16,3],[2.05,.47,3],[3,.35,15]]){
  const speed=74,a=angle-side*tilt*PI/180
  const {outside,driver,car,hits,losses}=stage(a,speed)
  const near=.91+abs(sin(a-angle))*1.34+.007
  const houses=[near+1,near-width-1].map(d=>{
    const ring=quad(x+side*d*sin(angle),z+side*d*cos(angle),200,2,angle)
    return {poly:[ring.map(q=>es(...q))],h:8,rise:0,base:0}
  })
  const nav=navigation({houses,ground:{closed:[]}})
  outside.malmo={nav}
  let sparks=0
  for(let i=0;i<30;i++){
    driver.update(1/30,side*.18,speed/car.spec.top)
    if(!i)assert(car.vx*cos(angle)-car.vz*sin(angle)<speed*cos(a-angle),'friction along wall')
    assert(!nav.car(car,car.x,car.z,cos(car.angle),sin(car.angle)))
    assert(!car.stunt&&!car.tumble&&!car.spinout&&!car.alt&&!car.wrecked)
    assert(abs(car.pitch)<.035&&abs(car.roll)<.11)
    sparks+=driver.stats.sparks>0
    assert(driver.stats.sparks<=48)
  }
  assert(!hits.length&&!losses.length&&!driver.stats.airborne)
  assert(sparks>=18&&driver.stats.scrapes)
  assert((car.x-x)*cos(angle)-(car.z-z)*sin(angle)>speed*.85&&car.speed>speed*.85)
}
console.log('PASS fast scrapes along either wall of angled alleys, sustained sparks, friction and planted wheels')
