import './malmo/headless.mjs'
import assert from 'node:assert/strict'
import {Group,Scene} from 'three'
import {speedInput,tuneFor} from '../src/drive-feel.js'
import {boxContact} from '../src/impact.js'
import {ride} from '../src/ride.js'
import {streetAt} from '../src/traffic.js'
import {navigation} from '../src/malmo/navigation.js'
import {es} from '../src/malmo/places.js'

const {abs,cos,sin,PI,hypot}=Math
const {load}=await import('../src/malmo/data.js')
const {segmentIndex}=await import('../src/malmo/paving.js')
const data=await load(),malmo={data,nav:navigation(data),roads:segmentIndex(data)}
// A 42 cm return between Malmö houses 47900 and 465853, beside a 6.5 m road.
const approach={x:130.959261,z:-8.8446,angle:1.501912722}
function stage(type,side=1,speed=20,lip=.4,entry=null){
  const outside={fleet:[],boxes:[],people:[],scene:new Scene()}
  const losses=[],cuts=[]
  const player={g:new Group(),x:140,z:1,level:0,angle:0,stride:0}
  const driver=ride(outside,player,()=>{},(_,loss,total)=>losses.push({loss,total}))
  const start=type==='city'?approach:{x:140,z:1,angle:-side*(entry?.degrees||0)*PI/180}
  const {x,z,angle}=start,c=cos(angle),s=sin(angle)
  const walls=[
    {x:x+20,z:z+side*1.995,w:100,d:2,h:9},
    {x:x+6,z:z+side*(1.965-lip),w:4,d:2,h:9}
  ]
  if(entry){
    // At a junction the first wall may have ended before this corner.
    // Measure the catch perpendicular to the original direction of travel.
    const edge=(.965-lip-4*s*side)/c
    walls.splice(0,2,{x:x+4+entry.span/2,z:z+side*(edge+1),w:entry.span,d:2,h:9})
  }
  if(type==='city')outside.malmo=malmo
  else if(type==='mapped'){
    const houses=walls.map(({x,z,w,d,h})=>({h,rise:0,base:0,poly:[[
      es(x-w/2,z-d/2),es(x+w/2,z-d/2),es(x+w/2,z+d/2),es(x-w/2,z+d/2)
    ]]}))
    outside.malmo={nav:navigation({houses,ground:{closed:[]}})}
  }else outside.boxes.push(...walls)
  outside.buildingImpact=e=>cuts.push(e)
  const m=driver.install('compact',{id:'ledge-check',...start})
  assert(driver.seat(m))
  Object.assign(m,{tune:tuneFor('sport'),speed,vx:speed*c,vz:-speed*s})
  const pedal={sy:100,y:40}
  const tail=entry?.pursuit&&{w:6,d:6,h:1.75,responseUnit:{angle,length:4.5,width:1.93,vx:0,vz:0}}
  if(tail)outside.boxes.push(tail)
  let separated=false
  function advance(dt=1/90,power=speedInput(pedal,m)){
    if(tail&&!separated){
      tail.x=tail.responseUnit.x=m.x-4.504*c
      tail.z=tail.responseUnit.z=m.z+4.504*s
    }
    driver.update(dt,0,power)
    if(m.spinout||driver.stats.scrapes)separated=true
    assert(!outside.malmo?.nav.car(m,m.x,m.z,cos(m.angle),sin(m.angle)))
    for(const b of outside.boxes)
      if(!b.vehicle&&!b.broken&&!b.fragment)assert(!boxContact(m,m.x,m.z,m.angle,b),
        [type,side,lip,b===tail?'patrol':'wall',m.x,m.z,m.angle,b.x,b.z].join())
    assert(player.x===m.x&&player.z===m.z)
  }
  const forward=()=>(m.x-x)*c-(m.z-z)*s
  const away=()=>-side*((m.x-x)*s+(m.z-z)*c)
  return {driver,outside,m,losses,cuts,advance,forward,away}
}

