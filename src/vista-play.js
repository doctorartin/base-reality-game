import * as T from 'three'
import {vistaReach} from './motion.js'

// Pick the first rendered costume triangle beneath the centre of the arcade lens.
// Nothing in this layer selects a nearby actor or steers the camera.
export function vistaPlay(outside){
  const ray=new T.Raycaster(),centre=new T.Vector2(),events=[],hidden=new Set()
  const fleck=new T.IcosahedronGeometry(.034,0),red=new T.MeshBasicMaterial({color:0xc83648})
  function pick(camera,range=vistaReach,actorsOnly=false){
    ray.setFromCamera(centre,camera);ray.far=range
    let best=null
    for(const p of outside.people){
      if(!p.g.visible||p.action==='fall'||p.action==='down')continue
      const meshes=[]
      p.body.traverseVisible(o=>{if(o.isMesh&&o.name!=='Focus contour')meshes.push(o)})
      const hit=ray.intersectObjects(meshes,false)[0]
      if(hit&&(!best||hit.distance<best.distance))best={...hit,p}
    }
    if(!best)return null
    if(outside.malmo?.group.visible&&camera.position.y>3.5){
      const p=best.point
      if(!outside.malmo.nav.sight(camera.position,p,p.y))return null
    }
    if(!actorsOnly){
    ray.far=best.distance-.025
    const front=[]
    outside.block.traverseVisible(o=>{if(o.isMesh&&o.material.visible)front.push(o)})
    for(const vehicle of outside.fleet||[])if(vehicle.mesh.visible)vehicle.mesh.traverseVisible(o=>{if(o.isMesh)front.push(o)})
    if(ray.intersectObjects(front,false).length)return null
    }
    const p=best.p,parts=[p.head,...p.limbs.flatMap(l=>[l.hip,l.arm])].filter(Boolean)
    let piece=null
    for(let n=best.object;n&&n!==p.body;n=n.parent)if(parts.includes(n)){piece=n;break}
    return {p,piece,at:best.point}
  }
  function hit({p,piece,at},angle=.5,scatter=false){
    const group=new T.Group()
    let loose=null
    if(piece){
      loose=new T.Group()
      piece.traverseVisible(o=>{
        if(!o.isMesh)return
        const part=new T.Mesh(o.geometry,o.material)
        o.matrixWorld.decompose(part.position,part.quaternion,part.scale)
        part.position.sub(at)
        loose.add(part)
      })
      hidden.add(piece);piece.visible=false
      group.add(loose)
    }
    const burst=new T.InstancedMesh(fleck,red,16)
    burst.frustumCulled=false;group.add(burst)
    group.position.copy(at);outside.scene.add(group)
    Object.assign(p,{action:'fall',t:0,pace:0,angry:false,staysDown:true})
    events.push({p,piece,group,loose,burst,t:0,angle,scatter})
  }
  function clear(e){

    e.group.removeFromParent();e.burst.dispose()
  }
  const m=new T.Matrix4()
  function update(dt){
    for(let j=events.length-1;j>=0;j--){
      const e=events[j],t=e.t+=dt
      if(t>1.8||e.p.action!=='fall'){clear(e);events.splice(j,1);continue}
      const floor=.08+(e.p.level||0)-e.group.position.y
      if(e.loose){
        const r=Math.min(e.scatter?2.64:.78,t*(e.scatter?4.1:1.4))
        e.loose.position.set(Math.cos(e.angle)*r,Math.max(floor,t*((e.scatter?3.5:2.18)-5.8*t)),Math.sin(e.angle)*r)
        e.loose.rotation.z=Math.min(3.9,t*5.2)
        e.loose.scale.setScalar(Math.min(1,(1.8-t)*3))
      }
      e.burst.visible=t<.71
      for(let i=0;i<16&&e.burst.visible;i++){
        const s=(1-t/.71)*(1+i%3*.4)
        e.burst.setMatrixAt(i,m.makeScale(s,s,s).setPosition(Math.cos(i*2.4)*t,Math.max(floor,t*(1+i%5*.42-6*t)),Math.sin(i*2.4)*t))
      }
      e.burst.instanceMatrix.needsUpdate=true
    }
  }
  function scatter(p){
    p.g.updateWorldMatrix(true,true)
    const parts=[p.head,...p.limbs.flatMap(l=>[l.arm,l.hip])].filter(Boolean)
    for(const [i,piece] of parts.entries()){
      const at=piece.getWorldPosition(new T.Vector3())
      hit({p,piece,at},p.angle+i*Math.PI*2/parts.length,true)
    }
  }
  return {pick,hit,scatter,update,reset(){for(const piece of hidden)piece.visible=true;hidden.clear();for(const e of events)clear(e);events.length=0}}
}
