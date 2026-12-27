// Deterministic game-geometry tests. No renderer substitution, timers,
// network, DOM or simulated inputs. Use the actual game for visual checks.
import assert from 'node:assert/strict'
import * as T from 'three'
import {Batch} from '../src/stockholm/geometry.js'
import {surfaces} from '../src/rooms/surfaces.js'

const scene=new T.Scene(),city=new T.Group(),rooms=new T.Group()
const a=.684,nx=Math.sin(a),nz=Math.cos(a),scale=1.07
city.name='Malmö · sammanhängande stad'
city.position.set(831,0,-905)
city.rotation.y=a;city.scale.set(scale,1,scale)
scene.add(city,rooms)
const ink=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
ink.onBeforeCompile=()=>{} // store the city's signed atlas cell attribute
function tile(){
  const tile=new T.Group(),batch=new Batch({ink,city:'Malmö'})
  batch.panel(0,0,0,14,7,0,0x765633,8,[0,0,7,5],.65)
  batch.box(0,1.14,.42,1.01,2.28,.08,0x364b59,0,5)
  batch.flat(0,.1,0,15,12,0,0x908679)
  batch.flat(0,7,0,15,12,0,0xa18a75)
  batch.finish(tile,'Street detail')
  city.add(tile)
  return tile
}
const point=(u,y,v=0)=>new T.Vector3(831+nz*u+nx*v,y,-905-nx*u+nz*v)
const dir=new T.Vector3(-nx,0,-nz)
function ray(root,u,y,side=1){
  scene.updateMatrixWorld()
  return new T.Raycaster(point(u,y,2*side),dir.clone().multiplyScalar(side),0,4).intersectObject(root)
}
function downward(root,u,from){
  scene.updateMatrixWorld()
  return new T.Raycaster(point(u,from),new T.Vector3(0,-1,0),0,1.4).intersectObject(root)
}
let street=tile()
const original=street.children[0].geometry.index.array,saved=original.slice()
const system=surfaces(scene),house={id:'house',base:.063,top:7,floors:2,shell:city,damage:true}
let panels=system.mount(house,rooms)
const spec=(id,kind,u,width=2.3)=>({id,kind,...point(u,0),nx,nz,width,height:kind==='door'?2.3:3.3,bottom:.063,exterior:true})
const left=spec('left','door',0,1.13),right=spec('right','door',5,1.9)
const bay={...spec('bay','window',-2),material:'office'},section=spec('section','wall',2)
const door=panels.add(left),pair=panels.add(right),pane=panels.add(bay),wall=panels.add(section)
const high=panels.add({...bay,id:'upper',bottom:3.5315})
const actor={...point(0,0,1.4),level:.063}
const solid=(u,v)=>{const {x,z}=point(u,0,v);return panels.blocked(x,z,.063)}
const tick=(time=.4)=>panels.update(time,actor)
const vehicle=new T.Group()
vehicle.userData.vehicle={}
const prop=new T.Mesh(new T.BoxGeometry(.2,.6,.2),ink)
vehicle.add(prop);vehicle.position.y=1.26;city.add(vehicle)
tick()
assert.ok(ray(city,0,1.2).length&&solid(0,0)&&downward(street,0,8).length)
assert.ok(!ray(rooms,2,1.2).length&&ray(rooms,2,1.2,-1).length,'liner faces the room only')
panels.roofCuts([{...point(0,7),w:2,d:2,h:1.2,angle:a}])
assert.ok(panels.toggle(door,actor));tick(.16)
assert.equal(door.open,false)
assert.ok(ray(rooms,0,1.22).some(h=>h.object.name.endsWith('Hinged leaf')))
tick()
assert.ok(door.open&&!solid(0,0)&&solid(-.53,-.52))
assert.equal(ray(street,0,1.22).length+ray(rooms,0,1.22,-1).length,0)
assert.ok(ray(vehicle,0,1.26).length,'vehicles remain intact')
assert.ok(ray(street,.69,1.22,-1).length&&downward(street,0,.7).length,'wall and paving remain')
assert.ok(!downward(street,0,8).length&&downward(street,1.22,8).length,'roof hatch')
const trim=street.getObjectByName('Shell · trimmed edges').geometry.attributes
assert.ok(trim.color.normalized&&trim.normal.normalized&&trim.tileId.array.includes(8))
assert.ok(trim.uv.array.every(Number.isFinite))
assert.ok(!ray(street,-2,1.42).length&&ray(rooms,-2,1.42).some(h=>h.object.material.transparent))
for(const side of [-1,1])for(const x of [-.98,-.84,-.83,-.4,0,.4,.83,.84,.98])
  for(const y of [.29,.39,.43,1.42,2.875,2.92,3.01])
    assert.ok(ray(rooms,-2+x,y,side).length||ray(street,-2+x,y,side).length,'no gaps around glazing or sill')
