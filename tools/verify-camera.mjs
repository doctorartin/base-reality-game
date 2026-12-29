// node --import ./tools/malmo/headless.mjs tools/verify-camera.mjs
import assert from 'node:assert/strict'
import * as T from 'three'
import {boomRange,chase,streetRig} from '../src/chase-camera.js'
import {navigation as malmo} from '../src/malmo/navigation.js'
import {navigation as stockholm} from '../src/stockholm/streets.js'
import {es} from '../src/malmo/places.js'
import {S} from '../src/stockholm/places.js'
import {orbit} from '../src/motion.js'
import {vehicleSizes} from '../src/play/catalog.js'
import {foliage,foliageView} from '../src/street.js'
import {foliage as districtLeaves} from '../src/malmo/lund.js'

const portrait=()=>new T.PerspectiveCamera(91,390/844,.078,2190)
const district=()=>malmo({houses:[],ground:{closed:[]}})
const wall=(nav,l,t,r,b)=>nav.insert([[[l,t],[l,b],[r,b],[r,t]].map(p=>es(...p))],0,18,'house',{})
const mesh={protect(){}}
const [length,width,height]=vehicleSizes.estate
const car={kind:'estate',length,width,height}
const ride={occupied:car,speed:0,blend:1,level:0,pitch:0,impact:0}

{
  const nav=district(),building=wall(nav,.37,1.72,10,5),rig=streetRig()
  const camera=portrait(),player={x:0,z:0,level:0,angle:Math.PI}
  function sweep(a,pos,margin=.48){
    const cam=orbit(player,a,.12,false,[],false,0,true)
    pos.copy(cam)
    nav.protect(0,1.41,0,pos,null,margin)
    return cam.pitch
  }
  function frame(manual){
    camera.rotation.set(sweep(0,camera.position),0,0,'YXZ')
    return rig.frame(camera,player,null,1/60,sweep,manual)
  }
  sweep(0,camera.position,.13)
  assert.equal(camera.position.z,3.26,'the centre line alone misses the projecting corner')
  const clipped=frame(true)
  assert(clipped>1&&clipped<1.72)
  assert.equal(camera.rotation.y,0,'held look remains authoritative')
  for(let i=0;i<60;i++){
    frame(false)
    const limit=new T.Vector3()
    sweep(camera.rotation.y,limit)
    assert(camera.position.lengthSq()<=limit.lengthSq()+1e-6,'never cut through the corner')
  }
  assert(frame(false)>3&&camera.rotation.y<0,'find the clear side during pursuit')
  building.house.covered=true
  for(let i=0;i<60;i++)frame(false)
  assert(Math.abs(camera.rotation.y)<.003&&frame(false)>3.25)
  assert.equal(player.angle,Math.PI)
  console.log('PASS on-foot corner clearance, manual look, clear-side recovery and heading')
}

{
  const nav=stockholm({buildings:[],water:[]}),rig=streetRig()
  const camera=portrait(),player={x:S+210,z:S+100,level:0,angle:Math.PI}
  nav.box(210,103.1,17,2,0,0,18)
  function frame(){
    const pos=camera.position
    pos.set(player.x,2,player.z+3.26)
    nav.protect(player.x,1.41,player.z,pos,.48)
    return rig.frame(camera,player,null,1/60,null,true)
  }
  const short=frame()
  assert(short>1&&short<2.1)
  player.x+=12
  const returning=frame()
  assert(returning>short&&returning<short+.4)
  for(let i=0;i<60;i++)frame()
  assert(frame()>3.25)
  console.log('PASS Stockholm on-foot retraction and gradual camera return after clearing the wall')
}

