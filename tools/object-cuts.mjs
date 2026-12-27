// Run with node tools/object-cuts.mjs. Real game geometry and raycasts
// on a small synthetic street. No renderer, network, or authored district.
import './malmo/headless.mjs'
import * as T from 'three'
import assert from 'node:assert/strict'
const {batchItems,fittings}=await import('../src/malmo/items.js')
const {Batch}=await import('../src/stockholm/geometry.js')
const {bearing,scale}=await import('../src/malmo/places.js')
const {arcade}=await import('../src/arcade.js')

const group=new T.Group(),scene=new T.Scene(),block=new T.Group()
group.position.set(-15,0,25)
group.rotation.y=bearing
group.scale.set(scale,1,scale)
scene.add(group,block)
const mats={ink:new T.MeshLambertMaterial({vertexColors:true}),city:'Probe'}
const props=[0,7].map((x,i)=>({kind:'lamp',i,x,z:0,a:0,h:5}))
const tile={props},stream={list:[tile],invalidate:unload}
const nav={fixtures:()=>props.map(prop=>({prop}))}
const items=fittings(group,mats,nav,props,[],stream)
let batch
function unload(){
  batch.userData.detach()
  batch.removeFromParent()
  for(const m of batch.children)m.geometry.dispose()
}
function draw(){
  batch=new T.Group()
  const b=new Batch(mats)
  b.box(3,0,0,1.3,1.5,1.3,0xff8844)
  const bind=batchItems(b,tile,true)
  b.finish(batch,'Probe')
  bind(batch)
  group.add(batch)
  group.updateMatrixWorld()
}
draw()
const origin=group.localToWorld(new T.Vector3(0,1.1,.65))
const dir=new T.Vector3(0,0,-1).applyQuaternion(group.quaternion)
const ray=new T.Raycaster(origin,dir,0,2)
const player={x:origin.x,z:origin.z,level:0,angle:0}
const game=arcade({scene,block,malmo:{items},boxes:[],people:[],fleet:[]},player,()=>true,{})
const h=items.trace(ray),drawMesh=h.object
assert.equal(h.fixture.p,props[0])
const saved=drawMesh.geometry.index.array.slice()
const {offset,end}=h.fixture
assert(offset>0&&end<saved.length)
assert(game.spark('pop',origin,dir,2))
assert.equal(game.result,'prop')
assert.equal(props[0].cuts.length,1)
assert(!props[0].broken&&!props[1].cuts)
assert.deepEqual(drawMesh.geometry.index.array.subarray(0,offset),saved.subarray(0,offset))
assert.deepEqual(drawMesh.geometry.index.array.subarray(end),saved.subarray(end))
group.updateMatrixWorld()
const depth=()=>items.trace(ray)?.distance??ray.far
const after=depth()
assert(after>h.distance+.014)
unload();draw()
assert(Math.abs(depth()-after)<.001)
assert(items.scatter(props[0],6,0))
assert(!items.trace(ray))
items.reset();draw()
assert(Math.abs(depth()-h.distance)<1e-5)
assert.equal(ray.far,2)
console.log('PASS streamed fixture recess, adjacent object and masonry, reload, scatter and reset')

game.reset()
assert(game.spark('puff',origin,dir,2))
assert(!props[0].broken)
game.reset();game.update(1,true)
assert(!props[0].broken,'cancelled projectile affected furniture')
assert(game.spark('puff',origin,dir,2))
for(let i=0;i<42;i++)game.update(1/60,true)
assert(props[0].broken&&!props[1].broken)
items.reset();draw()
assert(!props[0].broken&&Math.abs(depth()-h.distance)<1e-5)
console.log('PASS pulse arrival timing, cancellation, range and reset')

