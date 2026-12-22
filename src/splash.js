import * as T from 'three'
// A single reusable burst. Arm on leaving dry ground, fire at the water plane.
export function splash(scene){
  const group=new T.Group()
  const foam=new T.MeshBasicMaterial({color:0xe4faff,transparent:true,depthWrite:false})
  const drops=new T.InstancedMesh(new T.OctahedronGeometry(1),foam,16)
  const ring=new T.Mesh(new T.RingGeometry(.91,1,36),foam)
  group.name='Entry spray'
  ring.rotation.x=-Math.PI/2
  drops.frustumCulled=false
  group.add(drops,ring);scene.add(group)
  const dot=new T.Object3D()
  let age,wet,size
  function reset(){group.visible=wet=false;age=2}
  reset()
  return {reset,group,update(dt,x,z,level,surface,entering,car,speed){
    if(!entering){if(wet)reset();return}
    if(!wet&&level<=surface){
      wet=group.visible=true;age=0
      size=car?1.35+Math.min(18,speed)*.046:.62+Math.min(5,speed)*.06
      group.position.set(x,surface+.075,z)
    }
    if(!group.visible)return
    const t=Math.min(1,age/.82)
    age+=dt
    foam.opacity=.89*(1-t*t)
    ring.scale.setScalar(size*(.35+1.32*t))
    for(let i=0;i<16;i++){
      const a=i*2.39996,v=Math.min(1,t*(1.2+.17*(i%4)))
      const r=size*(.32+v*(.58+.21*(i%3)))
      dot.position.set(Math.sin(a)*r,4*v*(1-v)*size*(.35+.15*(i%5)),Math.cos(a)*r)
      dot.scale.setScalar(.076*size*(1-v));dot.scale.y*=2.3
      dot.updateMatrix();drops.setMatrixAt(i,dot.matrix)
    }
    drops.instanceMatrix.needsUpdate=true
    group.visible=t<1
  }}
}
