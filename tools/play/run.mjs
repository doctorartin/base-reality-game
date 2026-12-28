// node --import ./tools/malmo/headless.mjs tools/play/run.mjs --streets
// Inputs drive the actual 6B chassis, jump arc, social actions and cable.
// --streets applies the geometry in courses.mjs to the live run as well.
// The ledger and button presses are fixtures.
import assert from 'node:assert/strict'
import {area} from './area.mjs'
import * as T from 'three'
import {actor,resetActor} from '../../src/people.js'
import {advance,social} from '../../src/motion.js'
import {equipment} from '../../src/play/gear.js'
import {wallet} from '../../src/wallet.js'
import {ride} from '../../src/ride.js'
import {challenges} from '../../src/play/challenges.js'
import {separation,driving,verifyRun,cue} from '../../src/play/rules.js'
import {ACTIVITY} from '../../src/play/catalog.js'
import {heading,laneAt} from '../../src/play/contestants.js'

const geometry=process.argv.includes('--streets')?await import('./courses.mjs'):null
let current,asset
const {sin,cos,min,max,atan2}=Math
const always=()=>true,noop=()=>{}
const outside={scene:new T.Scene(),fleet:[],boxes:[],people:[],
  stockholm:geometry?.city||{objects:[],street:always,blockedCar:()=>false},
  malmo:geometry?{nav:geometry.nav}:null}
function safe(x,z){
  return current?.place?asset.clear(x,z):!geometry?.obstacle(current.city==='stockholm',x,z,.34)
}
const player=actor(outside.scene,0,0,0,0)
const vehicle=ride(outside,player,noop)
const balance=wallet(true)
balance.reset()
const inventory=balance.save()
const gear=equipment({outside,player,pavements:[],balance,vehicle,camera:new T.PerspectiveCamera(),seat:{},toys:{},
  props:{items:[],make:id=>({id,mesh:new T.Mesh()})},safe,visible:always,notify:m=>assert.fail(m)})
const ledger=new Map(),finished=[]
let control,prompt,run,final,receipt,attempts=0,retries=0,moved=0,friend=null
const reactions=social(player,outside.people,outside.boxes,()=>false,(hug,p)=>{if(!hug)games.tag(p)})
const games=challenges({outside,player,vehicle,pavements:[],reactions,clear:safe,sight:always,eligible:always,alive:always,
  outdoor:always,free:always,voluntary:always,notify:m=>assert.fail(m),sound:noop,releaseActor:noop,warn:noop,
  stage(row){
    player.home=[row.x,row.z,0]
    resetActor(player)
  },
  cards(actions){
    control=actions
    return {
      prompt(row){prompt=row},
      progress(data){run=data},
      finish(data,result){final=data;receipt=result},
      hide(){prompt=run=final=receipt=null}
    }
  },
  activity:{
    get invite(){return friend},
    start(row,retry){attempts++;if(retry)retries++},
    best(row){return ledger.get(row.id)||null},
    arrive(row,d){assert.equal(friend.id,row.id);assert.ok(d>=2);moved++},
    done(row,events){
      const result=verifyRun(row.local||row,events)
      assert.ok(result)
      const best=ledger.get(row.id)||0
      ledger.set(row.id,max(best,result.score))
      finished.push({row,events})
      return {...result,first:!best,verified:true,best:max(best,result.score),reward:ACTIVITY[row.kind].reward*(best?1:3)}
    }
  }
})

