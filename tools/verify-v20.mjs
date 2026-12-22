import assert from 'node:assert/strict'
import * as T from 'three'
import {terrain} from '../src/terrain.js'
import {grapple} from '../src/grapple.js'
import {lookout} from '../src/loft.js'
import {vaulting} from '../src/vault.js'

const block=new T.Group(),scene=new T.Scene()
scene.add(block)
const box=(x,y,z,w,h,d)=>{
  const o=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial())
  o.position.set(x,y,z);block.add(o)
  return o
}
const deck=terrain(block)
assert.equal(lookout({x:0,z:0,nx:1,nz:0},block,deck),null)
box(0,2,0,20,4,20)
const p={x:-.31,z:0,level:4.055,stride:0}
const site={...p,pitched:true,supports:(x,z)=>deck.tread(x,z,4.055)!=null,yaw:0}
const cable=grapple({scene,block},p)
for(const rise of [.38,1.5,2.98,3,4.1,10]){
 const hut=box(2,4+rise/2,0,4,rise,4)
 deck.invalidate()
 Object.assign(p,site)
 cable.mount(site)
 assert(deck.solid(-.11,0,site.level,.23))
 const target=deck.climb(p,.13,0)
 cable.discover(deck,Math.PI/2)
 if(rise<=3){
   assert(!cable.focus(),'No hook on climbable walls')
   assert(target,'Missing short route '+rise)
   const v=vaulting(p)
   assert(v.climb(target))
   for(let i=0;i<80&&v.active;i++)v.move(.032)
 }else{
   assert(!target)
   assert(cable.focus(),'Missing grapple '+rise)
   assert(cable.launch()!=null)
   for(let i=0;i<100&&cable.moving;i++)cable.update(.04)
 }
 assert(Math.abs(p.level-4.055-rise)<.01&&p.x>0)
 assert(deck.room(p.x,p.z,p.level))
 block.remove(hut)
}
for(const sign of [-1,1]){
 const m=box(sign*2,5,0,Math.sqrt(20)+.1,.1,8)
 m.rotation.z=-sign*Math.atan(.5)
}
deck.invalidate()
for(let i=-38;i<=38;i++){
 const x=i/10,h=deck.roofAt(x,0,10)
 assert(Math.abs(h-(6.056-Math.abs(x)*.5))<.002)
 assert(deck.tread(x,0,h+.055)!=null)
}
console.log('PASS unavailable lobby, low and high roof transitions, both faces of ridge')

// V21. Intersect the actual scene wall from either face, including a steep boom.
import {descent} from '../src/descent.js'
{
 const terrainGroup=new T.Group()
 const b=new T.Mesh(new T.BoxGeometry(.4,12,10),new T.MeshBasicMaterial())
 b.position.set(1,6,0)
 terrainGroup.add(b)
 const surface=terrain(terrainGroup)
 const position=new T.Vector3(5,8,0)
 surface.protect(0,1.55,0,position)
 assert(position.x>0&&position.x<.8)
 position.set(-3,4,0)
 surface.protect(4,1.55,0,position)
 assert(position.x>1.2&&position.x<4)
 const floor=x=>x<=.05?2.45:0
 const avatar={level:2.5,x:0,z:0,angle:0}
 const descentMotion=descent(avatar,{height:floor,roofAt:floor,solid:()=>false})
 assert(!descentMotion.start(.12,0,true,[],()=>false))
 assert(descentMotion.start(.12,0,true,[],()=>true))
 for(let i=0;i<34;i++)descentMotion.move(1/60)
 assert(avatar.x>.1&&avatar.level>0&&avatar.level<2.5)
 while(descentMotion.active)descentMotion.move(1/60)
 assert(avatar.x>.35&&avatar.level===0)
 console.log('PASS camera obstruction on both faces and controlled climb-down')
}
