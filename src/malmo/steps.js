// Read the actual commuter gait at heel strike, mid-stance, the opposite
// strike and the other mid-stance. Cache signed local offsets at 4 mm per
// unit. A distant pedestrian still costs one draw and no evaluated bones.
// When they come near the original gait controller resumes at this stride.
import {Int8BufferAttribute,Matrix4,Vector3,Vector4} from 'three'
import {pose,resetActor} from '../people.js'
import {strideMeters} from '../pedestrian-study.js'

const cycle=strideMeters*3.25
function bake(p){
  const origin=p.distant.geometry.getAttribute('position')
  const poses=[],point=new Vector3(),local=new Matrix4()
  p.detail(true)
  try {
    for(let i=0;i<4;i++){
      p.pace=.35
      p.stride=i*.25*cycle
      p.studyBlend=1
      pose(p)
      p.g.updateMatrixWorld(true)
      const inverse=p.g.matrixWorld.clone().invert()
      const deltas=new Int8Array(origin.count*3)
      let n=0
      // Match the exact traversal and local frame used by assemble().
      p.body.traverse(o=>{
        if(!o.isMesh)return
        const src=o.geometry.getAttribute('position')
        local.multiplyMatrices(inverse,o.matrixWorld)
        for(let j=0;j<src.count;j++,n++){
          point.fromBufferAttribute(src,j).applyMatrix4(local)
          const r=n*3
          deltas[r]=pack(point.x-origin.array[r])
          deltas[r+1]=pack(point.y-origin.array[r+1])
          deltas[r+2]=pack(point.z-origin.array[r+2])
        }
      })
      // A replacement rig with different topology retains its original
      // silhouette. No offsets from a different body may leak into it.
      if(n!==origin.count)return null
      poses.push(new Int8BufferAttribute(deltas,3))
    }
    return poses
  }finally{
    p.detail(false)
    resetActor(p)
  }
}
function pack(x){return Math.max(-127,Math.min(127,Math.round(x*250)))}
export function strideCache(){
  const cache=new Map()
  return (p,index)=>{
    const g=p.distant.geometry
    if(!cache.has(index))cache.set(index,bake(p))
    const offsets=cache.get(index)
    if(!offsets||offsets[0].count!==g.attributes.position.count)return
    for(let j=0;j<4;j++)g.setAttribute('phase'+j,offsets[j])
    const material=p.distant.material.clone()
    const phase={value:new Vector4(0,0,0,0)}
    material.onBeforeCompile=shader=>{
      shader.uniforms.contactPhase=phase
      shader.vertexShader=
        'attribute vec3 phase0,phase1,phase2,phase3; uniform vec4 contactPhase;\n'+
        shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n transformed+=phase0*contactPhase.x+phase1*contactPhase.y+phase2*contactPhase.z+phase3*contactPhase.w;')
    }
    p.distant.material=material
    p.distantFeet=phase.value
    // Include a half step outside the bind-pose AABB at a screen edge.
    g.computeBoundingSphere()
    g.boundingSphere.radius+=.35
  }
}
export function stepDistant(p,distance,dt){
  p.stride+=distance*3.25
  const speed=dt>0?distance/dt:0
  p.pace+=(Math.min(.5,speed/3.5)-p.pace)*Math.min(1,dt*14)
  p.studyBlend+=((speed>.05?1:0)-p.studyBlend)*Math.min(1,dt*11)
  const f=p.stride*4/cycle,j=Math.floor(f),t=f-j
  const k=.004*p.studyBlend
  p.distantFeet?.set(0,0,0,0).setComponent(j%4,k*(1-t)).setComponent((j+1)%4,k*t)
}
