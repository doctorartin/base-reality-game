import * as T from 'three'
import {hitJoineryPane} from './window-play.js'
import {sound} from './soundscape.js'

// All changes are local to this run. Keep the pier, mounting pole, wall or
// chassis intact. The original batched ranges also drive reset and collisions.
export function componentHits(scene,driver){
 const changes=[],marks=[],pools=[]
 const trim=new T.BoxGeometry(1,1,1),deadLens=new T.MeshLambertMaterial({color:0x1e2529})
 const lenses=new Map()
 const wagonGlass=new T.Color(0x334955)
 function brokenLight(car,local){
   const front=local.x>0,side=Math.sign(local.z)
   const id=car.mesh.uuid+'-'+front+'-'+side
   if(lenses.has(id))return false
   const rear=car.lights
   const cap=new T.Mesh(trim,deadLens)
   cap.name='Broken reflector'
   cap.scale.set(.026,front?.12:.144,.397)
   cap.position.set(local.x+(front?.006:-.006),local.y,side*.54)
   cap.raycast=()=>{}
   car.mesh.add(cap)
   const index=side>0?1:0,saved=new T.Matrix4()
   if(!front&&rear){
     rear.getMatrixAt(index,saved)
     rear.setMatrixAt(index,new T.Matrix4().makeScale(0,0,0))
     rear.instanceMatrix.needsUpdate=true
   }
   lenses.set(id,()=>{
     cap.removeFromParent()
     if(!front&&rear){rear.setMatrixAt(index,saved);rear.instanceMatrix.needsUpdate=true}
   })
   return true
 }
 const tri=new T.OctahedronGeometry(.044)
 const shards=new T.InstancedMesh(tri,new T.MeshBasicMaterial({color:0xb8e6eb,transparent:true,opacity:.83}),48)
 shards.name='Glass splinters';shards.frustumCulled=shards.visible=false
 scene.add(shards)
 const scratch=new T.Object3D()
 const plate=new T.PlaneGeometry(1,1)
 const fracture=new T.ShaderMaterial({
   transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
   vertexShader:`varying vec2 v;
     void main(){v=2.*uv-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 v;
     void main(){
       float a=atan(v.y,v.x),r=length(v);
       float dist=r+.034*sin(17.*a)+.022*cos(29.*a);
       float ray=abs(sin(a*6.+.15*sin(24.*r)+.52*cos(5.*a)));
       float crack=1.-smoothstep(.007,.032,ray*r);
       float ring=1.-smoothstep(.004,.012,abs(dist-.41-.08*sin(4.*a)));
       float edge=1.-smoothstep(.205,.246,dist);
       float alpha=max(edge,max(.72*ring,crack)*(1.-smoothstep(.4,.99,r)));
       if(alpha<.02)discard;
       gl_FragColor=vec4(mix(vec3(.86,.95,1.),vec3(.035,.076,.092),1.-smoothstep(.14,.20,dist)),alpha);
     }`
 })
 function shatter(hit,size,parent){
   const normal=hit.face.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(hit.object.matrixWorld))
   if(hit.rayDirection&&normal.dot(hit.rayDirection)>0)normal.negate()
   const mark=new T.Mesh(plate,fracture)
   mark.name='Fractured pane';mark.position.copy(hit.point).addScaledVector(normal,.009)
   mark.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),normal)
   mark.scale.setScalar(size);mark.raycast=()=>{}
   scene.add(mark)
   if(parent)parent.attach(mark)
   marks.push(mark)
   if(marks.length>24)marks.shift().removeFromParent()
 }
 function remove(part){
   if(part.disabled)return
   const {attr,offset,src}=part
   part.disabled=true;changes.push(part)
   attr.array.fill(0,offset*3,offset*3+src.length)
   attr.addUpdateRange(offset*3,src.length);attr.needsUpdate=true
 }
 function strike(hit,b,car){
   const {point:p,object:o}=hit
   const m=o.material||{}
   if(car){
     if(car.bike||car.bus)return false
     const tint=o.geometry.attributes.color
     if(m.userData?.vehicleGlass||tint&&new T.Color().fromBufferAttribute(tint,hit.face.a).getHex()===wagonGlass.getHex())
       shatter(hit,.38,car.mesh)
     else{
       const local=car.mesh.worldToLocal(p.clone())
       if(Math.abs(local.x)<2.06||Math.abs(local.z)<.29||Math.abs(local.z)>.81||
         Math.abs(local.y-(local.x>0?.59:.70))>.14||!brokenLight(car,local))return false
       const surface=hit.point.clone().addScaledVector(hit.rayDirection,-.026)
       shatter({...hit,point:surface},.16,car.mesh)
     }
   }else if(b?.pane&&!b.broken)driver.punchPane(b)
   else if(!b?.broken&&b?.kind==='lamp'&&b.parts){
     if(b.stockProp){
       const lens=b.parts.find(q=>q.attr===o.geometry.attributes.position&&q!==b.parts[0])
       if(lens&&!lens.fixture)remove(lens)
       else if(p.y>b.h-.89)for(const part of b.parts.slice(1)){if(!part.fixture)remove(part)}
       else return false
     }else{
       if(p.y<3.79)return false
       for(const part of b.parts)if(part.head)remove(part)
     }
   }else if(hitJoineryPane(hit))shatter(hit,.38)
   else if(m.userData?.windowPane||m.map?.userData?.windowPane||o.userData.windowPane)shatter(hit,.8)
   else if(o.userData.signal){
     // Uploaded lamp colours may share one unindexed draw across a junction.
     const attr=o.geometry.attributes.position
     for(let i=0;i<attr.count;i+=3){
       const q=scratch.position.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld)
       if(q.distanceToSquared(p)<.036)remove({attr,offset:i,src:attr.array.slice(3*i,3*i+9)})
     }
   }else return false
   sound.play('glass',p)
   if(pools.length>=3)pools.shift()
   pools.push({p:p.clone(),age:0})
   return true
 }
 function update(dt,visible){
   let count=0
   for(const e of pools){
     const t=e.age+=dt
     if(t>=1.15)continue
     for(let i=0;i<16;i++){
       const a=i*2.39,k=(1-t/1.15)*(.5+i%4*.4)
       scratch.position.copy(e.p).add(new T.Vector3(Math.cos(a)*t,.3*t*(i%7)-5*t*t,Math.sin(a)*t))
       if(scratch.position.y<.03)continue
       scratch.rotation.set(a+t*7,i-t*4,t*9)
       scratch.scale.set(k*.37,k,k*.1)
       scratch.updateMatrix()
       shards.setMatrixAt(count++,scratch.matrix)
     }
   }
   while(pools.length&&pools[0].age>=1.15)pools.shift()
   shards.visible=visible&&count>0;shards.count=count
   if(count)shards.instanceMatrix.needsUpdate=true
   for(const m of marks)m.visible=visible
 }
 function reset(){
   for(const part of changes){
     const {attr,offset,src}=part
     attr.array.set(src,offset*3);attr.addUpdateRange(offset*3,src.length)
     attr.needsUpdate=true;part.disabled=false
   }
   for(const restore of lenses.values())restore()
   lenses.clear()
   for(const m of marks)m.removeFromParent()
   marks.length=pools.length=changes.length=0;shards.visible=false
 }
 return {strike,update,reset}
}
