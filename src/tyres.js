import * as T from 'three'
const {abs,sign,hypot}=Math
const wheelX=[-1.39,1.412]
// The wheel wells have a 58 mm gap to the arch. On first motion take a
// private copy of the trim batch. No extra draw calls and no changes to
// shared parked cars. Tyre damage replaces only the index on a clone.
function rims(m){
 const parts=[]
 for(const node of m.mesh.children){
  if(!node.isMesh||node.isInstancedMesh||node.position.lengthSq()||node.scale.x!==1)continue
  const g=node.geometry,{position:p,normal:n}=g.attributes
  if(!n||p.count<100)continue
  const vertices=[]
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),center=wheelX[+(x>0)],u=x-center,v=p.getY(i)-.328
   if(abs(p.getZ(i))>.594&&u*u+v*v<.34**2)
     vertices.push(i,center,u,v,n.getX(i),n.getY(i))
  }
  if(!vertices.length)continue
  if(!m.shell)node.geometry=g.clone()
  parts.push({node,vertices})
 }
 return parts
}
export function rollWheels(m,dt=0){
 if(m.bike||m.bus||m.boat||m.forklift)return
 const dx=m.x-m.mesh.position.x,dz=m.z-m.mesh.position.z
 // Spinning tyres keep winding forward while the chassis sweeps sideways.
 const distance=m.spinout?hypot(dx,dz)*1.24:dx*Math.cos(m.angle)-dz*Math.sin(m.angle)
 const slip=(m.wheelSlip||0)*dt
 if(!distance&&!slip||abs(distance)>2||m.wrecked)return
 // Preserve the phase difference after grip returns. The front axle
 // follows road travel even while the rear tyres spin at a standstill.
 m.rearAngle=((m.rearAngle??m.wheelAngle??0)-(distance+slip)/.328)%(2*Math.PI)
 m.wheelAngle=((m.wheelAngle||0)-distance/.328)%(2*Math.PI)
 const fc=Math.cos(m.wheelAngle),fs=Math.sin(m.wheelAngle)
 const rc=Math.cos(m.rearAngle),rs=Math.sin(m.rearAngle)
 for(const {node,vertices:v} of m.rims??=rims(m)){
  const {position,normal}=node.geometry.attributes
  for(let j=0;j<v.length;j+=6){
   const slot=(v[j+1]>0?2:0)+(position.getZ(v[j])>0?1:0)
   const c=slot>=2?fc:rc,s=slot>=2?fs:rs
   const bent=m.wear?.axles&(1<<slot)
   const u=c*v[j+2]-s*v[j+3],w=s*v[j+2]+c*v[j+3]
   // A hit wheel sits skewed in its own arch. Opposite wheels stay true.
   position.setXY(v[j],v[j+1]+u+(bent?w*.24:0),.328+w*(bent?.83:1))
   normal.setXY(v[j],c*v[j+4]-s*v[j+5],s*v[j+4]+c*v[j+5])
  }
  position.needsUpdate=normal.needsUpdate=true
 }
}
export function damagedControl(v,turn,gas){
 if(!v.tyres)return [turn,gas]
 let front=0,rear=0,bias=0
 for(const i of v.tyres){
   if(i&2)front++
   else rear++
   bias+=(i&1?1:-1)*(i&2?.24:.12)
 }
 return [T.MathUtils.clamp(turn*(1-.22*front-.05*rear)+bias*Math.min(1,abs(v.speed)/3)+rear*.058*Math.sin(v.x+v.z),-1,1),
   gas*(1-.13*(front+rear))]
}
export function tyres(scene,prepareBody){
 const records=new Map(),loose=[]
 function strike(v,point){
  if(v.bike||v.bus||v.boat||v.forklift||v.wrecked)return false
  const p=v.mesh.worldToLocal(point.clone()),front=+(p.x>0),side=sign(p.z)
  const slot=front*2+(side>0?1:0),x=wheelX[front]
  if(v.tyres?.has(slot)||abs(p.z)<.62||hypot(p.x-x,p.y-.328)>.364)return false
  const shell=prepareBody?.(v)
  if(!records.has(v))records.set(v,[])
  const parts=[]
  // Cars may share material batches and geometry between blocks. Detach
  // only triangles in this wheel well from a private copy of the batch.
  v.mesh.traverse(o=>{
   if(!o.isMesh||o.isInstancedMesh||o.userData.distantBody)return
   const old=o.geometry,pos=old.attributes.position,idx=old.index
   const kept=[],removed=[],a=new T.Vector3(),mat=v.mesh.matrixWorld.clone().invert().multiply(o.matrixWorld)
   for(let j=0;j<(idx?.count||pos.count);j+=3){
    const tri=[j,j+1,j+2].map(n=>idx?idx.getX(n):n)
    const wheel=tri.every(i=>{
      a.fromBufferAttribute(pos,i).applyMatrix4(mat)
      return a.z*side>.594&&hypot(a.x-x,a.y-.328)<.369
    })
    ;(wheel?removed:kept).push(...tri)
   }
   if(!removed.length)return
   // Bodywork owns its clone until repair/reset. A second clone here
   // would undo later cuts or put a detached wheel back on the car.
   if(shell?.parts.some(part=>part.node===o&&part.g===old))old.setIndex(kept)
   else{
     const g=old.clone();g.setIndex(kept);o.geometry=g
     records.get(v).push({o,old,g})
   }
   const fragment=old.clone();fragment.setIndex(removed);fragment.applyMatrix4(mat);fragment.translate(-x,-.328,-side*.79)
   parts.push(new T.Mesh(fragment,o.material))
  })
  if(!parts.length)return false
  ;(v.tyres??=new Set()).add(slot)
  const group=new T.Group();group.name='Detached tyre';group.add(...parts);scene.add(group)
  group.position.copy(v.mesh.localToWorld(new T.Vector3(x,.33,side*.8)))
  group.rotation.y=v.angle
  loose.push({v,group,t:0,dx:Math.sin(v.angle)*side*2.7+v.vx*.46,dz:Math.cos(v.angle)*side*2.7+v.vz*.46})
  return true
 }
 function update(dt){
  for(const a of loose){
   if(a.t>=2.35)continue
   const t=a.t=Math.min(2.35,a.t+dt),g=a.group,k=1-t/2.35
   g.position.x+=a.dx*k*dt;g.position.z+=a.dz*k*dt
   g.rotation.z+=dt*k*12;g.rotation.x=1.57*T.MathUtils.smoothstep(t,1.36,2.35)
   g.position.y=.33-.19*Math.sin(g.rotation.x)+Math.abs(Math.sin(t*5.2))*k**4*1.35
  }
 }
 function restore(v){
  const changes=records.get(v)
  if(!changes)return
  for(const {o,g,old} of changes.reverse()){o.geometry=old;g.dispose()}
  v.tyres?.clear()
  for(let i=loose.length-1;i>=0;i--)if(loose[i].v===v){
    const {group}=loose.splice(i,1)[0]
    group.removeFromParent()
    for(const m of group.children)m.geometry.dispose()
  }
  records.delete(v)
 }
 function reset(){for(const v of records.keys())restore(v)}
 return {strike,update,restore,reset}
}
