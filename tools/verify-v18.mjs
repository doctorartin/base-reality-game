import assert from 'node:assert/strict'
import * as T from 'three'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {cityPlan} from '../src/world-atlas.js'
import {inspectDesign,revision} from '../src/world-kits.js'
const stock=JSON.parse(gunzipSync(readFileSync('src/stockholm.gz')))
const row=JSON.parse(readFileSync('src/capitals.json')).find(r=>r[0]==='SE0')
const city=cityPlan(row,stock)
const added=city.areas.filter(a=>a.optional)
assert.equal(city.areas.length-added.length,7)
assert(added.length>190)
for(const z of added){
 const design={building:null,floors:4,height:15,finish:'red-brick',roof:'flat',frontage:0,approach:'minX',spacing:3.4,source:'Synthetic test'}
 try{inspectDesign(z,{format:'junction/district/1',area:z.id,revision:revision(z),design,activity:'busy'})}catch(e){console.error(z.label,z.id);throw e}
}
console.log('PASS',added.length,'new Stockholm projects')
import {planVault,vaulting} from '../src/vault.js'
import {roofSpace,routes} from '../src/roof-space.js'
import {grapple} from '../src/grapple.js'
const p={x:0,z:0,level:5.055,stride:0}
const rack={x:.53,z:0,w:.24,d:.71,h:.78,rack:true}
const free=()=>true
assert(planVault(p,.14,0,[rack],free))
assert(!planVault(p,.14,0,[rack],x=>x<.8))
assert(!planVault(p,.14,0,[rack,{x:1.04,z:0,w:.4,d:.64,h:3}],free))
const vault=vaulting(p)
assert(vault.begin(.15,0,[rack],free))
for(let i=0;i<80&&vault.active;i++)vault.move(.02)
assert(p.x>.95&&!vault.active)
const block=new T.Group(),scene=new T.Scene()
scene.add(block)
function mesh(w,h,d,x,y,z){
 const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial())
 m.position.set(x,y,z);block.add(m)
 return m
}
const base=mesh(16,5,16,0,2.5,0)
const first=mesh(8,10,9,10,5,0)
const second=mesh(8,14,9,18,7,0)
mesh(.1,2.8,7,-2,6.4,0).rotation.y=.3
const lower={x:0,z:0,level:5.055,yaw:0,supports:(x,z)=>Math.abs(x)<8&&Math.abs(z)<8}
const walls=roofSpace(block,lower)
assert(walls.blocked(-2,0)&&walls.blocked(6,0)&&!walls.blocked(0,0))
assert(walls.blocked(-2+Math.tan(.3)*2,2))
assert(routes(block,lower,walls).length)
const hook=grapple({block,scene},p)
second.visible=false
hook.mount(lower)
function travel(){
 assert(hook.focus())
 assert(Number.isFinite(hook.launch()))
 let dest
 for(let i=0;i<100&&hook.moving;i++)dest=hook.update(.05)
 assert(dest?.supports(p.x,p.z)&&!hook.blocked(p.x,p.z))
 return dest
}
p.x=hook.origin.x;p.z=hook.origin.z
second.visible=true
const firstStop=travel()
assert(Math.abs(firstStop.level-10.055)<.01)
assert(hook.upper?.level>14)
p.x=hook.upper.base.x;p.z=hook.upper.base.z
assert(travel().level>14)
assert.equal(travel(),firstStop)
assert.equal(travel(),lower)
assert(!hook.top)
console.log('PASS solid roof walls, two consecutive climbs, returns and safe vault landings')
