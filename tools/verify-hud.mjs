// Run with node tools/verify-hud.mjs. Feed the actual pointer handlers,
// teaching clock and flight logic. No GPU, account or wall-clock sleeps.
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {lessonKey,lessons} from '../src/teaching.js'
import {drivingSticks} from '../src/drive-sticks.js'
import {controls} from '../src/controls.js'
import {wallet} from '../src/wallet.js'
import {statFeedback} from '../src/stat-feedback.js'

let stored=null
const storage={getItem:k=>k===lessonKey?stored:null,setItem(k,v){assert.equal(k,lessonKey);stored=v}}
const guide=lessons(storage)
const context={touch:true,ready:true,zoom:true,drive:false,aim:false,held:false}
const see=(dt=0,props={})=>guide.tick(dt,{...context,...props})
assert.equal(see(),1)
assert.equal(see(9,{held:true}),3)
assert.equal(guide.preview,null)
assert.equal(see(0),3)
assert.equal(see(12),3)
assert.equal(JSON.parse(stored).walk,0)
const touched=lessons(storage)
assert.equal(touched.tick(0,context),3) // Reload retains the invitation.
const initial=lessons()
assert.equal(initial.tick(0,context),1)
initial.activate()
assert.equal(initial.tick(.1,context),3)
assert.equal(initial.progress.walk,0)
assert.equal(JSON.parse(stored).walk,0)

