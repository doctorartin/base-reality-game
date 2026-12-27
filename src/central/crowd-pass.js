// Rigid-palette drawing of the original C meshes. No vertex simplification,
// new textures, changed rig ranges, shadow or resolution changes.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {followSurface} from '../human/surface.js'
import {pose} from '../people.js'

// The character is already made of rigid joint meshes. Group the torso and
// 10 limbs into one indexed draw. Keep the blinking face, accessories,
// equipment, projected contact shadow and stencil/selection path independent.
function pack(nodes,scene){
  const count=11
  if(nodes.length!==count||nodes.some(n=>!n))return null
  const base=nodes[0].material
  if(!base.isMeshLambertMaterial||base.stencilWrite||base.transparent||
      nodes.some(o=>(o.material!==base&&o.material!==base.undercoat)||!o.receiveShadow||o.castShadow||!o.geometry.index||
        o.renderOrder!==0||o.geometry.groups.length||o.geometry.drawRange.count!==Infinity))return null
  const input=nodes.map(m=>m.geometry)
  // Use C's indices, UVs, colors and normals literally. The new scalar
  // attribute is a rigid joint ID, with no interpolation or skin blending.
  const geometry=mergeGeometries(input)
  if(!geometry)return null
  const index=new Uint8Array(geometry.getAttribute('position').count)
  let a=0
  for(let i=0;i<count;i++){
    const n=input[i].getAttribute('position').count
    index.fill(i,a,a+n); a+=n
  }
  geometry.setAttribute('crowdJoint',new T.BufferAttribute(index,1))
  const material=base.clone(), mv=new Float32Array(16*count)
  const normal=new Float32Array(9*count), world=new Float32Array(16*count)
  material.customProgramCacheKey=()=> 'malmo-nw-rigid11-v1'
  material.onBeforeCompile=shader=>{
    shader.uniforms.crowdMV={value:mv}
    shader.uniforms.crowdN={value:normal}
    shader.uniforms.crowdW={value:world}
    shader.vertexShader=('attribute float crowdJoint;\nuniform mat4 crowdMV[11],crowdW[11];\nuniform mat3 crowdN[11];\n'+shader.vertexShader)
      .replace('#include <defaultnormal_vertex>', 'int cj = int(crowdJoint); vec3 transformedNormal = crowdN[cj] * objectNormal;')
      .replace('#include <project_vertex>', 'vec4 mvPosition = crowdMV[cj]*vec4(transformed,1.0); gl_Position=projectionMatrix*mvPosition;')
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition = crowdW[cj]*vec4(transformed,1.0);')
  }
  followSurface(material,base,true)
  const proxy=new T.Mesh(geometry,material)
  proxy.name='NPC rigid palette'
  proxy.frustumCulled=false
  proxy.receiveShadow=true
  proxy.matrixAutoUpdate=false
  proxy.visible=false
  proxy.onBeforeRender=(renderer,scene,camera)=>{
    // Match Three's CPU matrix multiplies exactly, including normals on
    // non-uniform body scales. Three has already propagated the joint graph.
    for(let i=0;i<count;i++){
      const m=nodes[i]
      m.matrixWorld.toArray(world,16*i)
      m.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse,m.matrixWorld).toArray(mv,16*i)
      m.normalMatrix.getNormalMatrix(m.modelViewMatrix).toArray(normal,9*i)
    }
  }
  scene.add(proxy)
  return {nodes,base,input,proxy}
}
function compile(p,scene){
  if(!p.head||!p.limbs||p.limbs.length!==2||!p.detail||p.g.parent!==scene)return null
  const joints=[p.trunk]
  for(const l of p.limbs)joints.push(l.hip,l.knee,l.foot,l.arm,l.elbow)
  const nodes=joints.map(j=>j?.children.find(m=>m.isMesh))
  if(nodes.some(m=>!m||m.material.stencilWrite))return null
  const far=!!p.far,faceNear=p.faceNear
  let hi,lo
  try{
    p.detail(false);hi=pack(nodes,scene)
    p.detail(true);lo=pack(nodes,scene)
  }finally{p.detail(far,faceNear)}
  return {hi,lo}
}
function matching(batch){
  if(!batch)return false
  for(let i=0;i<batch.nodes.length;i++){
    const m=batch.nodes[i]
    if(!m.visible||!m.parent.visible||m.material!==batch.base||m.renderOrder||
       m.geometry!==batch.input[i]||m.children.length||m.material.stencilWrite)return false
  }
  return true
}
function noWorldUpdate(){}
export function crowdPass(outside,camera,player,renderer){
  const {scene,people}=outside
  const f=new T.Frustum(), vp=new T.Matrix4(), sphere=new T.Sphere(new T.Vector3(),2.65)
  const packs=new WeakMap(),restore=[],hidden=[],active=[],updates=[]
  const gpu=renderer.capabilities?.isWebGL2&&renderer.capabilities.maxVertexUniforms>=256
  let n=0
  function register(){
    if(!gpu||n===people.length)return
    // Build at population time, never when the player turns toward a rig.
    for(;n<people.length;n++){
      const p=people[n]
      if(!packs.has(p))packs.set(p,compile(p,scene))
    }
  }
  register()
  function park(root){
    if(!root)return
    updates.push(root.updateMatrixWorld)
    restore.push(root)
    root.updateMatrixWorld=noWorldUpdate
    if(root.visible){hidden.push(root);root.visible=false}
  }
  function rootInside(p,centre){
    if(!p.g.visible||p.nwCold)return false
    for(const plane of f.planes)if(plane.distanceToPoint(centre)<1.32)return false
    return true
  }
  function prepare(){
    register()
    f.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for(const p of people){
      const dx=player.x-p.x,dz=player.z-p.z
      const ordinary=p.head&&!p.ragdoll&&!p.action&&!p.angry&&!p.bump&&!p.guided&&!p.dog&&!p.flee&&
        !p.resting&&!p.outing&&!p.cycle&&!p.chat&&!p.armed?.gun.visible
      const eligible=p.g.visible&&p.far&&ordinary&&dx*dx+dz*dz>100
      sphere.center.set(p.x,(p.level||0)+.94,p.z)
      p.nwCold=!!(eligible&&!f.intersectsSphere(sphere))
      // At a viewport edge retain C's original per-part frustum test.
      // An entire combined rig must fit before replacing individual draws.
      p.nwInside=rootInside(p,sphere.center)
      // Position and all behaviour clocks already advanced. A whip pan,
      // zoom, reset or new interaction gets its current pose before drawing.
      if(p.nwDeferred){
        if(!p.nwCold)pose(p)
        p.nwDeferred=false
      }
    }
  }
  function paint(r,world,c){
    if(world!==scene||c!==camera)return r.render(world,c)
    const core=outside.block?.visible&&outside.malmo?.group.visible?outside.malmo.core:null
    try{
      core?.filter(c)
      for(const p of people){
        const root=p.g
        if(!p.distant?.visible)park(p.distant)
        if(!root.visible||p.nwCold){park(root);continue}
        const b=packs.get(p)
        if(!b||!p.nwInside||p.action||p.guided||p.angry||p.bump||p.phone?.visible||p.resting||p.armed?.gun.visible||!p.body.visible||!p.trunk.visible)continue
        const part=p.far?b.lo:b.hi
        // Selected outlines, costume or mesh swaps automatically fall back.
        if(!matching(part))continue
        for(const m of part.nodes){m.visible=false;hidden.push(m)}
        part.proxy.visible=true;active.push(part.proxy)
      }
      r.render(world,c)
    }finally{
      core?.restore()
      for(let j=0;j<restore.length;j++)restore[j].updateMatrixWorld=updates[j]
      for(const o of hidden)o.visible=true
      for(const o of active)o.visible=false
      restore.length=updates.length=hidden.length=active.length=0
    }
  }
  paint.prepare=prepare
  // Dynamic street residents leave with their block. Re-scan the weak
  // cache next frame even if a replacement has the same population.
  paint.release=p=>{
    const pair=packs.get(p)
    for(const b of [pair?.hi,pair?.lo])if(b){
      b.proxy.removeFromParent()
      b.proxy.geometry.dispose()
      b.proxy.material.dispose()
    }
    packs.delete(p)
    n=0
  }
  return paint
}