for(const stock of [false,true])for(const hz of [30,60,120]){
  const nav=district(),north=stockholm({buildings:[],water:[]})
  const p={x:stock?S+210:0,z:stock?S+100:0,level:0}
  const follow=chase(),cam={x:0,y:0,z:0,pitch:0},camera=portrait()
  const frame=()=>{
    follow(cam,p,0,{...ride,pitch:.34},0,[],stock?north:mesh,stock?null:nav,stock,1/hz)
    return cam.z-p.z
  }
  assert(Math.abs(frame()-6.34)<1e-6)
  if(stock)north.box(210,107.55,32,10,0,0,18)
  else wall(nav,-16,2.55,16,12.55)
  const clipped=frame()
  assert(clipped>1&&clipped<1.75,'clear the projected shopfront on the first frame')
  camera.position.copy(cam)
  camera.rotation.set(cam.pitch,cam.driveYaw,0,'YXZ')
  camera.updateMatrixWorld()
  for(const x of [-width/2,width/2])for(const z of [-length/2,length/2]){
    const point=new T.Vector3(p.x+x,height,p.z+z).project(camera)
    assert(Math.abs(point.x)<1&&Math.abs(point.y)<1&&Math.abs(point.z)<1,'keep the roof in frame')
  }
  p.z-=12
  let prior=clipped
  for(let i=0;i<hz/2;i++){
    const next=frame()
    assert(next>=prior&&next-prior<39/hz,'smooth, bounded return')
    prior=next
  }
  assert(prior>6.24&&prior<6.34,'recover within half a second')
}
console.log('PASS Malmö and Stockholm estate roof at full look, wall entry and recovery at 30/60/120 Hz')

{
  const roof={x:0,z:3,w:14,d:14,floor:2.85,h:.2}
  const range=(b,slope)=>boomRange(0,1.41,0,0,1,slope,6.34,[b],car)
  assert.equal(range(roof,0),6.34)
  assert(range(roof,.4)>3&&range(roof,.4)<3.3,'cross an overhead slab from beneath')
  assert(range({...roof,floor:0,h:.8},-.2)<2.5,'descending boom meets low barrier')
  assert.equal(range({...roof,broken:true},.4),6.34)
  assert.equal(range({...roof,vehicle:car},.4),6.34)
  const cam={x:0,y:0,z:0,pitch:0}
  chase()(cam,{x:0,z:0,level:0},0,ride,0,[roof],mesh,null,false,1/60)
  assert(cam.z>3.8&&cam.y<roof.floor-.13,'retain the clear view below an overhang')
  console.log('PASS vertical clearance, overhead lift rejection, own rig and broken obstacles')
}

{
  const player={x:3,z:-2,level:1.6},camera=portrait(),other=portrait()
  camera.position.set(3.55,4,1.3)
  camera.lookAt(3.6,2.9,-2)
  camera.updateMatrixWorld()
  for(const material of [foliage(),districtLeaves()]){
    const trees=new T.InstancedMesh(new T.PlaneGeometry(5,6),material,2)
    const shader={...T.ShaderLib.lambert,uniforms:{}}
    material.onBeforeCompile(shader)
    const focus=view=>{
      material.onBeforeRender(null,null,view,trees.geometry,trees)
      return shader.uniforms.leafFocus.value
    }
    assert(shader.fragmentShader.includes('vViewPosition.z < leafFocus.z'))
    assert(shader.fragmentShader.includes('#include <alphatest_fragment>'))
    foliageView(camera,player,{occupied:null,level:0},true)
    const walker=focus(camera).clone()
    const target=new T.Vector3(player.x,player.level+1.08,player.z)
      .applyMatrix4(camera.matrixWorldInverse).negate()
    assert(target.distanceTo(walker)<1e-6&&walker.z>3&&Math.abs(walker.x)>.35)
    assert.equal(focus(other).z,0,'unrelated camera keeps the original crowns')
    foliageView(camera,player,ride,true)
    assert(focus(camera).w<walker.w,'widen the clear area for the car')
    foliageView(camera,player,ride,false)
    assert.equal(focus(camera).z,0,'restore the cutouts in a different mode')
    assert(material.depthWrite&&!material.transparent&&material.opacity===1)
    trees.dispose();trees.geometry.dispose();material.map.dispose();material.dispose()
  }
  console.log('PASS tree material hooks, off-centre view, wider driving coverage and restoration')
}
