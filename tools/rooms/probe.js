// in scene
G.homes=homes
G.info=()=>({me:G.me.map(x=>+x.toFixed(3)),action:interaction?.primary?.label,alt:interaction?.alternate?.label,
 pause:paused(),known:[...homes.active.keys()],building:homes.status(),door:doorway?.slot,vis:player.g.visible,loading:document.body.dataset.creatorPreview!==undefined})
G.view=()=>{
  camera.updateMatrixWorld()
  const at=new T.Vector3(player.x,player.level+1.35,player.z)
  const projected=[.94,1.15,1.32,1.48,1.65].map(y=>new T.Vector3(player.x,player.level+y,player.z).project(camera))
  return {visible:player.g.visible,centre:projected.some(v=>Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))<1),
    camera:camera.position.toArray().map(x=>+x.toFixed(2)),distance:+at.distanceTo(camera.position).toFixed(2),
    chest:projected[2].toArray().map(x=>+x.toFixed(2))}
}
G.wallPoint=wall=>{
  camera.updateMatrixWorld()
  const p=new T.Vector3(wall.x,wall.bottom+1.23,wall.z).project(camera)
  if([p.x,p.y,p.z].some(v=>!Number.isFinite(v)||Math.abs(v)>=1))throw Error('Wall outside viewport '+wall.id)
  return [Math.round((p.x+1)*innerWidth/2),Math.round((1-p.y)*innerHeight/2)]
}
G.rifle=()=>{
  const item=hatchGear.item
  const screen=item?.mesh.position.clone().project(camera)
  return {weapon:balance.equipped,canFire:toys.canPlay('vista'),claim:item?.mesh.visible,point:screen&&[Math.round((screen.x+1)*innerWidth/2),Math.round((1-screen.y)*innerHeight/2)]}
}
G.obstruction=()=>{
  camera.updateMatrixWorld()
  const direction=new T.Vector3(player.x,player.level+1.35,player.z).sub(camera.position)
  const ray=new T.Raycaster(camera.position,direction.clone().normalize(),.04,Math.max(.05,direction.length()-.25))
  const hits=ray.intersectObjects([outside.block,homes.inside?.group].filter(Boolean),true)
  return hits.flatMap(({object,face,point,distance})=>{
    const names=[]
    for(let o=object;o;o=o.parent){if(!o.visible||o===player.g)return [];if(o.name)names.push(o.name)}
    const vertex=i=>new T.Vector3().fromBufferAttribute(object.geometry.attributes.position,i).applyMatrix4(object.matrixWorld).toArray().map(x=>+x.toFixed(2))
    return [{names,distance,point:point.toArray(),face:[face.a,face.b,face.c].map(vertex)}]
  }).slice(0,2)
}
G.stop=()=>{G.keys.clear();G.dt(20,1)}
G.block=()=>homes.inside||[...homes.active.values()][0]
G.toDoor=(i=0)=>{
  camera.updateMatrixWorld()
  const a=G.block(),p=a.index.get(a.b.doors[i].slot)
  const v=new T.Vector3(p.x,p.bottom+1.32,p.z).project(camera)
  return [Math.round((v.x+1)*innerWidth/2),Math.round((1-v.y)*innerHeight/2)]
}
G.faceWalk=a=>{yaw=displayYaw=a;aim=null;pitch=.1}
// Repeat a controlled input trace, using normal speed, collision and level
// updates. Only aim and the clock are deterministic during a walking leg.
;(()=>{
 window.info=()=>G.info()
 window.home=()=>G.block()
 window.walkTo=(to,extra=0)=>{
   const p=G.player
   G.keys.add('KeyW')
   let i=0,stuck=0
   for(;i<900;i++){
     const x=p.x,z=p.z,dx=x-to.x,dz=z-to.z,d=Math.hypot(dx,dz)
     if(d<(G.homes.inside?.041:.079))break
     G.faceWalk(Math.atan2(dx,dz))
     G.dt(Math.min(41,Math.max(14,d*1000/2.6)))
     if(Math.hypot(x-p.x,z-p.z)<.001){
       if(++stuck>4)break
     }else stuck=0
   }
   if(extra)G.dt(34,extra)
   G.stop()
   return {distance:Math.hypot(to.x-p.x,to.z-p.z),x:p.x,z:p.z,y:p.level,i,stuck,zone:info().building?.zone,action:info().action}
 }
 window.go=(points)=>{
   const report=[]
   for(const to of points){
     const result=walkTo(to)
     report.push(result)
     if(result.distance>.13)break
   }
   return report
 }
 window.at=(i=0,n=1.5,u=0)=>{
   const d=home().b.doors[i]
   return {x:d.x+n*d.nx+u*d.nz,z:d.z+n*d.nz-u*d.nx}
 }
 window.face=p=>{G.look(Math.atan2(G.player.x-p.x,G.player.z-p.z),.105);G.dt(30,3);return info()}
 window.seq=(door=0)=>home().plan.approach(home().b.doors[door])
 window.u=(x,z)=>home().plan.world(x,z)
 window.trail=k=>home().plan.route(k)
 window.pad=(p,d=-1.24,u=0)=>({x:p.x+d*p.nx+u*p.nz,z:p.z+d*p.nz-u*p.nx})
 window.pickBay=(k,filter)=>home().faces.get(k).parts.find(filter)
 window.target=()=>G.play.interaction?.target?.id||G.play.interaction?.target?.slot
 window.atLocal=(x,z)=>{let pt=G.created.current.world(x,z);return Array.isArray(pt)?{x:pt[0],z:pt[1]}:pt}
 window.drawStats=()=>{
   const r=G.renderer.info
   return {triangles:r.render.triangles,calls:r.render.calls,geometries:r.memory.geometries,
     textures:r.memory.textures,floors:[...G.homes.active.values()].map(a=>a.live.floors.size)}
 }
 window.steer=(destinations)=>{
   const points=go(destinations),end=points.at(-1)
   if(points.length!==destinations.length||points.some(t=>t.distance>.13))
     throw Error('Stopped before waypoint '+points.length+' of '+destinations.length+' '+JSON.stringify(end))
   return end
 }
 window.inLift=()=>{const a=home(),car=a.live.car;return [car.at,car.phase,car.riding,a.live.floors.size,G.me[2]]}
 window.sail=(at)=>{
   const log=[],a=home()
   for(let i=0;i<700;i++){
     if(a.live.car.phase==='idle')break
     G.dt(43);log.push(inLift())
   }
   if(!log.length||a.live.car.at!==at||a.live.car.phase!=='idle'||log.some(r=>r[3]>3))
     throw Error('Lift failed '+JSON.stringify([at,inLift(),info()]))
   return [log.length,Math.max(...log.map(t=>t[3])),G.me[2]]
 }
})()
G.edge=()=>({me:G.me,perch:!!high?.perch,high:!!high,mount:vault.active,lens,action:interaction?.primary?.label})
// Position only the camera. All actors are part of the ordinary streamed street.
G.frameStreet=()=>{
  const candidates=outside.people.filter(p=>p.x<player.x-10&&p.z<player.z-8&&p.g.visible&&p.action!=='fall'&&Math.hypot(p.x-player.x,p.z-player.z)<125)
    .sort((a,b)=>a.x-b.x)
  for(const p of candidates){
    const yaw=Math.atan2(player.x-p.x,player.z-p.z)
    for(const y of [1.12,1.3,1]){
      const aim=()=>G.look(yaw,Math.atan2(camera.position.y-(p.level||0)-y,Math.hypot(camera.position.x-p.x,camera.position.z-p.z)))
      aim();aim()
      const hit=vistaFX.pick(camera,actionRange(),true)
      if(hit?.p===p){
        G.report=()=>({result:toys.result,action:p.action})
        return {distance:camera.position.distanceTo(hit.at),actor:[p.x,p.z],index:outside.people.indexOf(p)}
      }
    }
  }
  return {candidates:candidates.length}
}
