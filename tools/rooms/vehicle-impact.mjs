// Exercise the car controller and city/creator colliders, without a GPU.
import '../malmo/headless.mjs'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {Group,Scene} from 'three'
import {ride} from '../../src/ride.js'
import {crashHealth} from '../../src/impact.js'
import {es,xz} from '../../src/malmo/places.js'
import {towerSection} from '../../src/malmo/torso-profile.js'
import {navigation as south} from '../../src/malmo/navigation.js'
import {navigation as north} from '../../src/stockholm/streets.js'
import {S} from '../../src/stockholm/places.js'
import {trafficSpace} from '../../src/stockholm/life.js'
import {quad} from '../../src/stockholm/geometry.js'
import {siteFor} from '../../src/creator/site.js'
import {sampleSelections,template,wing} from '../../src/creator/examples.js'
import {currentFormat,edgeDistance} from '../../src/creator/contract.js'
import {edges} from '../../src/rooms/facade.js'

const {abs,sin,cos,hypot,PI}=Math
function drive({x=0,z=12,angle=0,boxes=[],people=[],malmo,stockholm,place,gas=1,listen=true,parked=false,glide}){
  const scene=new Scene(),events=[],losses=[]
  const world={fleet:[],boxes,people,scene,malmo,stockholm}
  const door=glide?-1.9*glide:1.9
  const p={x:x+door*sin(angle),z:z+door*cos(angle),angle:0,level:0,g:new Group(),stride:0}
  let hp=100
  const controller=ride(world,p,()=>{},(_,loss,total)=>{
    losses.push(loss);hp=crashHealth(hp,loss,total)
  })
  if(listen)world.buildingImpact=e=>events.push(e)
  const car={x,z,angle,wall:{x,z,h:1.55},mesh:new Group(),stock:!!stockholm,place}
  controller.attachFleet({vehicles:[car]},boxes)
  car.road={edge:(_,s)=>20*s,axis:()=>0}
  if(parked)controller.attachFleet({vehicles:[{...car,x:x+8,wall:{h:1.55},mesh:new Group()}]},boxes)
  assert.equal(controller.choose(true),car)
  assert(controller.enter())
  for(let i=0;i<60;i++)controller.update(1/30,0,0)
  assert(controller.driving)
  if(glide){
    const speed=21
    Object.assign(car,{speed,vx:speed*cos(angle),vz:-speed*sin(angle)})
    for(let i=0;i<30;i++)controller.update(1/30,.1*glide,speed/car.spec.top)
  }else for(let i=0;i<135;i++)controller.update(1/30,0,gas)
  return {events,car,losses,stats:controller.stats,pose:[car.x,car.z,car.speed,car.angle,hp]}
}
function one(run,dx,dz){
  assert.equal(run.events.length,1,'hold against one wall')
  const [e]=run.events
  assert.equal(e.car,run.car)
  assert.equal(e.asset,run.car.place)
  assert(abs(hypot(e.dx,e.dz)-1)<1e-8&&e.dx*dx+e.dz*dz>.96)
  assert(e.y===1.15&&e.speed>=e.closing-1e-8&&e.closing>=3.2)
  assert(abs(run.losses[0]-e.closing*1.205)<1e-7,'pre-recoil approach speed')
  return e
}
const wall={x:8,z:12,w:2,d:18,h:9}
// Allow enough run-up for a damaging approach with the city EV.
const legacy=drive({x:-3,boxes:[wall]})
assert.equal(one(legacy,1,0).x,7)
assert(legacy.pose[4]<100)
const silent=drive({x:-3,boxes:[wall],listen:false})
for(const key of ['losses','stats','pose'])assert.deepEqual(legacy[key],silent[key])
assert.equal(one(drive({boxes:[{...wall,x:-8}],gas:-1}),-1,0).x,-7)
console.log('PASS legacy forward/reverse, one event while held, identical driving, HP and car wear counters')

const poly=[quad(8,12,2,18).map(p=>es(...p))]
const district=()=>south({houses:[],ground:{closed:[]}})
const nav=district()
nav.insert(poly,0,16,'house',{})
// Oblique strikes now scrape without cutting. Keep the existing point
// and pre-impact speed assertions on a near-normal approach instead.
assert.equal(drive({malmo:{nav},angle:.33}).events.length,0)
const m=one(drive({malmo:{nav},angle:.05}),1,0)
assert(abs(m.x-7)<.3&&m.speed>m.closing)
const city={nav:north({buildings:[],water:[]})}
Object.assign(city,trafficSpace(city))
const start={x:S+250,z:S+250,stockholm:city}
city.nav.box(258,250,2,18,0,0,22)
assert.equal(drive({...start,angle:-.27}).events.length,0)
const s=one(drive({...start,angle:-.05}),1,0)
assert(abs(s.x-(S+257))<.3)
console.log('PASS Malmö and Stockholm wall points',m.x,s.x)

