// Display transforms only. No AI, input, physics, clocks or accumulation.
// Re-applying a checkpoint after a seek gives the same transforms as normal
// playback. Interpolate rotations across ±π by the shortest quaternion arc.
import {Euler,Quaternion} from 'three'
import {sceneView,person} from './scene-wire.js'

const {abs,PI}=Math
const lerp=(x,y,t)=>x+(y-x)*t
const distance=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2+(a.z-b.z)**2
const rotation=new Euler(),target=new Quaternion()
function mixRotation(node,x,y,z,u,v,w,t,order='XYZ'){
  node.rotation.set(x,y,z,order)
  if(t)node.quaternion.slerp(target.setFromEuler(rotation.set(u,v,w,order)),t)
}
function position(node,a,b,t){
  node.position.set(lerp(a.x,b.x,t),lerp(a.y,b.y,t),lerp(a.z,b.z,t))
}
export function scenePair(scene,nextScene,alpha=0){
  const a=sceneView(scene),b=alpha>0&&Number.isFinite(alpha)?sceneView(nextScene):null
  if(!a?.camera||!b?.camera)return {a,b:a,t:0}
  if(alpha>=1)return {a:b,b,t:0}
  // A jump to another spawn, change of camera mode or viewport rotation
  // is a cut. Never take a synthetic flight through the intervening city.
  if(a.city!==b.city||a.mode!==b.mode||abs(a.camera.aspect-b.camera.aspect)>.04||
    distance(a.player,b.player)>12**2||distance(a.camera,b.camera)>16**2)
    return {a,b:a,t:0}
  return {a,b,t:alpha}
}
export function poseCamera(camera,{a,b,t}){
  const p=a.camera,q=b.camera
  position(camera,p,q,t)
  mixRotation(camera,p.pitch,p.yaw,p.roll,q.pitch,q.yaw,q.roll,t,'YXZ')
  camera.aspect=p.aspect
  camera.fov=lerp(p.fov,q.fov,t)
  camera.zoom=lerp(p.zoom,q.zoom,t)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}
const signed=n=>(n<<24)>>24
const x=n=>signed(n)*PI/128
const y=n=>signed(n>>8)*PI/128
const z=n=>signed(n>>16)*PI/128
const offset=n=>abs(n)<=100?n/100:Math.sign(n)*2**((abs(n)-100)/7)
function localPosition(node,a,b,t){
  const f=k=>lerp(offset(signed(a>>k)),offset(signed(b>>k)),t)
  node.position.set(f(0),f(8),f(16))
}
function angles(node,a,b,t){
  mixRotation(node,x(a),y(a),z(a),x(b),y(b),z(b),t)
}
const neutral=new WeakMap()
function limbs(p){
  if(!neutral.has(p)){
    const bones=[]
    for(const l of p.limbs)bones.push(l.hip,l.knee,l.foot,l.arm,l.elbow)
    neutral.set(p,{bones,origin:p.trunk.position.clone(),rest:bones.map(o=>o.rotation.clone())})
  }
  return neutral.get(p)
}
export function poseActor(p,a,b,t,gaze=null){
  if(!b||b.id!==a.id||b.outfit!==a.outfit||b.variant!==a.variant||
    b.visible!==a.visible||distance(a,b)>7**2){b=a;t=0}
  const distant=!!(a.bits&person.distant)
  p.g.visible=a.visible!==false&&!distant
  if(p.distant)p.distant.visible=distant
  const root=distant?p.distant:p.g
  position(root,a,b,t)
  mixRotation(root,0,a.yaw,0,0,b.yaw,0,t)
  if(distant||a.visible===false)return
  const {bones,origin,rest}=limbs(p)
  const u=a.pose,v=b.pose.length===u.length&&!(b.bits&person.distant)?b.pose:u
  localPosition(p.body,u[0],v[0],t)
  if(u.length===15){
    angles(p.body,u[1],v[1],t)
    localPosition(p.trunk,u[2],v[2],t)
    angles(p.trunk,u[3],v[3],t)
    if(gaze){
      const e=gaze.rotation.set(x(u[4]),y(u[4]),z(u[4]),'YXZ')
      if(t){
        const q=new Quaternion().setFromEuler(e)
        q.slerp(target.setFromEuler(rotation.set(x(v[4]),y(v[4]),z(v[4]),'YXZ')),t)
        e.setFromQuaternion(q,'YXZ')
      }
      gaze.transform.makeRotationFromEuler(e)
    }else angles(p.head,u[4],v[4],t)
    for(let i=0;i<10;i++)angles(bones[i],u[5+i],v[5+i],t)
  }else{
    // Secondary actors use measured hip, knee and shoulder flexion. Reset
    // unsampled joints to the rig's rest transforms on every seek.
    p.body.rotation.set(0,0,0)
    p.trunk.position.copy(origin)
    angles(p.trunk,u[1],v[1],t)
    p.head.rotation.set(0,0,0)
    for(let i=0;i<10;i++)bones[i].rotation.copy(rest[i])
    for(let i=0;i<2;i++){
      const l=p.limbs[i],a=u[2+i],b=v[2+i]
      mixRotation(l.hip,x(a),0,0,x(b),0,0,t)
      mixRotation(l.knee,y(a),0,0,y(b),0,0,t)
      mixRotation(l.arm,z(a),0,0,z(b),0,0,t)
    }
  }
}
export function poseVehicle(m,a,b,t){
  if(!b||a.id!==b.id||a.model!==b.model||a.paint!==b.paint||distance(a,b)>15**2){b=a;t=0}
  position(m.mesh,a,b,t)
  mixRotation(m.mesh,a.pitch,a.yaw,a.roll,b.pitch,b.yaw,b.roll,t,'YXZ')
  if(m.bus){
    const bend=lerp(a.bend,b.bend,t)
    m.tail.rotation.y=bend
    m.joint.rotation.y=bend*.5
    m.joint.scale.z=1+2.22*abs(Math.sin(bend*.5))
  }
  m.mesh.visible=true
}