function drive(row,goal,dt){
  const car=vehicle.occupied,d=separation(car,goal)
  const to=heading(row.points[run.index-1],goal)
  const at=laneAt(goal,to,row.kind==='race'?1.42:0)
  const aim=heading(car,at),diff=atan2(sin(car.angle-aim),cos(car.angle-aim))
  const steer=max(-1,min(1,diff*1.14))
  const desired=row.kind==='stunt'?car.spec.top:goal.action==='drop'?min(12,max(0,(d-2)*1.1)):
    row.kind==='race'?14.8:10
  // Lift-off coasts. Approach a drop using the service brake, then
  // release it at walking pace so the van never selects reverse.
  const brake=goal.action==='drop'&&car.speed>desired+.35
  vehicle.update(dt,steer,brake?-1:desired/car.spec.top)
}
function walk(goal,dt,state){
  const d=separation(player,goal),amount=min(5*dt,d)
  const cast=outside.gameHook
  if(cast&&d<14&&!gear.moving){
    assert.equal(balance.equipped,'grapple')
    assert.ok(gear.act('gear:hook',cast)&&gear.moving)
    state.t=state.peak=0
  }
  if(gear.moving){
    gear.pull(dt)
    state.t+=dt
    state.peak=max(state.peak,player.level)
    if(!gear.moving){
      assert.ok(separation(player,goal)<.01&&Math.abs(player.level)<.01)
      assert.ok(state.t>=.55&&state.t<1.38&&state.peak>.45)
    }
  }else if(goal.action==='tag'&&d<=1.55){
    if(!player.action){const p=outside.people.at(-1);assert.ok(reactions.start(p,false,null),JSON.stringify({d,act:p.action,t:p.t,partner:!!reactions.partner,r:p.ragdoll?.driven,b:p.bump,v:p.g.visible,x:p.x,z:p.z,a:p.angry}))}
  }else if(d>.01){
    advance(player,amount*(goal.x-player.x)/d,amount*(goal.z-player.z)/d,[],dt,safe)
  }
  if(outside.people.length)reactions.update(dt,true)
}
async function play(row){
  current=row
  Object.assign(player,{x:row.x,z:row.z})
  assert.ok(games.select(row))
  assert.equal(prompt,row)
  for(const retry of [false,true]){
    const count=finished.length
    final=run=receipt=null
    if(retry){
      control.retry()
      for(let i=0;i<80&&!games.active&&reactions.partner;i++){
        reactions.update(.04,true)
        games.tick(.04,0)
      }
    }
    else control.start()
    assert.ok(games.active&&run,row.id+' did not start '+final?.fail)
    if(!retry)control.start()
    assert.equal(run.index,1)
    if(row.kind==='parkour')assert.ok(outside.loanHook)
    const dt=retry?.05:1/30,flight={}
    let opponent=0
    if(row.kind==='parkour')gear.update(dt,true,true)
    for(let i=0;i<Math.ceil((row.limit+2)/dt)&&games.active;i++){
      const goal=row.points[run.index]
      if(driving(row.kind)){
        drive(row,goal,dt)
        const rival=outside.fleet.find(v=>v.rider)
        if(rival)opponent=max(opponent,separation(rival,row))
      }else walk(goal,dt,flight)
      games.tick(dt,0)
    }
    await Promise.resolve()
    const debug=JSON.stringify([row.id,retry,run?.index,player.x,player.z,final?.fail,run?.events.slice(-4)])
    assert.ok(final?.result,debug)
    assert.equal(finished.length,count+1)
    assert.equal(receipt.first,!retry)
    if(row.kind==='race')assert.ok(opponent>row.metres*.32,row.id+' rival only '+opponent)
    assert.ok(!outside.loanHook&&!outside.gameHook)
    if(row.kind==='parkour'){
      gear.update(dt,true,true)
      assert.ok(!balance.loan&&!gear.moving)
      assert.deepEqual(balance.save(),inventory)
    }
    assert.ok(JSON.stringify(run.events).length<60000)
    assert.equal(receipt.reward,ACTIVITY[row.kind].reward*(retry?1:3))
    if(!retry)console.log(row.id,'·',final.result.elapsed,'ms ·',final.result.score,'·',run.events.length,'samples')
  }
  games.reset()
  reactions.reset()
  assert.ok(!vehicle.occupied&&!outside.people.length&&!outside.fleet.length)
}
const native=games.routes.slice()
friend={id:native[0].id,version:1,score:1}
for(const row of native)await play(row)
assert.equal(attempts,56);assert.equal(retries,28);assert.equal(moved,2)
assert.equal(ledger.size,28)
asset=area(outside.scene)
games.mount(asset)
games.mount(asset)
assert.equal(games.routes.length,30)
const added=games.routes.filter(q=>q.place===asset.place.id)
assert.equal(added.length,2)
assert.ok(added.every(q=>q.auto&&q.city==='creator'))
assert.ok(added.some(q=>driving(q.kind))&&added.some(q=>!driving(q.kind)))
for(const row of added)await play(row)
games.unload(asset)
assert.equal(games.routes.length,28)
for(const {row,events} of finished){
  if(row.place)assert.ok(events.every(([,x,z])=>Math.abs(x)<=6000&&Math.abs(z)<=6000))
  const checked=row.local||row
  assert.ok(!verifyRun(checked,events.slice(1)))
  assert.ok(!verifyRun(checked,events.slice(0,-1)))
  assert.ok(!verifyRun(checked,[...events,...events]))
  assert.ok(!verifyRun(checked,events.map(([t,...rest])=>[Math.floor(t/10),...rest])))
  assert.ok(!verifyRun(checked,events.map((e,i)=>i===1?[e[0],e[1]+10000,...e.slice(2)]:e)))
  assert.ok(!verifyRun(checked,events.map((e,i)=>i===1?[...e,999999]:e)))
  assert.ok(!verifyRun(checked,[[0,row.x,row.z,0,0],[1,1,1,0,0]]))
  if(['contract','parkour','stunt','escape'].includes(row.kind)){
    const missing=events.map(([t,x,z,,h])=>[t,x,z,cue.sample,h])
    assert.ok(!verifyRun(checked,missing),'Missing required action '+row.kind)
  }
}
console.log('PASS 28 city and 2 creator completions and retries, replay validation and negative controls')