// Slanted facades between the old radial sample headings must remain
// continuous tangents in both city systems, in either direction of travel.
for(const stock of [false,true])for(const side of [-1,1]){
  const a=.35,angle=a-side*.14
  const x=stock?S+250:145,z=stock?S+250:12
  const u=x+side*3.14*sin(a),v=z+side*3.14*cos(a)
  const nav=stock?north({buildings:[],water:[]}):district()
  const region={nav}
  if(stock){
    Object.assign(region,trafficSpace(region))
    nav.box(u-S,v-S,140,4,a,0,22)
  }else nav.insert([quad(u,v,140,4,a).map(p=>es(...p))],0,16,'house',{})
  const run=drive({x,z,angle,[stock?'stockholm':'malmo']:region,glide:side})
  const dist=(run.car.x-x)*cos(a)-(run.car.z-z)*sin(a)
  assert(dist>20&&run.car.speed>20.5,'preserve tangent on mapped wall')
  assert(run.stats.scrapes===1&&!run.stats.impacts&&!run.events.length&&!run.losses.length)
}
console.log('PASS mapped slanted wall scrapes with no building cut or crash')

registerHooks({load(url,ctx,next){
  if(url.endsWith('.webp'))return {format:'module',shortCircuit:true,source:'export default ""'}
  return next(url,ctx)
}})
// The original tower has a recessed door and a separate, solid basin.
// Take the real approach through the gap in the basin from street level.
{
  const {load}=await import('../../src/malmo/data.js')
  const {basin}=await import('../../src/malmo/torso.js')
  const data=await load(),nav=south(data),tower=data.houses.find(q=>q.id===449376)
  basin(nav,tower,data.ground.torso)
  const ring=towerSection(0).map(p=>xz(...p))
  const {a,b,nx,nz}=edges({ring}).find(e=>e.key==='0.7')
  const x=(a[0]+b[0])/2+9*nx,z=(a[1]+b[1])/2+9*nz
  const e=one(drive({x,z,angle:Math.atan2(nz,-nx),malmo:{nav}}),-nx,-nz)
  const gap=-edgeDistance(ring,e.x,e.z)
  assert(gap>2&&gap<3.1)
  console.log('PASS tower entrance, gap to recessed face',gap)
}
// Use the checked practice wing and actual imported carBlocked in a
// rotated test frame. Only texture/canvas rasterization is stubbed.
const canvas=document.createElement
document.createElement=()=>{
  const c=canvas(),ctx=c.getContext()
  ctx.createImageData=(w,h)=>ctx.getImageData(0,0,w,h)
  ctx.measureText=s=>({width:s.length*10})
  c.getContext=()=>ctx
  return c
}
const {attach}=await import('../../src/creator/scene.js')
const site=siteFor({cities:{},units:{}},{...sampleSelections.husavik,lon:-17.34557,size:36})
const a=.46
site.game=[[18000,18000],[18000+cos(a),18000-sin(a)],[18000+sin(a),18000+cos(a)]]
const pkg={...template(site,'Vehicle contact test'),format:currentFormat}
wing(pkg)
const place=attach(site,pkg,new Scene(),{draft:true})
const [x,z]=place.world(2,12),angle=a+PI/2
const e=one(drive({x,z,angle,place}),cos(angle),-sin(angle))
const [u,w]=place.here(e.x,e.z)
assert(abs(u-2)<.3&&abs(w-5)<.3)
const edge=drive({x,z,angle,place,gas:-1})
assert(!edge.events.length&&!edge.losses.length&&edge.car.braking)
place.blocks.push({x:2,z:7.6,w:1,d:1,h:4})
const object=drive({x,z,angle,place})
assert(object.stats.impacts&&!object.events.length)
console.log('PASS rotated creator import, local hit',u,w,'and harmless playable limit')

const fixture=district()
fixture.insert(poly,0,8,'fixture').prop={kind:'lamp'}
city.nav.box(256,250,.21,.21,0,0,6)
for(const run of [drive({malmo:{nav:fixture}}),drive(start),drive({boxes:[{...wall,kind:'tree'}]}),
  drive({boxes:[{...wall,h:1}]}),drive({parked:true})]){
  assert(run.stats.impacts>0&&!run.events.length,'other hard contact')
}
const pedestrian=drive({people:[{x:7,z:12}]})
assert(pedestrian.stats.bumps&&!pedestrian.events.length)
const slow=drive({boxes:[wall],gas:.04})
assert(!slow.events.length&&slow.losses[0]>0&&!slow.stats.impacts)
console.log('PASS street props, pole, kerb, another car, pedestrian and gentle contact excluded')
