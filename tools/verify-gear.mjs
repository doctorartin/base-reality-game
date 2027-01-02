// Run from the game checkout with node tools/verify-gear.mjs.
// Real model, slot, effect and prop controllers. Synthetic room, actor,
// ground and vehicle condition inputs. No account, renderer or browser.
import assert from 'node:assert/strict'
import * as T from 'three'
import {EQUIPMENT,PROPS} from '../src/play/catalog.js'
import {slotOf,wallet} from '../src/wallet.js'
import {keepsakes,equipmentModel} from '../src/keepsakes.js'
import {sales} from '../src/malmo/stock.js'
import {lessons} from '../src/teaching.js'
import {gearModel} from '../src/play/gear-art.js'
import {equipment} from '../src/play/gear.js'
import {onAvatar,launchPath,tagActor,impactMotion,shots} from '../src/play/gear-rules.js'
import {actor,pose} from '../src/people.js'
import {PlayerLook} from '../src/head.js'
import {gestures} from '../src/gestures.js'
import {arcade} from '../src/arcade.js'
import {social} from '../src/motion.js'
import {vistaPlay} from '../src/vista-play.js'
import {wrecks} from '../src/wrecks.js'

const check=(n,expected)=>assert(Math.abs(n-expected)<1e-5,n+' expected '+expected)
const stock=(id,key)=>({id,market:true,state:'stock',source:key})
const drop={x:.77,z:0,level:0}
{
  for(const [id,m] of Object.entries({...EQUIPMENT,...PROPS})){
    assert.equal(slotOf(id),m.slot||null)
    const model=m.slot?equipmentModel(id):gearModel(id)
    let draws=0,n=0
    model.traverse(o=>{
      if(!o.isMesh)return
      draws++;n+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3
      o.geometry.computeBoundingSphere()
      assert(Number.isFinite(o.geometry.boundingSphere.radius))
    })
    assert(draws&&draws<=2&&n>0&&n<2000,id+' mesh budget')
  }
  assert.equal(slotOf('toString'),null)
  assert.equal(slotOf('unknown'),null)
  const b=wallet(true),events=[]
  b.onChange((save,event)=>events.push({save,...event}))
  const cash=4500
  assert(b.restore({cash,karma:7},stock));assert.equal(events.length,0)
  assert(!b.restore({cash,karma:7,big:'pop'},stock))
  assert(!b.restore({cash,karma:7,small:'missing'},stock))
  const pop=stock('pop'),tool=stock('toolkit'),bow=stock('bow')
  assert(b.spend(35,pop));assert(!b.spend(35,pop,drop))
  assert(b.spend(60,bow));assert.equal(b.equipment,bow)
  assert(b.cycle());assert(!b.equipment)
  assert(b.cycle());assert.equal(b.equipment,pop)
  assert(b.cycle());assert.equal(b.equipment,bow)
  assert(!b.spend(20,tool))
  assert(!b.spend(20,tool,{x:Infinity,z:2}))
  assert.equal(b.cash,cash-95)
  assert(b.spend(20,tool,drop))
  assert.equal(pop.state,'ground');assert.equal(pop.x,drop.x)
  assert.deepEqual(b.save(),{cash:cash-115,karma:7,small:'toolkit',big:'bow'})
  pop.find=true
  b.setLanding(()=>drop)
  assert(b.start('claim',pop));assert(!b.start('claim',pop))
  b.setLanding(()=>null)
  assert(!b.tick(.8));assert.equal(b.small,tool);assert.equal(pop.state,'ground')
  b.setLanding(()=>drop)
  assert(b.start('claim',pop));assert(b.tick(.8));assert.equal(b.small,pop)
  assert.equal(tool.state,'ground');assert.equal(b.karma,7)
  const gold=stock('pop'),stall=sales(b,()=>gold,()=>{})
  b.setLanding(()=>null);assert.equal(stall.purchase('gold'),'full')
  b.setLanding(()=>drop);assert.equal(stall.purchase('gold'),'bought')
  assert.equal(stall.purchase('gold'),'owned');assert.equal(pop.state,'ground')
  for(const id of ['suit','cap']){assert.equal(stall.purchase(id),'bought');assert.equal(events.at(-1).id,id);assert.equal(events.at(-1).source,'counter:'+id)}
  assert.equal(b.small,gold);assert.equal(b.big,bow)
  assert(b.spend(5,null,null,'food'))
  assert.equal(events.at(-1).source,'counter:food')
  assert.equal(events.at(-1).cashDelta,-5)
  const seen=new Set()
  b.claimGuard(source=>seen.has(source)?false:!!seen.add(source))
  const coins=()=>({supply:true,id:'coins',find:true,shrub:true,key:'test',state:'ground'})
  const take=i=>{assert(b.start('claim',i));assert(b.tick(.9))}
  take(coins());assert.equal(events.at(-1).source,'shrub:test')
  const before=b.cash,n=events.length
  take(coins());assert.equal(b.cash,before);assert.equal(events.length,n)
  assert(b.reward(12,'legacy-case'));assert(!b.reward(12,'legacy-case'))
  const purse=()=>({id:'wallet',owner:{},ownerId:8,state:'ground'})
  take(purse());take(purse())
  assert.equal(events.at(-1).source,'owner:8');assert.equal(events.at(-1).cashDelta,0)
  assert.equal(b.cash,before+17)
  assert(b.start());assert(b.tick(.95))
  const save=b.save();b.reset()
  assert(b.restore(save,stock));assert.deepEqual(b.save(),save)
  assert(b.start());assert(b.tick(.95));assert.equal(b.cash,save.cash)
  let persisted
  const store={getItem:()=>persisted,setItem:(key,v)=>persisted=v}
  const coach=lessons(store)
  for(let i=0;i<5;i++)coach.used('cycle')
  assert.equal(lessons(store).progress.cycle,3)
  coach.restore();assert.equal(lessons(store).progress.cycle,0)
  console.log('PASS model budgets, slot ownership, swap rollback and recovery, gold stall, receipt guard, lesson')
}

