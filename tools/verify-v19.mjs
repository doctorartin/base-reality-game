import assert from 'node:assert/strict'
import * as T from 'three'
import {roofSpace} from '../src/roof-space.js'
import {terrain} from '../src/terrain.js'
import {vaulting,planVault} from '../src/vault.js'
import {bridgeDive} from '../src/canal.js'
import {grapple} from '../src/grapple.js'
import {outline} from '../src/focus.js'
import {streetPlay} from '../src/street-play.js'

const box=(group,x,y,z,w,h,d)=>{
 const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial())
 m.position.set(x,y,z);group.add(m);return m
}
const ok=()=>true
for(const level of [0,5]){
 for(const rise of [.45,1.5,2.1,3,3.2]){
  const block=new T.Group(),p={x:-.33,z:0,level,stride:0}
  box(block,-1.5,level-.2,0,3,.4,4)
  box(block,2,level+rise/2,0,4,rise,4)
  const ground=terrain(block),v=vaulting(p)
  const target=ground.ledge(p,.1,0,ok)
  if(rise>3){assert(!target);continue}
  assert(target?.supports(target.x,0),JSON.stringify({level,rise}))
  assert(v.climb(target))
  let frames=0
  while(v.active&&frames++<130){v.move(.015);if(p.x>.05)assert(p.level>=level+rise-.28)}
  assert(p.x>.2&&Math.abs(p.level-level-rise)<.01)
  p.x=-.33;p.level=level
  box(block,0,level+rise+.64,0,.1,1.8,4)
  ground.invalidate()
  assert(!ground.ledge(p,.1,0,ok),'No climb through a second wall')
 }
}
for(const b of [{kind:'bollard',h:.63,w:.37},{seat:0,h:.48,w:1},{kind:'bench',h:1.04,w:.86},{kind:'fence',h:1.2,w:.22},{rack:true,h:.94,w:1.4}]){
 const p={x:0,z:0},o={...b,x:.39+b.w/2,z:0,d:1}
 assert(planVault(p,.12,0,[o],ok))
 assert(!planVault(p,.12,0,[o,{x:o.x+o.w/2+.1,z:0,w:.2,d:3,h:5}],ok))
}
const terrace=new T.Group()
box(terrace,.05,.52,0,.1,1.04,3)
const site={level:0,x:-.32,z:0}
assert(roofSpace(terrace,site).hop(site,.1,0,ok))
assert(!roofSpace(terrace,site).hop(site,.1,0,x=>x<.3))
box(terrace,.4,2,0,.08,4,3)
assert(!roofSpace(terrace,site).hop(site,.1,0,ok))
const rail={rail:-1,x:74.5,z:12.53}
assert(!bridgeDive({x:77.55,z:13},0,-.2,[rail]))
assert(bridgeDive({x:74.5,z:13},0,-.2,[rail]))
const scene=new T.Scene(),block=new T.Group()
scene.add(block)
const base=box(block,0,0,0,12,.1,12)
const person={x:0,z:0,level:.05,stride:0}
const hook=grapple({scene,block},person)
hook.mount({...person,yaw:0,supports:(x,z)=>Math.abs(x)<6&&Math.abs(z)<6})
Object.assign(person,{x:hook.origin.x,z:hook.origin.z})
assert(hook.focus()&&hook.highlight.name==='Wall anchor')
const set=outline(scene)
Object.assign(globalThis,{innerWidth:390,innerHeight:844})
set(hook.highlight)
assert(hook.highlight.getObjectByName('Focus contour'))
set(null)
hook.launch()
for(let i=0;i<60;i++)hook.update(.05)
assert(hook.focus()&&hook.highlight.name==='Rappel post')
hook.reset()
const camera=new T.PerspectiveCamera(60,390/844,.1,30)
camera.position.set(0,2,2);camera.lookAt(0,0,0)
camera.updateMatrixWorld();scene.updateMatrixWorld()
person.x=person.z=person.level=0
const effects=streetPlay({scene,block,boxes:[]},person)
const point={x:195,y:422}
assert.match(effects.act(camera,true,point),/Chalk flower/)
const chalk=effects.focus(camera)
assert(chalk?.searchMask)
set(chalk)
assert(scene.getObjectByName('Focus contour'))
assert.match(effects.act(camera,false,point),/washed away/)
assert(!effects.focus(camera))
set(null)
console.log('PASS ground and roof mantles, wall rejection, vaults, dives, anchors, return posts and chalk contours')
