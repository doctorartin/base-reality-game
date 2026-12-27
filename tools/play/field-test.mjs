// Synthetic sight lines and safety boundaries. The real game controller
// and actual roofs are exercised by VERIFY_GEAR=1 tools/verify-game.mjs.
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {security,covering} from '../../src/play/armorer.js'
import {lineTarget} from '../../src/play/roof-lines.js'
import {launchPath} from '../../src/play/gear-rules.js'
import {markerIndex,radarSlots} from '../../src/play/discovery.js'

{
  const actor={x:0,z:-3,level:0},camera=new PerspectiveCamera()
  camera.position.set(0,1.44,0)
  assert(covering(camera,actor))
  camera.rotation.y=.35
  assert(!covering(camera,actor))
  camera.rotation.set(.95,0,0)
  assert(!covering(camera,actor))
  const gate=security()
  assert(!gate.step(.05,'a',false))
  assert(gate.step(.04,'a',true))
  assert(!gate.step(.45,'a',true))
  assert(gate.step(.51,'a',true))
  assert(!gate.hit('a','paintball'))
  assert(!gate.hit('a','hose'))
  assert(gate.hit('a','pop'))
  assert(!gate.step(4,'a',true))
  assert(gate.closed('a')&&!gate.closed('b'))
  gate.reset()
  assert(!gate.closed('a'))
}
{
  const b={id:'flat',ring:[[0,0],[24,0],[24,14],[0,14]],holes:[[[9,5],[14,5],[14,9],[9,9]]],
    top:19.2,roof:true,clear:()=>true,active:()=>true}
  const homes={roofs:()=>[b],active:new Map()}
  const player={x:3,z:-2,level:0}
  const input={yaw:Math.PI,pitch:.1,player,homes,clear:()=>0,legacy:()=>null}
  assert(!lineTarget(input),'a roof over 18 metres away is out of reach')
  assert(!launchPath(player,{x:3,z:-2,level:18.01,up:true}))
  assert(!launchPath({x:1,z:0,level:18},{x:2,z:0,level:0,down:true}))
  assert(launchPath({x:0,z:0,level:30},{x:0,z:0,level:48,up:true}))
  b.top=16.2
  const roof=lineTarget(input)
  assert(roof?.up&&roof.supports(3,3)&&!roof.supports(12,6))
  assert(!lineTarget({...input,clear:()=>null}))
  assert(!lineTarget({...input,yaw:0}))
  const up=launchPath(player,roof)
  const at={}
  for(let i=0;i<80;i++){
    up.at(up.seconds*i/80,at)
    if(at.z>=0)assert(at.level>b.top)
  }
  assert(up.at(up.seconds,at))
  assert(Math.abs(at.x-roof.x)<1e-5&&Math.abs(at.level-roof.level)<1e-5)
  const edge={...input,high:roof,player:{x:21.5,z:7,level:roof.level},yaw:-Math.PI/2,pitch:.49}
  assert(!lineTarget({...edge,pitch:-.27}))
  assert(!lineTarget({...edge,clear:()=>null}))
  const down=lineTarget(edge)
  assert(down?.down&&down.x>24&&down.z===7)
  const path=launchPath(edge.player,down)
  for(let i=0;i<80;i++){
    path.at(path.seconds*i/80,at)
    if(at.x<24)assert(at.level>b.top)
  }
  assert(path.at(path.seconds,at)&&Math.abs(at.level)<1e-5)
  const courtyard=lineTarget({...edge,player:{x:8,z:6,level:roof.level}})
  assert(courtyard?.down&&courtyard.x>9&&courtyard.x<14)
  const fromLift={...edge,high:null,homes:{inside:{b,plan:{roof:true}}}}
  assert(lineTarget(fromLift)?.down)
  assert(!lineTarget({...edge,player:{x:5,z:2,level:roof.level}}))
  assert(!lineTarget({...input,player:{x:0,z:-11,level:0}}))
}
{
  const index=markerIndex(),player={x:0,z:0},all=()=>true
  const flag={x:0,z:0,id:'start'},shop={x:0,z:-1.6,door:{x:0,z:-3}}
  index.rebuild([flag,{x:20,z:0,hidden:true},{x:193,z:15}],[shop])
  const entries=index.near(player,all)
  assert.equal(entries.length,2)
  assert.equal(entries[1].z,shop.door.z)
  const slots=radarSlots(entries,player,2,Math.PI/2)
  assert.equal(slots.length,2)
  assert(slots.every(q=>Math.hypot(q.a,q.b)>41&&Math.hypot(q.a,q.b)<=101))
  assert(Math.abs(slots[1].u-6)<1e-5)
  assert(Math.hypot(slots[1].a-slots[0].a,slots[1].b-slots[0].b)>45)
  assert.equal(index.near(player,(_,isShop)=>!isShop).length,1)
  index.rebuild([],[])
  assert(!index.near(player,all).length)
}
console.log('PASS dealer reticle and lock, two-sided wall lines, courts, clear landings, minimap rotation and marker separation')