function spin(type,side,speed,lip,turns,hz=90){
  const {driver,outside,m,losses,cuts,advance,forward,away}=stage(type,side,speed,lip)
  const initial=m.angle,yaw=driver.yaw
  let entered=false,smoke=0,steps=0,impact=0,wheelTravel=0,view,contact,recoil=0
  for(let i=0;i<8*hz;i++){
    const last=m.angle,wheel=m.wheelAngle||0
    advance(1/hz)
    if(!m.spinout){
      if(entered)break
      continue
    }
    if(!entered){
      assert(!driver.exit())
      entered=true;impact=m.speed;view=driver.yaw;contact=forward()
      assert.equal(m.spinout.turns,turns)
    }else{
      const step=(wheel-m.wheelAngle+2*PI)%(2*PI)
      assert(step>.01&&step<PI,'wheels keep rolling forward through the spin')
      wheelTravel+=step
    }
    steps++
    recoil=Math.max(recoil,contact-forward())
    assert(driver.coasting&&driver.speed>(turns===1?3:5)&&!m.tumble&&!m.wrecked)
    assert.equal(m.lights.count,2,'no reversing lights during the spin')
    assert((last-m.angle)*side>=-1e-6&&abs(m.angle-last)<12/hz)
    assert(abs(view-yaw)<.04&&driver.yaw===view,'camera faces the street')
    smoke=Math.max(smoke,driver.stats.smoke)
  }
  assert(entered&&!m.spinout&&!driver.coasting&&driver.driving)
  assert(steps>(.87+.5*turns)*hz&&steps<(1.16+.56*turns)*hz&&wheelTravel>18*turns)
  assert(abs((initial-m.angle)*side-turns*2*PI)<.04)
  assert(m.rims.some(r=>r.vertices.length&&r.node.geometry.attributes.position.version>steps/2))
  assert(m.wear.zones[side>0?'frontRight':'frontLeft']>(turns===1?.13:.2))
  assert(!m.wear.power&&!m.wear.axles&&losses.length===1&&!losses[0].total)
  assert.equal(cuts.length,0)
  assert.equal(driver.stats.impacts,1)
  const marks=driver.stats.marks
  assert(marks>68*turns&&marks<=288&&marks%2===0&&smoke>0&&smoke<=40)
  assert.equal(outside.scene.getObjectByName('Tyre contact patches').count,marks)
  assert(away()>3.8&&away()<6.4)
  const exit=m.speed,at=forward()
  assert(exit>impact*.4&&exit<impact)
  if(type==='city'){
    const lane=streetAt(outside,m.x,m.z)
    assert(hypot(m.x-lane.x,m.z-lane.z)+m.width/2<lane.width/2)
    assert(abs(sin(m.angle-lane.angle))<.001)
  }
  for(let i=0;i<hz;i++)advance(1/hz)
  assert(forward()>at+exit&&m.speed>exit+1&&!m.slide)
  return {impact,exit,at,marks,recoil}
}
for(const side of [1,-1])for(const type of ['box','mapped']){
  const slow=spin(type,side,14,.46,1)
  spin(type,side,18,.1,1)
  const mid=spin(type,side,25,.46,2)
  const fast=spin(type,side,36,.46,3)
  assert(slow.recoil>0&&slow.recoil<mid.recoil&&mid.recoil<fast.recoil)
  assert(slow.exit<mid.exit&&mid.exit<fast.exit)
  for(const lip of [.1,.46,.72]){
    const {driver,m,advance,forward,away,losses,cuts}=stage(type,side,3,lip)
    for(let i=0;i<160;i++){
      advance()
      assert(!m.spinout&&m.speed>=3)
    }
    assert(away()>=lip&&forward()>8&&!losses.length&&!cuts.length&&!driver.stats.impacts)
  }
}
console.log('PASS one, two and three turns on both sides, increasing recoil, spinning wheels, paired skid marks, haze, camera, low-speed deflection')
// Hold the requested speed through contact so acceleration on approach
// cannot move a test into the next band.
for(const [kmh,laps] of [[49.9,0],[50,1],[84.9,1],[85,2],[124.9,2],[125,3]]){
  const {m,advance,forward}=stage('box',1,kmh/3.6)
  let count=0
  for(let i=0;i<100;i++){
    advance(1/90,kmh/3.6/m.spec.top)
    if(m.spinout){count=m.spinout.turns;break}
  }
  assert.equal(count,laps,String(kmh))
  if(!laps)assert(forward()>5&&m.speed>6)
}
console.log('PASS impact speed transitions at 50, 85 and 125 km/h')
// A light pedal should slide the car by the depth of the ledge, without
// a secondary skid into the next lane or a long wait at parking speed.
function pass(type,side,speed,lip){
  const {m,driver,advance,forward,away,cuts,losses}=stage(type,side,speed,lip)
  const distance=type==='city'?39:4
  let time=0,slowest=speed
  while(forward()<distance&&time<distance/speed+1){
    advance(1/30,speed/m.spec.top)
    time+=1/30
    slowest=Math.min(slowest,m.speed)
    assert(!m.spinout&&!m.slide)
  }
  const delay=time-forward()/speed
  assert(forward()>=distance&&delay<(lip>1?.42:.2),[type,side,speed,lip,delay].join())
  assert(away()>=lip&&away()-lip<(type==='city'?.12:.05))
  assert(slowest>=speed*.96&&!losses.length&&!cuts.length&&!driver.stats.impacts)
}
for(const side of [1,-1])for(const type of ['box','mapped']){
  for(const [speed,lip] of [[.25,1.34],[3,1.34],[3,.46],[9,.1],[13.85,.46]])pass(type,side,speed,lip)
  const {m,driver,advance,forward,away}=stage(type,side,13.6,1.34)
  // Cross the threshold under power after the first bump.
  for(let i=0;i<80;i++){advance();assert(!m.spinout)}
  assert(m.speed*3.6>50&&forward()>10&&away()<1.39&&!driver.stats.impacts)
}
pass('city',1,3,.42)
pass('city',1,9,.42)
console.log('PASS light throttle, deep returns, accelerating through 50 km/h and Malmö below the spin threshold')
for(const side of [-1,1])for(const type of ['box','mapped']){
  for(const entry of [
    {degrees:12,span:40,pursuit:true,lip:.72,speed:16,laps:1},
    {degrees:0,span:40,pursuit:true,lip:1.34,speed:16,laps:1},
    {degrees:23,span:.18,lip:.7,speed:18,laps:1},
    {degrees:32,span:40,lip:1.34,speed:16,laps:1}
  ]){
    const {driver,m,advance,cuts,losses}=stage(type,side,entry.speed,entry.lip,entry)
    const start=m.angle
    let turns=0
    for(let i=0;i<235;i++){
      advance()
      if(m.spinout)turns++
      assert(driver.speed>4&&!m.wrecked)
    }
    assert(turns>120&&!m.spinout&&m.speed>5&&m.x>150)
    assert(abs((start-m.angle)*side-2*PI*entry.laps)<.7)
    if(entry.span>2)assert(abs(sin(m.angle))<.035,'recovered parallel to the street')
    assert(!cuts.length&&losses.length===1&&driver.stats.marks>80)
  }
  const {m,advance,losses,cuts}=stage(type,side,4,1.15,{degrees:18,span:40})
  for(let i=0;i<180;i++){advance();assert(!m.spinout&&m.speed>2)}
  assert(m.x>148&&!cuts.length&&!m.wrecked&&losses.every(hit=>!hit.total&&hit.loss<4))
}
{
  // The patrol is almost touching the rear when the nose catches. Stop
  // the pursuer at the contact instead of teleporting it through the tail
  // while the player turns. The tight gap permits a slide but no recoil.
  const {m,advance,cuts}=stage('mapped',-1,10,1.15,{degrees:12,span:40,pursuit:true})
  for(let i=0;i<180;i++){advance();assert(m.speed>4&&!m.wrecked)}
  assert(m.x>152&&abs(sin(m.angle))<.035&&!cuts.length)
}
console.log('PASS street entrances on both sides, close pursuit, short and deep corners, oblique exits and slow steering')
const run=spin('city',1,0,.42,1),phone=spin('city',1,0,.42,1,30)
assert(abs(run.exit-phone.exit)<.1&&abs(run.at-phone.at)<.35)
console.log('PASS Malmö from rest at 90 and 30 Hz, returned to the road under power',run)
{
  const {driver,outside,m,advance,forward}=stage('box')
  const p={x:m.x+3,z:m.z-3.5,bump:0}
  outside.people.push(p)
  for(let i=0;i<90;i++){advance();assert(!m.spinout)}
  assert(forward()>15&&!driver.stats.bumps&&!p.bump)
}
{
  const {driver,outside,m,advance}=stage('box')
  for(let i=0;i<35;i++)advance()
  assert(m.spinout&&driver.stats.marks)
  outside.boxes.push({x:m.x+6,z:m.z,w:1,d:20,h:7})
  for(let i=0;i<80;i++)advance()
  assert(!m.spinout&&driver.stats.impacts>=2)
}
{
  const {driver,m,advance}=stage('mapped')
  for(let i=0;i<45;i++)advance()
  assert(m.spinout&&driver.stats.marks)
  driver.reset()
  assert(!m.spinout&&!m.wear&&!driver.active&&!driver.stats.marks&&!driver.stats.smoke)
}
console.log('PASS occupied escape lane, collision during rotation and mid-spin reset')