assert.ok(!high.glazed&&ray(street,-2,4.76).length)
panels.update(0,{...actor,level:3.5315},true)
assert.ok(high.glazed&&pane.glazed&&!ray(street,-2,4.76).length)
panels.update(0,{...actor,level:1.86},true)
assert.ok(high.glazed,'no flicker at the stair midpoint')
tick()
assert.ok(!high.glazed&&pane.glazed,'no ground-floor pop on exit')
assert.ok(!panels.toggle(door,{...point(0,0),level:.063}),'do not shut on an occupant')
assert.ok(panels.toggle(door,actor));tick()
assert.ok(!door.open&&solid(0,0)&&ray(street,0,1.22).length)
assert.ok(ray(rooms,0,1.22,-1).length,'room side of reclosed door')
assert.ok(panels.toggle(pair,actor));tick()
assert.ok(pair.open&&pair.leaves.length===2&&!solid(5,0)&&!ray(street,5,1.17).length)
assert.ok(panels.hit(wall,.45,point(2,1.16)));tick(.02)
assert.ok(!wall.open&&wall.damage===.45&&ray(street,2,1.16).length)
// A chipped door must clear the original façade too. The chase camera
// crosses the opening just behind an actor walking through the threshold.
assert.ok(panels.hit(door,.5));tick(.04)
assert.ok(!door.broken&&solid(0,0))
assert.ok(panels.hit(wall,.55)&&!panels.hit(wall,1)&&panels.hit(pane,1)&&panels.hit(door,.5))
assert.ok(pane.broken&&!pane.open&&door.open&&wall.open)
tick(.04)
const debris=scene.getObjectByName('Rooms · fragments')
assert.equal(debris.count,24)
assert.ok(!ray(rooms,-2,1.42).length&&ray(rooms,-2,pane.bottom+pane.pane.sill).length,'pane gone, sill solid')
assert.ok(!ray(street,2,1.33).length&&!ray(rooms,2,1.33).length&&!solid(2,0))
assert.ok(!ray(street,0,1.22).length&&!ray(rooms,0,1.22).length&&!solid(0,0))
assert.ok(!ray(street,.29,1.48).length,'full doorway visible after the second strike')
const pile=wall.rubble
assert.ok(panels.blocked(pile.x,pile.z,pile.y,.12)&&!panels.blocked(pile.x,pile.z,pile.y+.4,.12))
const partition=panels.add({...section,id:'wall',exterior:false,...point(2,0,-3)})
assert.ok(solid(2,-3));assert.ok(panels.hit(partition,1));assert.ok(!solid(2,-3))
assert.ok(!panels.hit(panels.add({...section,locked:true,id:'locked'}),1))
for(let i=0;i<100;i++)tick(1/60)
assert.equal(debris.count,0)
assert.deepEqual(system.damage(house.id),{total:4,broken:4})
// Simulate the native batch collecting something while a cut is active.
// Undoing our mask must not resurrect the removed span.
const span=original.findIndex((v,i)=>v!==saved[i])-1
assert.ok(span>=0)
for(const arr of [original,saved])arr.fill(arr[span],span,span+3)
city.remove(street)
assert.deepEqual(original,saved,'restore source on tile eviction')
street=tile()
assert.equal(ray(street,2,1.13).length,0,'clip streamed replacement before its first draw')
tick()
panels.remove(wall)
assert.deepEqual(panels.add(section).rubble,pile)
panels.dispose()
panels=system.mount(house,rooms)
const restored=panels.add(section)
assert.deepEqual(restored.rubble,pile)
assert.ok(restored.open&&panels.add(right).open&&panels.blocked(pile.x,pile.z,pile.y))
tick()
assert.equal(ray(street,2,1.13).length,0)
const neighbour=system.mount({...house,id:'neighbour'},rooms)
const other=neighbour.add({...spec('other','wall',-4.9),width:1.7})
assert.ok(neighbour.hit(other,1));neighbour.flush()
assert.ok(!ray(street,-4.9,1).length&&!ray(street,2,1.13).length)
neighbour.dispose()
assert.ok(ray(street,-4.9,1).length&&!ray(street,2,1.13).length,'independent adjacent edits')
system.reset()
assert.ok(!restored.open&&!restored.damage&&!restored.rubble&&ray(street,2,1.13).length)
assert.deepEqual(system.damage(house.id),{total:0,broken:0})
panels.dispose()

// A transformed uploaded slab may share geometry with another instance.
const slab=new T.BoxGeometry(7,3,.32).toNonIndexed(),shared=new T.Mesh(slab,ink)
shared.position.copy(point(0,1.5));shared.rotation.y=a
scene.add(shared)
const copy=system.mount({id:'upload',base:0,shell:shared},rooms)
const fresh=copy.add({...left,synthetic:true})
assert.ok(copy.toggle(fresh));copy.update(.5,actor)
assert.ok(!ray(shared,0,1.4).length&&ray(shared,1,1.4).length)
assert.equal(slab.index,null)
system.dispose()
assert.equal(shared.geometry,slab)
assert.equal(rooms.children.length,0)
assert.ok(ray(shared,0,1.4).length)
console.log('PASS · rotating leaves, exact two-sided shell cuts, roof, pavement, glazing, partitions, rubble, streaming, reset')