{
  const scene=new T.Scene(),player=actor(scene,0,0,0,0),balance=wallet(true)
  const props=keepsakes(scene,player,balance,[],[],()=>true)
  props.place({id:'shotgun',x:-.2,z:.66,key:'walk'})
  props.place({id:'minigun',x:0,z:0,level:3,key:'above'})
  const item=props.items.find(i=>i.source==='find:walk')
  const step=(x,clear=true)=>props.crossed(x,0,()=>clear)
  assert(!step(0)&&!step(-2)&&!step(-.4,false))
  assert(step(-.4)===item,'swept edge of a running step')
  assert(balance.walkOver(item)&&!balance.picking&&!balance.walkOver(item))
  assert(balance.drop({x:0,z:0}))
  props.update(.5,true,false)
  assert(!step(-.2)&&!balance.walkOver(item))
  player.x=1.5;props.update(.1,true,false);player.x=0
  assert(step(.2)===item&&balance.walkOver(item))
  props.place({id:'pop',x:0,z:0,key:'other'})
  assert(balance.walkOver(step(.2)))
  assert(balance.small.id==='pop'&&balance.equipment===item)
  props.place({id:'minigun',x:0,z:0,key:'occupied'})
  assert(!step(-.2))
  assert(!balance.walkOver(props.items.find(i=>i.source==='find:occupied')))
  assert(balance.big===item)
  console.log('PASS swept pickup, no idle, blocked, other floor, immediate re-grab or silent replacement')
}

{
  const scene=new T.Scene(),player=actor(scene,0,0,0,0),balance=wallet(true)
  const original=[{x:0,z:1},{x:1,z:0},{x:0,z:-1}]
  const people=original.slice(),paid=new Set()
  let clear=true
  const props=keepsakes(scene,player,balance,people,[],()=>clear,key=>paid.has(key))
  const initial=props.items.length
  const punch=p=>props.drop(p,false,true)
  const take=(item,kind='claim')=>{
    assert(balance.start(kind,item));assert(balance.tick(.7))
    props.update(.1,true,false)
  }
  assert.deepEqual(original.map(p=>punch(p).id),['pop','bat','wallet'])
  balance.reset();props.reset()
  assert.equal(props.items.length,initial)
  const guest={x:0,z:1,home:[101,12,0],placeActor:{}}
  people.push(guest)
  assert(!props.drop(guest,false),'other impacts do not generate new street loot')
  const seen=new Set(),counts={wallet:0,bottle:0,bat:0}
  for(let i=0;i<200;i++){
    guest.home=[101+i,12,0]
    const first=punch(guest)
    assert(first&&!punch(guest))
    assert(!seen.has(first.ownerId));seen.add(first.ownerId)
    counts[first.id]++
    props.update(.4,true,false)
    assert(first.mesh.visible&&props.closest()===first)
    if(first.id==='wallet'){
      const before=balance.cash
      take(first)
      assert.equal(balance.cash,before+5)
      paid.add('owner:'+first.ownerId)
    }else take(first,'return')
    assert.equal(props.items.length,initial)
  }
  assert(counts.wallet>=155&&counts.bottle>0&&counts.bat>0)
  clear=false
  const clerk=punch({x:1,z:0,home:[10,0],armsDealer:true})
  assert.equal(clerk.id,'wallet')
  assert.deepEqual([clerk.x,clerk.z],[player.x,player.z])
  const patrol={x:0,z:1,armed:{},fixture:{x:7,z:44}}
  const gun=punch(patrol)
  take(gun)
  assert.equal(balance.equipped,'pop')
  assert(!punch(patrol))
  balance.reset();props.reset()
  assert.equal(props.items.length,initial)
  guest.home=[101,12,0]
  assert.notEqual(punch(guest).id,'wallet','no empty saved wallet')
  console.log('PASS first punch, streamed routes, tight spaces, clerk, armed patrol, receipt, return and reset',counts)
}

