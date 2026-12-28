import assert from 'node:assert/strict'
import {controls} from '../src/controls.js'
import {chassis,startMotion} from '../src/chassis.js'
import {tuneFor} from '../src/drive-feel.js'
import {speedRuler} from '../src/drive-ruler.js'
import {readFileSync} from 'node:fs'

{
  const elements={}
  const node=id=>elements[id]??={style:{},setAttribute(key,value){this[key]=value}}
  let pref=true
  const dial=speedRuler(node,{enabled:pref,save:value=>pref=value})
  const {scale,target,needle,ticks,drivingDial}=elements
  const m={tune:tuneFor('sport'),spec:{top:50,reverse:10},pedalHeld:true}
  assert.equal(ticks.innerHTML.match(/<path/g).length,49)
  // The game's SVG icon rule used to collapse the dial to a 24 px strip.
  const css=readFileSync(new URL('../web/style.css',import.meta.url),'utf8')
  assert.match(css,/#scale svg\{[^}]*width:100%;height:auto/)
  dial.draw(null,m,0,true)
  assert(!scale.hidden&&drivingDial.checked)
  assert.equal(target.textContent,'')
  const point={sx:90,sy:640,y:580}
  dial.draw(point,m,1)
  assert.equal(scale.style.left,'90px')
  assert.equal(scale.style.top,'640px')
  assert(parseFloat(scale.style.width)>150)
  assert.equal(needle.transform,'rotate(120.0)')
  assert.equal(target.textContent,'180 km/h')
  dial.draw({...point,y:680},m,-1)
  assert.equal(needle.transform,'rotate(-120.0)')
  assert.equal(target.textContent,'-36 km/h')
  dial.draw(null,m,0,true)
  assert.equal(scale.style.left+scale.style.top+scale.style.width+target.textContent,'')
  assert.equal(needle.transform,'rotate(-80.0)')
  dial.draw(null,m,0)
  assert(scale.hidden)
  drivingDial.onclick()
  dial.draw(point,m,1)
  assert(scale.hidden&&!pref&&!drivingDial.checked)
  console.log('PASS full-size dial, idle home, contact anchor, forward and reverse requests and Help preference')
}

globalThis.innerWidth=390
function rig(tune='sport',speed=0,kind='sport'){
  const m={kind,angle:0,tune:tuneFor(tune)}
  startMotion(m)
  m.speed=m.vx=speed
  const view={setPointerCapture(){}}
  const input=controls(view,{paused:()=>false,driving:()=>true,exit(){},aim(){},look(){}})
  let time=0
  function tap(type,id,x,y){
    view['onpointer'+type]({timeStamp:time+=8,pointerId:id,clientX:x,clientY:y,pointerType:'touch'})
  }
  function frame(n=1){
    const axes=input.motion(n/90,true,m)
    for(let i=0;i<n;i++)chassis(m,...axes,1/90)
    return axes
  }
  return {m,tap,frame}
}
// A partial pedal is a target speed, including after a change of target.
{
  const {m}=rig('sport',0,'compact')
  m.pedalHeld=true
  function secondsTo(kmh){
    const target=kmh/3.6
    let n=0
    while(m.speed<target-1e-6&&n<900){
      chassis(m,0,target/m.spec.top,1/90);n++
    }
    assert(Math.abs(m.speed-target)<1e-5&&!m.braking)
    return n/90
  }
  const parking=secondsTo(10)
  assert(parking>1.24&&parking<1.32)
  startMotion(m);m.pedalHeld=true
  const pickup=secondsTo(50)
  assert(pickup>4.2&&pickup<4.5)
  m.speed=m.vx=30/3.6
  const rolling=secondsTo(60)
  assert(rolling>2.42&&rolling<2.74)
  console.log('PASS compact, low-speed control retained, brisker partial-throttle launch and 30–60 pickup')
}
const variants=['short','sport','long']
for(const variant of variants){
  const {m,tap,frame}=rig(variant)
  const reach=m.tune.pedalReach
  assert.deepEqual(m.tune,{...tuneFor('sport'),pedalReach:[46,60,78][variants.indexOf(variant)]})
  const move=up=>tap('move',1,70,630-up)
  tap('down',1,70,630)
  move(3)
  assert.deepEqual(frame(12),[0,0])
  move(reach+30)
  frame(150)
  assert(m.speed>5&&m.speed<14)
  move(reach)
  assert.equal(frame(10)[1],1)
  assert(!m.braking)
  const speed=m.speed
  move(12)
  const demand=frame(10)[1]
  assert(m.speed<speed&&!m.braking&&demand>0)
  move(23)
  assert(frame(10)[1]>demand&&!m.braking)
  move(12)
  assert.equal(frame(200)[1],demand)
  assert(Math.abs(m.speed-m.requested)<.01)
  move(reach);frame(120)
  tap('down',2,304,520);tap('move',2,340,520)
  const [turn,power]=frame(8)
  assert(turn>.65&&power===1)
  tap('move',1,106,630-reach)
  tap('up',2,340,520)
  assert.deepEqual(frame(),[0,1])
  tap('move',1,109,630-reach/2)
  const [trim,half]=frame()
  assert(!trim&&half>0&&half<1)
  tap('move',1,85,630-reach/2)
  const [back,held]=frame()
  assert(back<0&&held===half,'steering relative to handoff, throttle relative to touch-down')
  tap('down',2,310,530);tap('move',2,264,530);frame()
  tap('cancel',2,264,530)
  assert.deepEqual(frame(),[0,half])
  tap('move',1,129,630-reach/2)
  assert.deepEqual(frame(),[1,half])
  tap('cancel',1,70,380)
  assert.deepEqual(frame(),[0,0])
  assert(!m.braking&&!m.pedalHeld)
  tap('down',3,95,300);frame(5)
  assert(!m.braking&&!m.pedalHeld)
  tap('move',3,95,281);frame()
  tap('move',3,95,300);frame(4)
  assert(m.braking&&m.requested===0)
  frame(140)
  tap('move',3,95,309);frame(80)
  assert(Math.abs(m.speed)<.01&&m.requested===0)
  tap('move',3,95,328);frame(40)
  assert(m.speed<0)
  tap('up',3,95,328);frame(2)
  assert(!m.braking&&!m.pedalHeld)
  const rev=rig(variant,10)
  rev.tap('down',1,60,440);rev.tap('move',1,60,475)
  rev.frame(49)
  assert(Math.abs(rev.m.speed)<.01)
  rev.frame(45)
  assert(rev.m.speed<0)
}
console.log('PASS anchored target speed, centre braking, re-grip, handoff, reverse and lift')
function arc(tune,px,n=20,fps=90,speed=17){
  const {tap,frame,m}=rig(tune,speed)
  let slip=0,skid=0
  tap('down',1,80,540)
  for(let i=0;i<90;i+=90/fps){
    tap('move',1,80+Math.min(1,(i+90/fps)/n)*px,540)
    frame(90/fps)
    if(m.slide)skid+=1/fps
    slip=Math.max(slip,Math.abs(m.vx*Math.sin(m.angle)+m.vz*Math.cos(m.angle)))
  }
  const yaw=m.angle
  tap('up',1,80+px,540);frame(45)
  assert(!m.slide&&Math.abs(m.turn)<.01)
  return [Math.round(Math.abs(yaw)*180/Math.PI),+slip.toFixed(2),+skid.toFixed(2)]
}
for(const name of variants){
  const trim=arc(name,11),medium=arc(name,24),sweep=arc(name,40),soft=arc(name,10,20,90,32)
  console.log(name,{trim,medium,sweep,soft})
  assert(trim[0]<medium[0]&&medium[0]<sweep[0]&&trim[0]>1&&!trim[2])
  assert(!soft[2]&&sweep[2]>.32&&sweep[1]>3)
  for(const fps of [30,45,90]){
    const left=arc(name,-40,30,fps),right=arc(name,40,30,fps)
    assert.deepEqual(left,right)
    assert(left[2]>.28)
  }
  const hold=rig(name,14)
  hold.tap('down',1,95,540)
  hold.tap('move',1,142,483)
  hold.frame(150)
  assert(!hold.m.slide,'Sport recovers after a powered slide')
  hold.tap('move',1,95,483)
  hold.frame(42)
  assert(!hold.m.slide)
  for(const kind of ['petrol','ev','sport']){
    const {tap,frame,m}=rig(name,0,kind)
    tap('down',1,90,550);tap('move',1,90,451)
    let i=0
    while(m.speed<100/3.6&&i++<1200)frame()
    assert(i>90*(kind==='sport'?4:6)&&i<90*10)
    if(name==='sport')console.log(kind,'0-100',+(i/90).toFixed(2))
  }
}
console.log('PASS gradual and aggressive turns, left/right balance, recovery and acceleration')

// Real single and dual pointer paths, both steering directions. Move the
// pedal straight from reverse to forward before the body is facing ahead.
for(const kind of ['compact','ev','sport','police','van'])for(const side of [-1,1])for(const dual of [false,true]){
  const {m,tap,frame}=rig('sport',0,kind)
  tap('down',1,84,522);tap('move',1,84,573)
  frame(130)
  assert(m.speed< -6,[kind,m.speed].join())
  if(dual){
    tap('down',2,289,544);tap('move',2,289+side*54,544)
  }else tap('move',1,84+side*50,573)
  frame(22)
  assert(m.jTurn&&m.slide&&side*m.turn>3)
  if(dual)tap('up',2,289+side*54,544)
  tap('move',1,84,450)
  let min=Infinity
  for(let i=0;i<95;i++){
    frame()
    min=Math.min(min,Math.hypot(m.vx,m.vz))
  }
  assert(min>4&&!m.jTurn&&!m.shiftTime&&m.speed>5)
  assert(Math.abs(side*m.angle-Math.PI)<.08&&m.vx< -5)
  const speed=m.speed
  frame(15)
  assert(m.speed>speed)
}
{
  const {m,tap,frame}=rig('sport',0,'compact')
  tap('down',1,84,522);tap('move',1,84,574);frame(120)
  tap('move',1,96,574);frame(14)
  assert(!m.slide&&!m.jTurn&&m.speed< -6)
  tap('move',1,84,440);frame(34)
  assert(m.speed>0&&!m.shiftTime)
}
console.log('PASS reverse launch, light parking corrections, both 180° slides and direct forward pickup')
