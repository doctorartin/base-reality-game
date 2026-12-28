// Run with node --import ./tools/malmo/headless.mjs tools/verify-patrol-contact.mjs
import assert from 'node:assert/strict'
import {PerspectiveCamera,Scene,Vector3} from 'three'
import {actor,pose} from '../src/people.js'
import {advance,social} from '../src/motion.js'
import {cityResponse} from '../src/play/response.js'
import {carDistance,occupied} from '../src/traversal.js'

function street(dt=1/60,wall=false,pursuit=false){
  const scene=new Scene(),player=actor(scene,0,0,0,2.1),camera=new PerspectiveCamera(88,.48,.045,180)
  camera.position.set(0,3.8,5);camera.lookAt(0,1.52,0);camera.updateMatrixWorld()
  const boxes=wall?[{x:.64,z:0,w:.34,d:50,h:4}]:[]
  const outside={scene,people:[],boxes},vehicle={active:false,speed:0},hits=[],damage=[]
  const response=cityResponse({outside,player,camera,vehicle,barriers:[boxes],
    ground:()=>0,clear:()=>true,sight:()=>true,street:()=>null,
    hurt:u=>damage.push(u),knockdown:(car,hp)=>hits.push({car,hp})})
  const reactions=social(player,outside.people,boxes,()=>false)
  function tick(flags){
    reactions.update(dt,true,2)
    pose(player,dt);reactions.pose(dt)
    response.update(dt,flags)
  }
  if(pursuit)response.stage(3)
  else response.report('officer',{})
  tick()
  const car=response.units.find(u=>u.kind==='patrol')
  assert(car)
  function approach(speed,angle=0,offset=0,distance=3.1){
    const c=Math.cos(angle),s=Math.sin(angle)
    Object.assign(car,{x:player.x-c*distance+s*offset,z:player.z+s*distance+c*offset,
      speed,angle,stun:0,yieldTime:0,path:null,reverse:0})
  }
  return {player,boxes,car,hits,damage,vehicle,response,tick,approach}
}

{
  // Let dispatch choose its entry, route, steering and speed. Run away,
  // then change direction while the first patrol is still braking.
  const {player:p,boxes,car,hits,tick}=street(1/60,false,true)
  for(let i=0;i<360&&!hits.length;i++){
    const a=Math.atan2(car.z-p.z,car.x-p.x),step=(i>144?5:-5)/60
    advance(p,step*Math.cos(a),step*Math.sin(a),boxes,1/60,(x,z)=>!occupied(boxes,x,z))
    tick()
  }
  assert.equal(hits.length,1)
  assert(hits[0].car===car&&p.action==='knockdown')
  assert(carDistance(car,p.x,p.z)>.3,'the first contact stops the car')
}

for(const [dt,speed,angle,offset,wall] of [
  [1/60,14,0,0,false],[.08,27,.785,0,false],[1/30,21,0,.68,true]
]){
  const {player:p,boxes,car,hits,damage,response,tick,approach}=street(dt,wall)
  approach(speed,angle,offset)
  let low=Infinity,extension=0,ground=false,rise=false,standing=0
  for(let t=0;t<6;t+=dt){
    tick()
    const r=p.ragdoll
    // Measure rendered joints through flight, contact and the supported rise.
    const head=p.trunk.localToWorld(new Vector3(0,.66,0))
    if(r){
      assert(r.driven&&r.hit.car===car&&p.action==='knockdown')
      assert(!r.walls.some(b=>b.responseUnit===car),'duplicate chassis in the body solver')
      low=Math.min(low,head.y)
      const hands=p.limbs.map(l=>l.elbow.localToWorld(new Vector3(0,-.314,0)))
      extension=Math.max(extension,hands[0].distanceTo(hands[1]))
      ground||=r.grounded>0
      rise||=!!r.plan
    }else if(rise){
      assert(!p.action&&!p.bump&&!p.vehicleHit&&head.y>1.5)
      standing=t;break
    }
  }
  assert(standing>2&&standing<5&&ground&&low<.4&&extension>.55)
  assert.equal(hits.length,1)
  assert.equal(hits[0].hp,10)
  assert.equal(hits[0].car,car)
  assert(carDistance(car,p.x,p.z)>.3&&!occupied(boxes,p.x,p.z))
  assert(response.recovering)
  if(wall)assert(p.x<.18,'stayed clear of the wall')
  else assert(Math.hypot(p.x,p.z)>2,'momentum moved the player')
  // A second approach must still brake. It cannot consume the escape window.
  approach(14)
  const guard=response.units.find(u=>u.p)
  guard.wait=0
  guard.sight=true
  guard.x=guard.p.x=p.x;guard.z=guard.p.z=p.z-1.1
  const z=p.z
  for(let t=0;t<1;t+=dt){
    tick()
    assert(response.recovering&&!p.action&&!p.ragdoll)
    assert(carDistance(car,p.x,p.z)>=.3)
    advance(p,0,dt*2,boxes,dt,(x,z)=>!occupied(boxes,x,z))
  }
  assert(p.z>z+1.6&&!damage.length&&hits.length===1)
  for(let t=0;t<1;t+=dt)tick()
  assert(!response.recovering,'escape grace expires')
  assert.equal(damage.length,1,'nearby officer can attack after the grace period')
}
console.log('PASS patrol impact, joint motion, wall clearance, 10 HP, get-up, escape and finite grace')

for(const mode of ['creep','parked','miss','aboard','hidden','above']){
  const {player,car,hits,vehicle,tick,approach}=street()
  if(mode==='aboard')vehicle.active=true
  if(mode==='above')player.level=4
  approach(mode==='creep'?2:mode==='parked'?0:18,0,mode==='miss'?2.3:0,2.78)
  for(let i=0;i<30;i++){
    tick({hidden:mode==='hidden'})
    if(mode==='creep'||mode==='parked')assert(carDistance(car,0,0)>.3)
  }
  assert(!hits.length&&!player.action&&!player.ragdoll,mode)
}
{
  const {player:p,boxes,hits,car,tick,approach}=street()
  approach(0,0,0,0)
  for(let i=0;i<100;i++)tick()
  assert(!occupied(boxes,p.x,p.z)&&!hits.length,'back out of a pre-existing overlap')
  car.wrecked=true
  p.x=car.x;p.z=car.z+.2
  const blocked=z=>occupied(boxes,p.x,z,0,null,null,p)
  assert(blocked(p.z-.1)&&!blocked(p.z+.1),'a trapped player may step out of a wreck')
  p.z=car.z+car.width*.5+.32
  assert(blocked(p.z-.1),'an upright player cannot walk back into the car')
}
{
  const {player,car,response,tick,approach}=street()
  approach(15)
  for(let i=0;i<8;i++)tick()
  assert(player.ragdoll?.driven)
  response.reset()
  assert(!player.action&&!player.bump&&!player.ragdoll&&!player.vehicleHit&&!response.recovering)
  assert(!car.active)
}
console.log('PASS pursuit, slow, parked, passing, aboard, hidden, elevated, overlap, wreck and mid-fall reset')
