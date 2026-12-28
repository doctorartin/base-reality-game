// Time the real pointer handlers with a deterministic clock. No WebGL needed.
import assert from 'node:assert/strict'
import { controls } from '../src/controls.js'
import { action, choice, personChoice, propChoice } from '../src/interaction.js'
import { wallet } from '../src/wallet.js'
import {approachStep} from '../src/approach.js'
import {reach} from '../src/motion.js'

{
  const player={x:0,z:0},person={x:reach-.01,z:0,g:{visible:true}}
  const step=(walls=[],safe=()=>true,search=null)=>approachStep(
    {person,search,left:2,probe:{w:.64,d:.64}},player,[person],walls,safe,()=>true,.05)
  const solid={x:1,z:0,w:.18,d:.18,h:2}
  assert.equal(step([],()=>false),'ready')
  assert.equal(step([solid]),'Lost focus')
  assert.equal(step([],()=>false,person),'Path blocked')
  person.x=reach
  assert.equal(step([],()=>false),'Path blocked')
  assert.equal(step(),'walking')
  assert.deepEqual(player,{x:0,z:0})
  console.log('PASS contact within reach without a redundant step, blocked sight, blocked paths and search distance')
}

const real = {setTimeout,clearTimeout}
const jobs=new Map(), listeners={}, calls=[]
let now=20, next=0, paused=false, driving=false, current=null, looks=0
Object.assign(globalThis,{
  innerWidth:960,innerHeight:540,
  setTimeout(fn,delay){jobs.set(++next,{at:now+delay,fn});return next},
  clearTimeout(id){jobs.delete(id)}
})
function advance(ms){
  now+=ms
  for(const [id,{at,fn}] of jobs)if(at<=now){jobs.delete(id);fn()}
}
const view={setPointerCapture(){},ownerDocument:{addEventListener(key,fn){listeners[key]=fn}}}
const input=controls(view,{
  paused:()=>paused,driving:()=>driving,aim(){},look(){looks++},offer:()=>current,
  act:op=>calls.push([current.target,op.id]),exit:()=>calls.push('exit')
})
const door=n=>choice(n,action('open','Open door'),action('build','Edit room'))
const single=choice('bike',action('board','Ride bike'))
const pointer=(kind='touch',button=0,x=680,y=268)=>({
  target:view,pointerId:7,pointerType:kind,button,clientX:x,clientY:y,timeStamp:now
})
function fire(type,e){view['onpointer'+type]({...e,timeStamp:now})}
function press(e=pointer()){
  listeners.pointerdown(e)
  fire('down',e)
  advance(26)
  fire('up',e)
}
function context(e){
  let consumed=false
  view.oncontextmenu({...e,timeStamp:now,preventDefault:()=>{consumed=true}})
  return consumed
}
function expect(...items){assert.deepEqual(calls.splice(0),items)}

try {
  current=door('station')
  press();advance(254);expect()
  advance(1);expect(['station','open'])
  advance(500);expect()
  press();advance(90);current=door('station');press()
  expect(['station','build']);advance(500);expect()
  press();advance(100);current=door('shop');press()
  expect();advance(300);expect(['shop','open'])
  press();current=door('station');advance(300);expect()
  press();advance(30);current=single;press()
  expect(['bike','board']);assert.equal(jobs.size,0)
  current=door('station')
  const t=pointer()
  fire('down',t);current=door('shop');fire('up',t)
  advance(500);expect()
  press();paused=true;advance(350);paused=false;expect()
  press();listeners.pointerdown({target:{}});advance(300);expect()
  press();input.reset();advance(300);expect()
  press();fire('down',t);fire('cancel',t);advance(300);expect()
  press();current=choice('shop',action('repair','Repair'));advance(300);expect()
  console.log('PASS single once, same-target alternate only, different targets, instant single-action, UI, pause, cancel and action changes')

  current=door('station')
  for(const e of [pointer(),pointer('mouse'),pointer('mouse',2)]){
    press()
    fire('down',e)
    fire('move',{...e,clientX:e.clientX+50})
    fire('move',e)
    fire('up',e)
    advance(350);expect()
  }
  assert(looks>0)
  const l=pointer('mouse'),r=pointer('mouse',2)
  press(l);expect(['station','open'])
  fire('down',r);assert(context(r));fire('up',r);expect(['station','build'])
  press(r);expect(['station','build']);assert(context(r));assert(!context(r))
  press({...r,shiftKey:true});assert(!context({...r,shiftKey:true}))
  press({...l,button:1});expect()
  current=single;press(r);expect();assert(!context(r))
  current=null;press(r);expect();assert(!context(r))
  current=door('station');paused=true;press(r);expect();assert(!context(r));paused=false
  driving=true;press();advance(75);press();expect('exit')
  assert(!context(r))
  console.log('PASS drag out and back, left and right buttons, native context outside an alternate, vehicle double-tap exit')
  const ledger=wallet(true),npc={angry:false}
  const actions=()=>personChoice(npc,'',false,ledger.rewardAvailable(npc)?1:0,'')
  assert.equal(actions().primary.karma,1)
  ledger.social(true,npc);assert.equal(actions().primary.karma,0)
  ledger.social(true,npc);assert.equal(ledger.karma,1)
  assert.equal(actions().alternate.karma,-1)
  assert.equal(personChoice(npc,'Bat bonk',false,0,'').primary.karma,-1)
  assert.equal(propChoice({},'bollard',false).alternate,null)
  assert.equal(propChoice({},'bench').primary.id,'sit')
  console.log('PASS per-action karma, one-time reward and conditional alternate')
} finally {Object.assign(globalThis,real)}