function fixture(){
  const scene=new T.Scene(),player=actor(scene,0,0,0,0)
  pose(player)
  const camera=new T.PerspectiveCamera(71,.75,.03,1000)
  camera.position.set(0,1.21,-4);camera.lookAt(0,1.21,4);camera.updateMatrixWorld()
  const outside={scene,people:[],boxes:[],fleet:[],block:new T.Group()}
  scene.add(outside.block)
  const balance=wallet(true),props=keepsakes(scene,player,balance,[],outside.boxes)
  let condition=.26
  const vehicle={condition:()=>condition,repair(v,dt){
    condition=Math.min(1,condition+dt*.71)
    if(condition===1)outside.restoreWreck(v)
    return true
  }}
  const toys=arcade(outside,player,()=>true,vehicle,{},()=>{})
  const flags={on:true,safe:true,inside:false,events:0,shots:0,view:true}
  const pavements=[],gesture=gestures(player)
  const vistaFX=vistaPlay(outside)
  const gear=equipment({outside,player,pavements,balance,props,vistaFX,seat:{sit:()=>true},vehicle,toys,camera,
    safe:(x,z,y,u,v)=>flags.safe&&(!flags.limit||Math.hypot(x-u,z-v)<flags.limit),visible:()=>flags.view,notify(){},layered:()=>flags.inside,
    roofTarget:()=>flags.roof?.(),aiming:()=>!!flags.aim,
    perform:(action,target,f,opts)=>opts?.pose?gesture.start(action,target,pavements,f,opts):f(),
    offence:()=>flags.events++,fireContinuous:()=>flags.shots++})
  const equip=(small=null,big=null)=>assert(balance.restore({small,big,cash:500,karma:0},props.make))
  const tick=(n=1)=>{
    for(let i=0;i<n;i++){
      if(gesture.active)gesture.move(1/30)
      pose(player)
      gesture.pose()
      if(gear.moving)gear.pull(1/30)
      toys.update(1/30,true)
      gear.update(1/30,true,flags.on)
      props.update(1/30,true,!gear.occupied)
    }
  }
  function place(id,x=0,z=1.5){
    const remove=gear.place({id,x,z,key:id})
    tick()
    const b=[...outside.cargo].find(o=>o.id===id)
    assert(b,id+' placed')
    return {b,remove}
  }
  return {scene,player,camera,outside,vehicle,toys,gear,balance,props,flags,tick,equip,place,pavements,gesture,vistaFX}
}
{
  const {player:p,balance,props,equip,outside,toys,scene}=fixture()
  const gaze=new PlayerLook(p.trunk),forward=new T.Vector3(),expected=new T.Vector3()
  for(const id of [...Object.keys(shots),'hose','extinguisher']){
    if(slotOf(id)==='small')equip(id)
    else equip(null,id)
    p.heldArcade=id
    p.festival.tracking=false
    p.pace=.9
    let turn=0
    const leg=new T.Quaternion(),baseline=new T.Quaternion()
    for(let i=0;i<=360;i++){
      const yaw=(i<=180?i:360-i)*Math.PI/90,pitch=.98*Math.sin(yaw*2)
      p.stride+=.22
      p.weaponAim={yaw,pitch,moveYaw:0,sighted:true,firing:true}
      pose(p,1/60);gaze.update(p,yaw-Math.PI,-pitch,0,1/60)
      props.update(1/60,true,true)
      const mesh=balance.equipment.mesh
      mesh.updateWorldMatrix(true,false)
      forward.set(0,0,1).transformDirection(mesh.matrixWorld)
      expected.set(Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
      assert(forward.dot(expected)>.99999,id+' bore '+i)
      assert(Math.abs(gaze.rotation.y)<=1.083&&Math.abs(p.festival.turn)<=1.84)
      assert(Math.abs(p.body.rotation.y)<=.35&&Math.abs(p.festival.turn-turn)<=16/60+.0001)
      turn=p.festival.turn
      assert.equal(p.g.rotation.y,0,id+' feet follow travel '+i)
      for(const {hip,s} of p.limbs){
        leg.multiplyQuaternions(p.body.quaternion,hip.quaternion)
        baseline.setFromEuler(new T.Euler(s*p.pace*Math.sin(p.stride)*.58,s*(.095-.058*p.pace),0))
        assert(leg.angleTo(baseline)<1e-5,id+' original running stride '+i)
      }
      if(i===90||i===270){
        assert((i===90?1:-1)*(turn+gaze.rotation.y)>2.85,'look behind over either shoulder')
      }
      if(id==='puff'&&i===90){
        const tip=outside.gearFX.muzzle(id).clone()
        assert(toys.spark(id,new T.Vector3(0,1.3,0),expected,18))
        const rocket=scene.getObjectByName('Arcade comet')
        assert(rocket.visible&&tip.distanceTo(rocket.children[0].position)<1e-6)
        toys.reset()
        assert(toys.spark(id,new T.Vector3(0,1.3,0),expected,.05))
        assert(!rocket.visible,'nearer than the tip must not launch backwards')
      }
    }
  }
  for(let i=0;i<24;i++){
    p.weaponAim.yaw=Math.PI+(i%2?.02:-.02)
    pose(p,1/60)
    if(i>10)assert(p.festival.turn>1.8,'no shoulder chatter at rear')
  }
  p.heldArcade=p.weaponAim=null
  pose(p)
  assert.equal(p.body.rotation.y,0)
  assert(!p.festival.tracking&&!p.festival.active)
  console.log('PASS ten weapons, both 360 orbits, original running stride, grip axis, neck and torso limits, rocket origin and holster')
}
{
  const {player,camera,gear,props,balance,flags,outside,equip,tick,scene}=fixture()
  equip('pop','minigun');tick()
  assert.equal(balance.small.mesh.parent,player.limbs[0].elbow)
  assert.equal(balance.big.mesh.parent,player.trunk)
  assert(onAvatar(player,camera,150,200,300,400))
  assert(!onAvatar(player,camera,15,20,300,400))
  const wall=new T.Mesh(new T.BoxGeometry(1,2,.1))
  wall.position.set(0,1,-1);wall.updateMatrixWorld()
  assert(!onAvatar(player,camera,150,200,300,400,wall))
  balance.cycle();tick()
  assert.equal(balance.small.mesh.parent,player.trunk);assert.equal(balance.big.mesh.parent,player.limbs[0].elbow)
  const start=()=>assert(gear.act('gear:start'))
  start();tick(7)
  assert.equal(flags.shots,0)
  assert(balance.equipment.mesh.children[0].rotation.z>0)
  tick(22);assert.equal(flags.shots,3);assert(!gear.firing)
  flags.aim=true;flags.shots=0;start();tick(30)
  assert(flags.shots>=5&&flags.shots<=7)
  const a=actor(scene,1,1,2,0)
  for(let i=0;i<3;i++){a.action='';assert(gear.contact(a,'minigun'))}
  assert.equal(flags.events,1)
  gear.act('gear:stop');tick();assert(!gear.firing)
  start();tick();flags.on=false;tick();assert(!gear.firing)
  flags.on=true;start();balance.cycle();tick();assert(!gear.firing)
  balance.cycle();balance.cycle()
  start();balance.spend(1,props.make('minigun'),drop);tick();assert(!gear.firing)
  start();gear.reset();assert(!gear.firing)
  const remove=props.place({id:'shotgun',x:0,z:1,key:'fixture'})
  const item=props.items.find(i=>i.source==='find:fixture')
  assert(balance.start('claim',item));assert(balance.tick(.8));remove()
  assert.equal(balance.big,item);assert.equal(item.state,'taken')
  props.place({id:'shotgun',x:0,z:1,key:'fixture'})
  assert(!props.items.some(i=>i.source==='find:fixture'&&i.state==='ground'))
  outside.boxes.push({x:0,z:0,w:8,d:8,h:5})
  assert(!gear.dropPoint())
  flags.inside=true
  assert(gear.dropPoint())
  flags.safe=false
  assert(!gear.dropPoint())
  console.log('PASS held/holstered geometry, avatar occlusion, bounded trigger, cancellation, streamed loot, walk-in drops')
}
{
  for(const id of ['pop','burst','paintball','bow','shotgun','hose','vista','minigun']){
    const who={},profile=shots[id]
    assert(tagActor(who,id,1,0));assert(!tagActor(who,id,1,0))
    let maxStep=0,x=0,peaks=0,last=0
    for(let i=0;i<90;i++){
      who.t+=1/60
      const beat=impactMotion(who,1/60,dx=>{maxStep=Math.max(maxStep,dx);x+=dx})
      if(beat>.7&&last<=.7)peaks++
      last=beat
    }
    if(profile)check(x,profile.push)
    if(id==='burst')assert.equal(profile.beats,3)
    if(['pop','burst','shotgun','vista','minigun'].includes(id)){
      assert(who.action==='fall'&&who.staysDown&&peaks===0,id+' uses lasting impact, no standing flinch')
    }
    if(id==='bow'||id==='shotgun')assert(who.action==='fall'&&x>3)
    assert(maxStep<.103)
  }
  const {scene,gear,outside}=fixture()
  const actor1=actor(scene,1,1,1,0)
  for(const id of ['bow','paintball'])for(let i=0;i<24;i++){
    actor1.action=''
    assert(gear.contact(actor1,id))
  }
  const fx=outside.gearFX
  fx.stream(new T.Vector3(),new T.Vector3(2,1.6,4),false)
  fx.update(.13)
  const visible=(name)=>scene.children.filter(o=>o.name===name&&o.visible)
  assert.equal(visible('Washable colour').length,12)
  assert.equal(visible('Arrow').length,5)
  assert(visible('Water, foam and sparks')[0].count<=64)
  const mark=visible('Washable colour')[0],x=mark.position.x
  actor1.g.position.x+=1;fx.update(.12);check(mark.position.x-x,1)
  fx.update(12);assert(mark.visible)
  fx.reset();assert(!mark.visible)
  console.log('PASS distinct hit profiles and swept motion, capped effects and paint following the costume until reset')
}
{
  const before={w:globalThis.innerWidth,h:globalThis.innerHeight}
  globalThis.innerWidth=300;globalThis.innerHeight=400
  for(const id of ['pop','burst','shotgun','vista','minigun']){
    for(const focused of [false,true]){
      const {scene,gear,outside,camera,player,toys,vistaFX,flags}=fixture()
      const who=actor(scene,1,0,2,Math.PI)
      outside.people.push(who);pose(who)
      const part=who.limbs[0].hip
      const spot=new T.Box3().setFromObject(part).getCenter(new T.Vector3())
      const direction=spot.clone().sub(camera.position).normalize()
      const hit=vistaFX.pick(camera,30,true,direction)
      assert(hit?.piece===part,id+' picked the visible part')
      if(focused){
        const screen=spot.clone().project(camera)
        assert(gear.strikeActor(who,id,{x:(screen.x+1)*150,y:(1-screen.y)*200}))
      }else{
        assert(gear.fireRay(id,camera.position,direction,30,hit))
        assert.equal(toys.result,'actor')
      }
      assert(who.action==='fall'&&who.staysDown&&!part.visible,id+' visible contact')
      assert(who.limbs[1].hip.visible&&who.limbs.every(l=>l.arm.visible),id+' no other limb')
      assert(!gear.contact(who,id,player,hit));assert.equal(flags.events,1)
      vistaFX.update(2);vistaFX.reset()
      assert(part.visible,id+' reset')
    }
  }
  globalThis.innerWidth=before.w;globalThis.innerHeight=before.h
  console.log('PASS matching bullet contact for all five guns, reticle and direct, no duplicates, reset')
}
{
  // The navigation footprint and same-floor interaction rules both say
  // no. Only the rendered surfaces between the eye and costume count.
  const {scene,gear,outside,player,camera,toys,equip,tick,flags,vistaFX}=fixture()
  equip(null,'vista')
  flags.view=false
  outside.malmo={group:{visible:true},nav:{sight:()=>false}}
  player.level=190.37
  camera.position.set(0,player.level+1.6,0)
  camera.lookAt(0,1.08,-84);camera.updateMatrixWorld()
  const who=actor(scene,1,0,-84,0)
  outside.people.push(who);pose(who)
  const direction=camera.getWorldDirection(new T.Vector3())
  const range=Math.hypot(camera.position.y,130)
  const hit=vistaFX.pick(camera,range,true,direction)
  assert.equal(hit?.p===who,true)
  assert(!vistaFX.pick(camera,130,true,direction))
  assert(!gear.contact(who,'vista',player,hit)&&!gear.strikeActor(who,'vista'))
  const wall=new T.Mesh(new T.BoxGeometry(4,4,1))
  outside.block.add(wall)
  wall.position.copy(camera.position).lerp(hit.at,.4)
  scene.updateMatrixWorld()
  assert(gear.fireRay('vista',camera.position,direction,range,hit))
  assert(toys.result!=='actor'&&!who.staysDown&&flags.events===0)
  tick(30)
  wall.position.copy(hit.at).addScaledVector(direction,6)
  scene.updateMatrixWorld()
  assert(gear.fireRay('vista',camera.position,direction,range,hit))
  assert(toys.result==='actor'&&who.staysDown&&flags.events===1)
  console.log('PASS rooftop Vista across floors, foreground wall blocks, background wall allows one visible hit')
}
{
  // Real reticle, costume triangles and capped fall solver on a synthetic
  // block. One wall behind the pedestrian, then a blocked path and no wall.
  for(const test of ['wall','blocked','open','minigun','hose','paintball']){
    const {scene,gear,outside,player,camera,toys,equip,tick,balance}=fixture()
    const id=['minigun','hose','paintball'].includes(test)?test:'bow'
    if(id==='paintball')equip(id)
    else equip(null,id)
    player.heldArcade=id;player.aimZoom=1;tick(2)
    const who=actor(scene,1,0,2,Math.PI)
    outside.people.push(who)
    const wall=new T.Mesh(new T.BoxGeometry(4,4,.2))
    wall.position.set(0,2,6.6);wall.updateMatrixWorld()
    if(test==='wall'||test==='blocked'){
      outside.block.add(wall)
      outside.boxes.push({x:0,z:6.6,w:4,d:.2,h:4})
      outside.buildings={trace(eye,dir,far){
        if(!wall.visible)return null
        return new T.Raycaster(eye,dir,.023,far).intersectObject(wall)[0]
      }}
    }
    if(test==='blocked')outside.boxes.push({x:0,z:4,w:2,d:.5,h:2})
    const reactions=social(player,outside.people,outside.boxes,()=>{})
    const step=n=>{
      for(let i=0;i<n;i++){
        reactions.update(1/30,true);tick()
        assert(reactions.impacts.live<=3)
      }
    }
    if(id==='hose')assert(gear.act('gear:spray',who))
    else{
      const direction=camera.getWorldDirection(new T.Vector3())
      const pick=vistaPlay(outside).pick(camera,30,true)
      assert.equal(pick?.p,who)
      assert(toys.spark(id,camera.position,direction,30,pick))
      assert.equal(toys.result,'actor')
      assert(gear.contact(who,id,player,pick))
      if(id==='minigun'){
        const trail=scene.getObjectByName('Shot trail')
        const from=new T.Vector3(0,-trail.scale.y*.5,0).applyQuaternion(trail.quaternion).add(trail.position)
        const barrel=balance.equipment.mesh.children[0].localToWorld(new T.Vector3(.088,0,.806))
        assert(from.distanceTo(barrel)<.001&&from.z>player.z+.5)
      }
    }
    step(12)
    if(test==='paintball'){
      const mark=scene.getObjectByName('Washable colour')
      const local=who.trunk.worldToLocal(mark.position.clone())
      assert(mark.visible&&Math.abs(local.z)>.065)
      continue
    }
    assert(who.ragdoll?.solveCount>12)
    assert(who.z>2.66)
    step(78)
    if(test==='wall'){
      const arrow=scene.getObjectByName('Arrow')
      assert(who.ragdoll.pin&&who.staysDown&&who.ragdoll.settled)
      assert(who.z>6&&who.z<6.5&&who.ragdoll.hold.y>1)
      assert(arrow.visible);check(arrow.position.z,6.5)
      wall.visible=false;step(54)
      assert(!who.ragdoll.pin&&who.ragdoll.chest.y<.6)
    }else if(test==='minigun')assert(who.staysDown&&who.ragdoll.settled&&who.action==='fall')
    else{
      if(test==='blocked')assert(who.z<3.51)
      assert(!who.staysDown&&!who.ragdoll)
    }
  }
  console.log('PASS actual aim ray, muzzle trail, paint, minigun and hose falls, bow travel, wall catch, release and obstructed sweep')
}
{
  const {player,gear,flags,pavements,balance,tick,outside,place,gesture}=fixture()
  const ball=place('football')
  assert(outside.boxes.includes(ball.b)&&pavements.includes(ball.b))
  const menu=b=>gear.menu({target:b,free:true})
  const act=(id,b)=>gear.act('gear:'+id,b)
  assert.equal(menu(ball.b).primary.id,'gear:carry')
  assert.equal(menu(ball.b).alternate.id,'gear:push')
  assert(act('carry',ball.b));tick(7)
  assert(!gear.held&&!ball.b.broken)
  gesture.reset();tick()
  assert(!gear.held&&!ball.b.broken,'interrupted pickup leaves the ball on the ground')
  assert(act('carry',ball.b));tick(15)
  assert(!gear.held&&player.body.position.y<-.28&&player.limbs[0].knee.rotation.x>1.3)
  tick(4)
  assert(gear.held&&ball.b.mesh.getWorldPosition(new T.Vector3()).y<.38)
  tick(18)
  assert.equal(ball.b.mesh.parent,player.trunk)
  assert.equal(menu(null).primary.id,'gear:useHeld')
  assert.equal(menu(null).alternate.id,'gear:dropHeld')
  assert(!balance.small&&!balance.big)
  flags.safe=false
  assert(!act('dropHeld',ball.b));assert(gear.held)
  flags.safe=true
  assert(act('dropHeld',ball.b));assert(!gear.held)
  assert(act('push',ball.b));tick(10)
  assert(!ball.b.rise&&player.limbs[0].knee.rotation.x>.9)
  tick(6)
  assert(ball.b.rise>0&&player.limbs[0].hip.rotation.x<-.55)
  tick(6)
  const height=ball.b.rise
  assert(height>.55&&ball.b.z>2.3)
  tick(16);const bounced=ball.b.rise
  tick(5);assert(ball.b.rise>bounced)
  ball.remove();assert(!outside.boxes.includes(ball.b)&&!pavements.includes(ball.b))
  const volley=place('football',player.x,player.z+1.1)
  assert(act('carry',volley.b));tick(36)
  assert.equal(menu(null).primary.label,'Kick ball')
  assert(act('useHeld',volley.b));tick(13)
  assert(gear.held&&volley.b.mesh.getWorldPosition(new T.Vector3()).y<.96)
  tick(8)
  assert(!gear.held&&volley.b.rise>.5&&volley.b.z>player.z+1)
  tick(10);volley.remove()
  player.x=player.z=0
  const chair=place('chair')
  assert(act('carry',chair.b));assert(act('useHeld',chair.b))
  tick(5);assert(chair.b.rise>1&&chair.b.z>1.5)
  chair.remove()
  // A walk-in checks each short step from the current carrier, including
  // a drop on a different floor from the original pickup.
  const carried=place('chair')
  assert(act('carry',carried.b))
  flags.limit=2;player.x=11;player.level=3.1;tick()
  assert(act('dropHeld',carried.b));assert.equal(carried.b.level,3.1)
  carried.remove();flags.limit=0;player.x=0;player.level=0
  const cart=place('cart')
  assert.equal(menu(cart.b).alternate.id,'gear:rideCart')
  assert(act('rideCart',cart.b))
  for(let i=0;i<19;i++){gear.drive(.033,0,.1);tick()}
  assert(gear.riding&&player.z>1.5&&cart.b.z-player.z>.92)
  for(const l of player.limbs){
    const tip=l.elbow.localToWorld(new T.Vector3(0,-.33,0))
    const bar=cart.b.mesh.localToWorld(new T.Vector3(l.s*.204,1.005,-.488))
    assert(tip.distanceTo(bar)<.025,'both hands grip the handle')
    assert(l.hip.rotation.x>-.8&&player.body.position.y>-.11,'standing outside basket')
  }
  const last=player.z
  flags.safe=false
  gear.drive(.1,0,.27)
  assert.equal(player.z,last);flags.safe=true
  for(let i=0;i<18;i++){gear.drive(.033,0,.1);tick()}
  const rail={x:cart.b.x,z:cart.b.z+.67,w:4,d:.12,h:.76}
  const wire=cart.b.mesh.geometry
  outside.boxes.push(rail)
  for(let i=0;i<8;i++){gear.drive(.033,0,.1);tick()}
  assert(Math.abs(cart.b.yaw)>.17&&cart.b.z<rail.z-.6,'cart recoils and pivots off rail')
  assert.equal(cart.b.mesh.geometry,wire,'no cart crumple')
  assert(Math.abs(Math.hypot(player.x-cart.b.x,player.z-cart.b.z)-.996)<.01)
  outside.boxes.pop()
  assert(act('brakeCart',cart.b))
  const stop=cart.b.z
  assert(act('leaveCart',cart.b));assert(!gear.riding)
  assert.equal(cart.b.z,stop,'letting go leaves the cart in place')
  cart.remove()
  player.x=player.z=player.angle=0
  const crate=place('crate')
  assert(!act('carry',crate.b))
  assert(crate.b.liftable&&crate.b.wall===crate.b)
  assert(crate.b.lift(1,1,1));assert(crate.b.broken&&crate.b.lifted)
  assert(!crate.b.push(1,1));assert(!act('push',crate.b))
  assert(crate.b.release(1,.34,1));tick(25)
  assert(!crate.b.broken&&!crate.b.rise&&!crate.b.lifted)
  assert(crate.b.push(3,3));tick(8);assert(crate.b.x>1)
  gear.reset();tick();check(crate.b.z,1.5)
  crate.remove()
  for(const id of ['table','bench','barrier','bin','sign','vending']){
    const {b,remove}=place(id)
    assert(menu(b).primary&&menu(b).alternate)
    if(!b.anchored)assert(act('push',b))
    else{
      assert(!b.liftable&&!b.push(2,1))
      assert(act(id==='sign'?'breakFixture':'vend',b))
      if(id==='sign')assert(b.broken&&!b.mesh.visible)
    }
    remove()
  }
  for(const id of ['chair','table','bench','barrier','bin','sign','vending']){
    const {b,remove}=place(id)
    const start=b.mesh.position.clone()
    assert.equal(b.strikeCar(10,0),id!=='vending')
    tick(6)
    if(id==='vending')assert(!b.broken&&b.mesh.position.equals(start))
    else{
      assert(b.broken&&b.mesh.position.y>start.y+.2&&b.mesh.position.distanceTo(start)>.38,id+' must visibly travel and stop blocking')
      tick(65);assert(!b.mesh||!b.mesh.visible)
    }
    remove()
  }
  const classic={x:0,z:1,kind:'bin',w:.55,d:.55,model:new T.Group()}
  assert(act('tipBin',{container:classic}));tick(17);assert(classic.z>1.4)
  gear.reset();assert.equal(classic.z,1)
  const original={x:1,z:0,extractChair:()=>true}
  assert(act('takeChair',original));assert(gear.held)
  gear.reset();assert.equal(outside.cargo.size,0)
  // A resting pair inside contact tolerance must not wake each other forever.
  const pair=[place('chair',.1,1.44),place('football',.1,1.8)]
  pair[1].b.push(0,-.17)
  tick(8)
  for(const {b,remove} of pair){assert(!b.vx&&!b.vz);remove()}
  for(let i=0;i<70;i++)gear.place({id:'chair',x:i%10,z:Math.floor(i/10)+1,key:'tile'+i})
  tick();assert.equal(outside.cargo.size,16)
  assert.equal([...outside.cargo].filter(b=>b.push(.01,.01)).length,12)
  gear.reset();player.z=100;tick();assert(!outside.cargo.size)
  assert(!pavements.length&&!outside.boxes.length)
  console.log('PASS carry, alternate, bounce, cart and barrier, forklift, legacy objects, culling and motion caps')
}
{
  const {scene,gear,tick,flags,equip,balance,player,outside,place,vehicle,camera}=fixture()
  for(const id of ['bottle','brick']){
    equip(id)
    const item=balance.small
    assert(gear.act('gear:throw',item))
    assert(!balance.small&&item.state==='flight'&&!gear.act('gear:throw',item))
    tick(92)
    assert.equal(item.state,id==='brick'?'ground':'spent')
    if(id==='brick')assert(item.z>3&&item.age>.34)
  }
  const material=new T.MeshPhongMaterial(),mesh=new T.Group()
  mesh.add(new T.Mesh(new T.BoxGeometry(1,1,2),material));scene.add(mesh)
  const v={x:0,z:2,angle:0,wall:{w:1,d:2},mesh}
  outside.fleet.push(v)
  const w=wrecks(scene)
  outside.burning=w.burning;outside.extinguish=w.extinguish;outside.restoreWreck=w.restore
  w.burn(v);w.update(.24,true);assert(w.burning(v))
  equip('toolkit');assert(!gear.act('gear:service',v))
  equip(null,'extinguisher')
  const ball=place('football')
  assert(gear.act('gear:spray',v));tick(8)
  assert(!w.burning(v)&&v.wrecked&&ball.b.z>1.5)
  assert(scene.getObjectByName('Water, foam and sparks').visible)
  ball.remove()
  equip('toolkit');assert(gear.act('gear:service',v));tick(8)
  const before=vehicle.condition(v)
  assert(before>.26&&before<1)
  flags.on=false;tick(8)
  assert.equal(before,vehicle.condition(v))
  flags.on=true;assert(gear.act('gear:service',v));tick(36)
  assert.equal(vehicle.condition(v),1);assert(!v.wrecked&&!gear.occupied)
  assert(mesh.children[0].material===material)
  const guest=actor(scene,3,0,2,0)
  outside.people.push(guest)
  equip(null,'hose')
  assert(gear.act('gear:spray',guest));assert.equal(guest.action,'fall')
  assert(flags.events===1)
  const start={x:0,z:0,level:0},target={x:0,z:11,level:0}
  assert(!launchPath(start,target,(x,z)=>Math.abs(z-6)>.3))
  assert(!launchPath(start,{...target,z:19},()=>true))
  equip(null,'grapple')
  flags.roof=()=>camera.rotation.y<1?{x:0,z:1,up:true,level:6}:null
  camera.rotation.y=1.6
  assert(!gear.menu({free:true}))
  camera.rotation.y=.3
  assert.equal(gear.menu({free:true}).primary.id,'gear:hook')
  equip(null,'hose')
  const beforeLoan=balance.save()
  let launched=0,landed=0
  outside.gameHook={...target,launch(){launched++},land(){landed++}}
  outside.loanHook=true;tick()
  assert.equal(balance.equipped,'grapple');assert(!balance.drop(drop))
  assert(gear.act('gear:hook',outside.gameHook))
  tick(13);assert(gear.moving&&player.level>1.1&&scene.getObjectByName('Grapple line').visible)
  tick(31);assert(!gear.moving&&launched===1&&landed===1)
  check(player.z,11);check(player.level,0)
  outside.loanHook=false;tick();assert.deepEqual(balance.save(),beforeLoan);assert.equal(balance.equipped,'hose')
  console.log('PASS glass and brick, real wreck and fire, staged repair, water, checked grapple and loan return')
}