{
  const node=()=>({dataset:{},style:{setProperty(key,value){this[key]=value}}})
  const left=node(),right=node(),motion={matches:false}
  globalThis.matchMedia=()=>motion
  const pads=drivingSticks(left,right)
  delete globalThis.matchMedia
  let snapshot
  const memory={getItem:()=>snapshot,setItem:(_,s)=>snapshot=s}
  let intro=lessons(memory)
  const idle=Object.freeze({})
  const pose=pad=>pad.style['--pad-pose']
  const press=Object.freeze({sx:85,sy:450,x:85,y:426})
  for(const drive of [false,true]){
    const move=drive?'drive':'walk',turn=drive?'steer':'look'
    function frame(dt,input=idle,ready=true){
      const flags=intro.tick(dt,{...context,drive,ready,zoom:false,held:input!==idle,...input})
      pads.show(input,drive?'drive':'walk',intro.preview)
      assert(!(left.dataset.demo&&right.dataset.demo))
      if(left.dataset.demo)assert(flags&1)
      if(right.dataset.demo)assert(flags&2)
      return flags
    }
    assert.equal(frame(2),1)
    assert.equal(left.dataset.demo,'solo')
    assert.match(pose(left),/0px,-19px/)
    assert.equal(frame(80,idle,false),0)
    assert.equal(left.dataset.demo,'')
    frame(0,{left:press})
    assert.equal(left.dataset.demo,'')
    assert.equal(left.style.left,'85px')
    assert.match(pose(left),drive?/-7px/:/-14px/)
    frame(4.75)
    assert.equal(left.dataset.demo,'solo')
    frame(.5)
    assert.equal(intro.preview,null)
    assert.equal(frame(3),3)
    assert.equal(right.dataset.demo,'steer')
    assert.match(pose(right),/-20px,0px/)
    frame(25,{right:press})
    assert.equal(right.dataset.demo,'')
    assert.equal(right.style.top,'450px')
    frame(4,{})
    assert.equal(intro.preview,null) // Pinch has no exposed stick.
    frame(3,{left:press,pinching:true})
    assert.equal(intro.preview,null) // Right pinch while still moving.
    frame(3)
    assert.match(pose(right),/\(20px,0px/)
    motion.matches=true
    frame(0)
    assert.match(pose(right),/\(0px,0px/)
    assert.equal(right.dataset.demo,'steer')
    motion.matches=false

    // More than two minutes later both unfinished hands still take turns.
    frame(132)
    assert.equal(left.dataset.demo,'solo')
    frame(8)
    assert.equal(right.dataset.demo,'steer')
    assert(frame(1,{right:press})&2) // Real contact keeps the untried cap past 120s.
    assert.equal(right.dataset.demo,'')
    assert.equal(intro.progress[move]+intro.progress[turn],0)
    frame(24,{left:press,first:true})
    assert.equal(left.dataset.demo,'')
    assert.equal(right.dataset.demo,'steer')
    assert.equal(intro.progress[move],0)
    frame(1)
    assert.equal(left.dataset.demo,'solo') // Cancelled without a release.

    // Each side retires separately, even across a reload or a mode change.
    const [one,two]=drive?[turn,move]:[move,turn]
    intro.used(one)
    intro=lessons(memory)
    for(let i=0;i<5;i++){
      frame(i?8:2)
      assert.equal(intro.preview.hand,drive?'solo':'steer')
      assert.equal(intro.progress[one],1)
      assert.equal(intro.progress[two],0)
    }
    intro.used(two)
    intro=lessons(memory)
    for(let i=0;i<20;i++){
      frame(1)
      assert.equal(intro.preview,null)
    }
    assert.equal(intro.progress.walk,1)
  }
  intro.restore()
  intro.tick(1,context)
  assert.equal(intro.preview.hand,'solo')
  intro.tick(3,{...context,held:true,left:true,first:true})
  assert.equal(intro.preview.hand,'steer')
  intro.tick(0,{...context,drive:true,ready:false})
  assert.equal(intro.preview,null)
  intro.tick(1,{...context,drive:true})
  assert.equal(intro.preview.hand,'solo')
  intro.tick(3,{...context,touch:false})
  assert.equal(intro.preview,null)
  for(let i=0;i<3;i++)intro.used('walkPair')
  intro.tick(5,context)
  assert.equal(intro.preview,null)
  console.log('PASS repeating thumb previews past 120s, per-hand completion, reload, pauses, takeover, reduced motion and restore')
}

let clock=0,car=false,lens=0,overview=0,focus=null,actions=[]
const view={setPointerCapture(){}}
const api=controls(view,{cue:guide,paused:()=>false,driving:()=>car,aim(){},look(){},
  offer:()=>focus,act:op=>actions.push(op.id),exit:()=>actions.push('exit'),
  magnify:d=>{const before=lens;lens=Math.min(1,Math.max(0,lens+d));return ['aim',lens-before]},
  zoom:d=>{const before=overview;overview=Math.min(1,Math.max(0,overview+d));return ['zoom',overview-before]}})
Object.assign(globalThis,{innerWidth:390,innerHeight:844})
const finger=(type,id,x,y)=>view['onpointer'+type]({timeStamp:clock+=25,pointerId:id,clientX:x,clientY:y,pointerType:'touch'})
const left=()=>finger('down',1,65,620),go=()=>finger('move',1,65,577)
const right=()=>finger('down',2,283,620),steer=()=>finger('move',2,325,620)
const upL=()=>finger('up',1,65,577),upR=()=>finger('up',2,325,620)
function step(d=.22,angle=.06) {
  const values=api.motion(.05,car)
  api.applied(d,angle)
  return values
}
function pair(){
  left();go();step()
  right();steer()
  const [x,y]=step()
  if(car)assert(x>.7&&y>.7)
  assert.equal(api.gesture.wheel,car)
  upR();upL()
}

left();finger('move',1,68,617);step();finger('up',1,68,617)
left();go();step(0);upL()
left();go();step();see(.05,api.gesture);finger('cancel',1,65,577)
assert.equal(guide.progress.walk,0)
see(.05,api.gesture)
assert.equal(guide.preview.hand,'solo')
left();go()
for(let i=0;i<80;i++)step()
assert.equal(guide.progress.walk,0)
assert.equal(see(.05,api.gesture),3)
assert.equal(guide.preview.hand,'steer')
upL()
assert.equal(guide.progress.walk,1)
assert.equal(see(),3)
assert.equal(guide.preview.hand,'steer')
for(let i=0;i<2;i++){left();go();step();upL()}
assert.equal(see(25),3)
assert.equal(lessons(storage).tick(0,context),3)
for(let i=0;i<3;i++)pair()
assert.equal(guide.progress.walkPair,3)
assert.equal(see(),3)
assert.equal(see(90,{ready:false}),0)
assert.equal(see(73,{zoom:false}),3)
assert.equal(see(1,{held:true,zoom:false}),3)
assert.equal(see(0,{zoom:false}),0)
car=context.drive=true
context.zoom=false
assert.equal(see(),1)
left();go();step();upL();assert.equal(see(),3)
for(let i=0;i<3;i++)pair()
assert.equal(guide.progress.drivePair,3)
assert.equal(see(35),3)
assert.equal(lessons(storage).tick(84,context),3)
assert.equal(see(85),0)
const returning=lessons(storage)
assert.equal(returning.tick(0,context),0)
assert.equal(returning.tick(0,{...context,drive:false}),0)
assert.equal(returning.progress.steer,3)
car=context.drive=false
console.log('PASS deliberate solo, pair, cancelled, blocked and continuous contacts, periodic cues and reload in both modes')

const onFoot={...context,zoom:true}
returning.tick(59.99,onFoot)
assert.equal(returning.tick(0,{...onFoot,aim:true}),0)
assert.equal(returning.tick(.01,{...onFoot,aim:true}),8)
assert.equal(returning.tick(.1,onFoot),0)
assert.equal(returning.tick(14,onFoot),4)
assert.equal(returning.tick(6,{...onFoot,held:true}),4)
assert.equal(returning.tick(0,onFoot),0)
returning.restore()
assert.equal(lessons(storage).tick(0,context),1)
assert.equal(lessons({getItem(){throw Error()},setItem(){throw Error()}}).tick(0,context),1)
console.log('PASS 60 foreground seconds, Aim only where supported, release fade, reset and blocked storage')

focus={target:{},primary:{id:'hug'},alternate:{id:'punch'}}
function pinch(far,from,to,cancel=false) {
  const x=far?230:34
  finger('down',3,x,370)
  finger('down',4,x+from,370)
  for(let i=1;i<=5;i++)finger('move',4,x+from+(to-from)*i/5,370)
  finger(cancel?'cancel':'up',4,x+to,370)
  finger('up',3,x,370)
}
pinch(false,98,94);pinch(true,100,123,true)
assert.equal(guide.progress.zoom+guide.progress.aim,0)
for(let i=0;i<3;i++){
  const [a,b]=i%2?[40,125]:[125,40]
  pinch(false,a,b)
  pinch(true,b,a)
  assert.equal(guide.progress.zoom,i+1)
  assert.equal(guide.progress.aim,i+1)
}
assert.deepEqual(actions,[])
assert(!api.pinching)
console.log('PASS pinch jitter and cancellation, zoom and aim in both directions without actions')

assert.equal(guide.tick(0,{...onFoot,aim:true}),0)
assert.equal(guide.tick(200,{...onFoot,aim:true}),0)
assert.equal(lessons(storage).progress.aim,3)
assert.equal(lessons(storage).progress.zoom,3)
const oldLens=lens,oldOverview=overview
pinch(true,125,40);pinch(false,40,125)
assert.equal(guide.progress.zoom,3)
assert.equal(guide.progress.aim,3)
assert(lens<oldLens)
assert(overview<oldOverview)

const icons=new Set(),deltas={},meters={statUpdates:{}}
const reduced={matches:false}
const fakeNode=()=>({dataset:{},style:{},setAttribute(){},offsetWidth:38,
  remove(){icons.delete(this);this.parent?.delete(this)}})
Object.assign(globalThis,{
  window:{addEventListener(){}},
  matchMedia:()=>reduced,
  getComputedStyle:g=>({fontSize:g.size+'px'}),
  document:{createElement:fakeNode,body:{append:icon=>icons.add(icon)}}
})
for(const [id,glyph,x,size] of [['hp','♥',20,17],['cash','$',70,17],['karma','☯︎',124,19]]){
  const flashes=deltas[id]=new Set()
  meters[id]={previousElementSibling:{textContent:glyph,size,getBoundingClientRect:()=>({left:x,top:60,width:16,height:16})},
    parentElement:{getBoundingClientRect:()=>({left:x}),append:node=>{node.parent=flashes;flashes.add(node)}}}
}
const camera=new PerspectiveCamera(65,.5,.05,100)
camera.position.set(0,1.23,5);camera.updateMatrixWorld()
const feedback=statFeedback(id=>meters[id],{x:0,z:0},camera)
const balance={cash:0,karma:0}
const flash=id=>[...deltas[id]].map(n=>n.textContent)
const totals=()=>['hp','cash','karma'].map(id=>meters[id].textContent)
feedback.reset(100,balance)
const game=wallet(true)
assert(game.start('claim',{id:'wallet',owner:{},state:'ground'}))
assert(game.tick(.64))
Object.assign(balance,{cash:game.cash,karma:game.karma})
feedback.sync(95,balance);feedback.sync(95,balance)
assert.equal(icons.size,3)
const [heart,dollar,yin]=icons,start=heart.style.transform
for(const icon of icons){
  const original=meters[icon.dataset.stat].previousElementSibling
  assert.equal(icon.textContent,original.textContent)
  assert.equal(icon.style.fontSize,original.size+'px')
}
assert.equal(heart.className,'stat-flight')
assert.equal(dollar.className,'stat-flight gain')
assert.equal(yin.className,'stat-flight')
feedback.tick(.18)
assert.notEqual(heart.style.transform,start)
assert.deepEqual(totals(),['100','0','0'])
assert.deepEqual(flash('hp'),[])
feedback.sync(85,balance)
feedback.tick(.1799)
assert.deepEqual(totals(),['100','0','0'])
feedback.tick(.0002)
assert.deepEqual(totals(),['95','5','-1'])
assert.match(heart.style.transform,/translate3d\(28px,68px/)
assert.deepEqual(flash('hp'),['−5'])
assert.deepEqual(flash('cash'),['+$5'])
assert.deepEqual(flash('karma'),['−1'])
balance.cash+=1000000;balance.karma++
feedback.sync(93,balance)
assert([...icons].some(i=>i.dataset.stat==='hp'&&i.className.includes('gain')))
feedback.tick(.18)
assert.deepEqual(totals(),['85','5','-1'])
feedback.tick(.18)
assert.deepEqual(totals(),['93','1M+','0'])
assert.deepEqual(flash('hp'),['−5','−10','+8'])
assert.deepEqual(flash('cash'),['+$5','+$1,000,000'])
assert.match(meters.statUpdates.textContent,/Karma \+1, total 0/)
feedback.tick(1)
assert.equal(icons.size+deltas.hp.size+deltas.cash.size+deltas.karma.size,0)
feedback.sync(88,balance);feedback.tick(.1)
feedback.reset(100,{cash:0,karma:0});feedback.tick(1)
assert.equal(icons.size,0)
assert.deepEqual(totals(),['100','0','0'])
assert.deepEqual(flash('hp'),[])
feedback.sync(90,{cash:125,karma:1})
reduced.matches=true
feedback.sync(80,{cash:25,karma:2})
feedback.tick(.5)
assert.equal(icons.size,0)
assert.deepEqual(totals(),['80','25','+2'])
assert.deepEqual(flash('cash'),['+$125','−$100'])
assert.deepEqual(flash('hp'),['−10','−10'])
assert.deepEqual(flash('karma'),['+1','+1'])
console.log('PASS original glyphs, 360 ms, simultaneous stats, ordered hits, exact cash, healing, reset and reduced motion')
