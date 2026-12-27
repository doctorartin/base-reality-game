// Real streamed levels, gear meshes and wallet. No browser, input or player-profile writes.
import assert from 'node:assert/strict'
import '../malmo/headless.mjs'
import {registerHooks} from 'node:module'
import {Group,Scene,PerspectiveCamera} from 'three'
import {keepsakes} from '../../src/keepsakes.js'
import {wallet} from '../../src/wallet.js'
import {roofPickups,roofSpot} from '../../src/play/roof-pickups.js'
registerHooks({load(url,c,n){ return url.endsWith('.webp')?{format:'module',shortCircuit:true,source:'export default ""'}:n(url,c)}})
const {walkIns}=await import('../../src/rooms/walk-in.js')
const {creatorBuildings}=await import('../../src/creator/occupancy.js')
const {floorPlan}=await import('../../src/rooms/level-plan.js')
const {assignPortals}=await import('../../src/rooms/facade.js')
const outside={scene:new Scene(),people:[],boxes:[]}
const player={x:100,z:200,level:0,g:new Group(),trunk:new Group()}
const balance=wallet(true),props=keepsakes(outside.scene,player,balance,[],[])
const homes=walkIns(outside,player,()=>false)
const gear=roofPickups({props,player,balance,visible:homes.visible,blocked:()=>false})
function attach(roof='flat',mark=1){
 const ring=[[-8,-7],[8,-7],[8,7],[-8,7]]
 const home={ring,levels:4,height:13.6,wall:'brick',roof}
 const pkg={name:'House',street:{version:3,houses:[home]}},before=JSON.stringify(pkg)
 const asset={pkg,street:{doors:[]},angle:Math.PI/2,world:(x,z)=>[100-z,200+x],here:(x,z)=>[z-200,100-x],
  group:new Group(),site:{kind:'area',mark:[mark,2]},roomClear:(x,z,i)=>i===0}
 outside.scene.add(asset.group)
 const detach=homes.attach(asset)
 const [b]=creatorBuildings(asset)
 const plan=floorPlan(assignPortals(b,()=>false))
 const put=(p=plan.hatch.exit,y=plan.hatch.y)=>{
  Object.assign(player,{x:p.x,z:p.z,level:y})
  homes.update(.04,true,asset)
  gear.update(homes.inside,null)
  props.update(.04,true,false)
 }
 put()
 return {asset,plan,put,detach:()=>{detach();asset.group.removeFromParent();gear.update(null,null);assert.equal(JSON.stringify(pkg),before)}}
}
const initial=props.items.length
function reset(){
  gear.reset();balance.reset();props.reset()
  assert.equal(props.items.length,initial)
}
for(const roof of ['flat','clay']){
  const {put,detach,plan}=attach(roof)
  const {hatch:a}=plan,home=homes.inside
  const p=gear.item
  assert(gear.ready()&&p.mesh.visible&&p.mesh.name==='Vista')
  assert.equal(home.live.focus(player).target,home.live.hatch)
  assert.equal(balance.equipped,undefined,'never auto-claim')
  assert.equal(props.closest(),null,'no ordinary ground action from inside')
  assert.equal(home.step(p.x,p.z,a.y,.25,a.exit.x,a.exit.z,true),p.level)
  const d=Math.hypot(p.x-player.x,p.z-player.z)
  assert(d>.3&&d<1.1)
  put(plan.cab,plan.floor(0))
  const elevator=homes.focus(null,0,null,null)
  assert.equal(elevator.alternate,'Choose floor')
  assert(!gear.item&&!gear.focus(null,null,elevator))
  put(plan.world(a.u,0),a.base)
  assert(!gear.ready()&&!gear.take(p))
  const lid=home.live.focus(player)
  assert.equal(lid.label,'Open hatch')
  lid.run()
  for(let i=0;i<16;i++)put(plan.world(a.u,0),a.base)
  assert.equal(home.live.hatch.open,1)
  assert.equal(home.step(a.exit.x,a.exit.z,a.base,.29,player.x,player.z,true),a.y)
  put()
  assert.equal(home.live.focus(player).label,'Close hatch')
  assert(gear.ready())
  for(const aspect of [390/844,1280/720]){
    const camera=new PerspectiveCamera(65,aspect,.04,130)
    camera.position.set(player.x+plan.nx*3,a.y+1.6,player.z+plan.nz*3)
    camera.lookAt(player.x,a.y+1,player.z);camera.updateMatrixWorld()
    const hit=p.mesh.position.clone().project(camera)
    assert(Math.abs(hit.x)<1&&Math.abs(hit.y)<1)
    const lid=home.live.hatch.focus(player)
    assert.equal(gear.focus(camera,hit,lid),'direct')
    assert.equal(gear.focus(camera,{x:0,y:.8},lid),'near')
    assert.equal(gear.focus(camera,hit,elevator),null)
  }
  // Newly broken support invalidates the first choice without adding a mesh.
  const first={x:p.x,y:p.level,z:p.z}
  assert(home.panels.breakSlab(plan.last,first,.27,'vista',true))
  put()
  assert(!home.panels.hole(plan.last,gear.item.x,gear.item.z))
  assert.equal(gear.item,p)
  assert(gear.take(p))
  assert(!balance.tick(.3))
  balance.cancel();put()
  assert(gear.ready())
  assert(gear.take(p));assert(balance.tick(.63));put()
  assert.equal(balance.big,p)
  assert.equal(balance.equipped,'vista')
  assert.equal(balance.karma,0)
  assert(!gear.ready()&&!gear.item&&!gear.take(p))
  detach()
  const reload=attach(roof)
  assert(!gear.ready()&&!gear.item)
  assert(balance.drop({...player}))
  reload.put()
  props.update(.35,true,false)
  assert.equal(props.closest(),p,'reclaim the original physical drop')
  assert(balance.start('claim',p)&&balance.tick(.65))
  assert.equal(props.items.length,initial+1)
  reload.detach();homes.reset();reset()
}
console.log('PASS flat and pitched creator hatches, landing, direct aim, damaged support, cancel, claim, reload, drop and reset')
{
  const {put,detach}=attach()
  const item=gear.item
  assert(balance.restore({big:'grapple',cash:0,karma:0},props.make))
  const hook=balance.big
  balance.setLanding(()=>null)
  assert(!gear.take(item))
  assert.equal(balance.big,hook)
  balance.setLanding(()=>({x:player.x+.74,z:player.z,level:player.level}))
  assert(gear.take(item)&&balance.tick(.63))
  put()
  assert(hook.state==='ground'&&balance.big===item)
  detach()
  const next=attach('flat',2)
  assert(gear.item&&gear.item!==item&&!gear.ready(),'no swap with an identical rifle')
  next.detach();homes.reset();reset()
}
{
  const site={x:112,z:274,level:15,yaw:.5,supports:(x,z)=>Math.hypot(x-112,z-274)<.55}
  assert(!roofSpot(null,site,()=>true),'blocked legacy landing')
  assert(roofSpot(null,site,()=>false),'tight legacy landing')
  for(let i=0;i<100;i++){
    const entry={...site,x:112+i*2,supports:()=>true}
    Object.assign(player,entry)
    gear.update(null,entry)
    if(i===0)for(let k=0;k<30;k++){
      gear.update(null,null);gear.update(null,{...entry})
      assert.equal(props.items.length,initial+1)
    }
    const p=gear.item
    assert(gear.take(p)&&balance.tick(.64))
    gear.update(null,entry)
    assert.equal(balance.big,p)
    assert(balance.drop(player))
    gear.update(null,null);gear.update(null,{...entry})
    assert(!gear.item&&props.items.length<=initial+8)
  }
  gear.update(null,site)
  assert(!gear.item,'oldest claim suppressed even after the loose-item limit')
  reset()
  gear.update(null,site)
  assert(gear.item)
  reset()
}
console.log('PASS legal slot swaps, legacy landing, bounded meshes and per-life claim suppression')
// Keep visible pedestrians selectable while the avatar is on the skyline.
// The street budget is horizontal, separate from the length of the shot.
{
  const {sightActors}=await import('../../src/crowd.js')
  const camera=new PerspectiveCamera(38,1,.05,1100)
  const eye={x:0,z:0,level:190}
  camera.position.set(0,191.6,0)
  camera.lookAt(0,1,-70)
  camera.updateMatrixWorld()
  const actor=(x,z,action='',visible=true)=>({x,z,level:0,action,g:{visible:false},distant:{visible}})
  const people=[actor(0,-70),actor(96,0),actor(0,-95,'fall'),actor(0,-132),actor(0,-65,'',false)]
  sightActors(people,eye,130,{camera,point:camera.position.clone()})
  assert.deepEqual(people.map(p=>p.g.visible),[true,false,false,false,false])
  assert.equal(people[0].distant.visible,false)
  assert.equal(people[1].distant.visible,true)
  sightActors(people,eye,130)
  assert.deepEqual(people.map(p=>p.g.visible),[true,true,false,false,true])
  assert.equal(people[1].distant.visible,false)
  console.log('PASS skyline actor selection, horizontal range, scope and silhouette handoff')
}
