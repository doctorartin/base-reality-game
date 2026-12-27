import * as T from 'three'
import {vistaReach} from './motion.js'

// Pick the first rendered costume triangle beneath the centre of the arcade lens.
// Nothing in this layer selects a nearby actor or steers the camera.
export function vistaPlay(outside){
  const ray=new T.Raycaster(),centre=new T.Vector2(),torso=new T.Vector3(),events=[],hidden=new Set()
  const fleck=new T.IcosahedronGeometry(.034,0),red=new T.MeshBasicMaterial({color:0xc83648})
  function surface(p){
    p.g.updateWorldMatrix(true,true)
    const meshes=[]
    p.body.traverseVisible(o=>{if(o.isMesh&&o.name!=='Focus contour')meshes.push(o)})
    const hit=ray.intersectObjects(meshes,false)[0]
    return hit&&{...hit,p}
  }
  // Focus has already passed normal reach and obstruction checks. Use the
  // actual tapped triangle when possible, otherwise the ordinary centre hit.
  function focused(p,origin,target,camera,screen){
    ray.far=Infinity
    if(screen){
      ray.setFromCamera(screen,camera)
      const tapped=surface(p)
      if(tapped)return describe(tapped)
    }
    ray.set(origin,torso.subVectors(target,origin).normalize())
    const hit=surface(p)
    return hit?describe(hit):{p,at:target.clone(),direction:ray.ray.direction.clone()}
  }
  function pick(camera,range=vistaReach,actorsOnly=false,direction=null){
    if(direction)ray.set(camera.position,direction)
    else ray.setFromCamera(centre,camera)
    ray.far=range
    let best=null
    for(const p of outside.people){
      if(!p.g.visible||p.action==='fall'||p.action==='down')continue
      // Automatic fire can revisit this ray several times a second. Only
      // update and intersect the rigs close enough to touch its centre.
      torso.copy(p.g.position);torso.y+=.92
      if(ray.ray.distanceSqToPoint(torso)>1.55**2)continue
      const hit=surface(p)
      if(hit&&(!best||hit.distance<best.distance))best=hit
    }
    if(!best)return null
    // Actor-only picks feed arcade.spark, which tests the actual rendered
    // walls, slabs, props and vehicles up to the nearest costume triangle.
    // A broad navigation footprint can mask a clear ray past a roof edge.
    if(!actorsOnly){
      if(outside.malmo?.group.visible&&camera.position.y>3.5&&
        !outside.malmo.nav.sight(camera.position,best.point,best.point.y))return null
      ray.far=best.distance-.025
      const front=[]
      outside.block.traverseVisible(o=>{if(o.isMesh&&o.material.visible)front.push(o)})
      for(const vehicle of outside.fleet||[])if(vehicle.mesh.visible)vehicle.mesh.traverseVisible(o=>{if(o.isMesh)front.push(o)})
      if(ray.intersectObjects(front,false).length)return null
    }
    return describe(best)
  }
  function describe(best){
    const p=best.p,parts=[p.head,...p.limbs.flatMap(l=>[l.hip,l.arm])].filter(Boolean)
    let piece=null
    for(let n=best.object;n&&n!==p.body;n=n.parent)if(parts.includes(n)){piece=n;break}
    const normal=best.face.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(best.object.matrixWorld))
    if(normal.dot(ray.ray.direction)>0)normal.negate()
    return {p,piece,at:best.point,host:best.object,normal,direction:ray.ray.direction.clone()}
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
  return {pick,focused,hit,scatter,update,reset(){for(const piece of hidden)piece.visible=true;hidden.clear();for(const e of events)clear(e);events.length=0}}
}