{
  const {componentHits}=await import('../src/component-hits.js')
  const components=componentHits(scene,{})
  const g=new T.PlaneGeometry(1,1)
  const pane=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}))
  pane.userData.windowPane=true
  pane.position.set(1,1,1)
  const other=pane.clone()
  scene.add(pane,other);scene.updateMatrixWorld()
  const cast=new T.Raycaster(new T.Vector3(1,1,2),new T.Vector3(0,0,-1))
  assert.equal(components.strike(cast.intersectObject(pane)[0],null,null,'pop'),'glass')
  assert(!cast.intersectObject(pane).length&&cast.intersectObject(other).length)
  components.reset()
  assert.equal(pane.geometry,g)
  assert(cast.intersectObject(pane).length)
  console.log('PASS standalone glass opening, shared copy preserved and reset')
}
{
  const {windowPlay}=await import('../src/window-play.js')
  const {detailUV}=await import('../src/exterior-finishes.js')
  const street=new T.Group(),geo=new T.BufferGeometry(),camera=new T.PerspectiveCamera(55,1,.05,30)
  street.userData.localFleet=true;block.add(street)
  geo.setAttribute('position',new T.Float32BufferAttribute([
    478.5,.4,-284,479.5,.4,-284,479.5,1.9,-284,478.5,1.9,-284
  ],3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(detailUV('amber').flat(),2))
  geo.setIndex([0,1,2,0,2,3]);geo.computeVertexNormals()
  const house=new T.Mesh(geo,new T.MeshBasicMaterial())
  house.name='joinery';street.add(house);block.updateMatrixWorld()
  camera.position.set(479,1.15,-282);camera.updateMatrixWorld()
  const glass=windowPlay({x:479,z:-283},{block,boxes:[]})
  const test=()=>new T.Raycaster(camera.position,new T.Vector3(0,0,-1)).intersectObject(house).length
  assert(test());assert(glass.focus(camera,'bat'))
  glass.act(true,'bat');assert(!test())
  assert.equal(glass.act(false,'bat'),'Window repaired');assert(test())
  glass.act(true,'bat');glass.reset();assert(test())
  console.log('PASS sash opening, repair and reset')
}
{
  const {ride}=await import('../src/ride.js')
  const outside={fleet:[],boxes:[],people:[],scene:new T.Scene(),block:new T.Group()}
  const player={g:new T.Group(),body:new T.Group(),trunk:new T.Group(),limbs:[],
    x:140,z:2.41,level:0,angle:0,stride:0,pace:0,swimming:false}
  const driver=ride(outside,player,()=>{})
  const toys=arcade(outside,player,()=>true,driver)
  const m=driver.install('petrol',{x:140,z:1,id:'demo',angle:0})
  m.mesh.updateWorldMatrix(true,true)
  const shoot=(v,d,expect)=>{
    const origin=m.mesh.localToWorld(new T.Vector3(...v))
    const dir=new T.Vector3(...d).applyQuaternion(m.mesh.quaternion)
    const probe=()=>new T.Raycaster(origin,dir,0,3).intersectObject(m.mesh)
      .find(h=>h.object.visible)?.distance??3
    const before=probe()
    assert(toys.spark('pop',origin,dir,3))
    assert.equal(toys.result,expect)
    toys.update(.6,true)
    assert(probe()>before+.015,'surface did not recede')
    return ()=>assert(Math.abs(probe()-before)<1e-5)
  }
  const lamp=m.lights.instanceMatrix.array.slice()
  const restored=[
    shoot([1.412,.328,3],[0,0,-1],'tyre'),
    shoot([-3,.727,.54],[1,0,0],'glass'),
    shoot([.05,.59,2],[0,0,-1],'vehicle'),
    shoot([0,1.12,2],[0,0,-1],'glass')
  ]
  assert.equal(m.shell.lamps.size,1)
  assert(!m.mesh.getObjectByName('Broken reflector'))
  assert.notDeepEqual(m.lights.instanceMatrix.array,lamp)
  for(let i=0;i<80&&driver.condition(m)<1;i++)assert(driver.repair(m,.1))
  assert(!m.shell&&!m.tyres?.size)
  assert.deepEqual(m.lights.instanceMatrix.array,lamp)
  m.mesh.updateWorldMatrix(true,true)
  for(const check of restored)check()
  console.log('PASS tyre first, lens, opaque body, pane and toolkit restoration')
}
