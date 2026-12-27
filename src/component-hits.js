import * as T from 'three'
import {hitJoineryPane} from './window-play.js'
import {carveGeometry} from './rooms/solid-cut.js'
import {spanGeometry,propRadius} from './prop-cuts.js'
import {sound} from './soundscape.js'

// All changes are local to this run. Keep the pier, mounting pole, wall or
// chassis intact. The original batched ranges also drive reset and collisions.
export function componentHits(scene,driver){
 const changes=[],pools=[],cuts=new Map(),panes=new Map()
 const shadow=()=>{for(const light of scene.children)if(light.isDirectionalLight&&light.shadow)light.shadow.needsUpdate=true}
 const tri=new T.OctahedronGeometry(.044)
 const shards=new T.InstancedMesh(tri,new T.MeshBasicMaterial({color:0xb8e6eb,transparent:true,opacity:.83}),48)
 shards.name='Glass splinters';shards.frustumCulled=shards.visible=false
 scene.add(shards)
 const scratch=new T.Object3D()
 // The parked street shares large material draws. Copy just the struck
 // component, collapse its old span, and let the existing owner, tilt,
 // collapse and bench split paths operate on the replacement vertices.
 function trim(b,part,o,point,radius){
   const rec=cuts.get(part)
   if(part.disabled||!part.indices||part.src.length>3*8192||rec?.count>=6||(!rec&&cuts.size>=32))return false
   const {attr,offset,src,indices}=part
   const g=o.geometry
   const input=rec?g:spanGeometry(g,offset,src.length/3,indices)
   if(!input)return false
   const next=carveGeometry(input,o.matrixWorld,[{center:point,radius}])
   if(!next)return false
   if(rec){
     rec.count++
     rec.mesh.geometry.dispose()
     rec.mesh.geometry=next
   }else{
     const mesh=new T.Mesh(next,o.material)
     mesh.name='Cut '+(b.kind||'fixture')
     mesh.castShadow=o.castShadow;mesh.receiveShadow=o.receiveShadow
     mesh.layers.mask=o.layers.mask;mesh.renderOrder=o.renderOrder
     o.add(mesh);mesh.updateWorldMatrix(true,false)
     cuts.set(part,{b,mesh,original:{attr,offset,src,indices},count:1})
     attr.array.fill(0,offset*3,offset*3+src.length)
     attr.addUpdateRange(offset*3,src.length);attr.needsUpdate=true
     if(b.creatorId)b.releaseCuts=()=>{for(const p of b.parts)restore(p)}
   }
   const position=next.attributes.position
   Object.assign(part,{attr:position,offset:0,src:position.array.slice(),indices:next.index.array,cut:next})
   shadow()
   return true
 }
 function restore(part){
   const rec=cuts.get(part)
   if(!rec)return
   const {b,mesh,original}=rec
   mesh.removeFromParent();mesh.geometry.dispose()
   delete part.cut
   Object.assign(part,original)
   const {attr,offset,src}=part
   attr.array.set(src,offset*3);attr.addUpdateRange(offset*3,src.length)
   attr.needsUpdate=true
   cuts.delete(part)
   if(b.creatorId)delete b.releaseCuts
 }
 function remove(part){
   if(part.disabled)return
   const {attr,offset,src}=part
   part.disabled=true;changes.push(part)
   attr.array.fill(0,offset*3,offset*3+src.length)
   attr.addUpdateRange(offset*3,src.length);attr.needsUpdate=true
 }
 function strike(hit,b,car,id){
   if(!hit)return false
   const {point:p,object:o}=hit
   const attr=o.geometry.attributes.position
   const part=b?.parts?.find(q=>q.attr===attr&&hit.face.a>=q.offset&&hit.face.a<q.offset+q.src.length/3)
   if(car){
     const result=driver.cutVehicle?.(car,hit,id)
     if(result!=='glass')return result
   }else if(b?.pane&&!b.broken){
     if(!driver.punchPane(b))return false
   }else if(part&&!b.broken&&b.kind==='lamp'&&b.stockProp&&p.y>b.h-.89){
     if(part!==b.parts[0]&&!part.fixture)remove(part)
     else for(const q of b.parts.slice(1))if(!q.fixture)remove(q)
   }else if(part&&!b.broken&&b.kind==='lamp'&&p.y>=3.79&&b.parts.some(q=>q.head)){
     for(const q of b.parts)if(q.head)remove(q)
   }else if(part&&!b.broken&&!b.taken){
     return trim(b,part,o,p,propRadius(id))?'prop':false
   }else if(hitJoineryPane(hit)){
     const offset=4*Math.floor(hit.face.a/4)
     remove({attr,offset,src:attr.array.slice(offset*3,offset*3+12)})
   }else if(o.material?.userData?.windowPane||o.material?.map?.userData?.windowPane||o.userData.windowPane){
     // A small freestanding sheet outside the wall system can share its
     // original geometry with another copy. Never edit a district shell.
     const rec=panes.get(o)
     if(o.userData.shellSpan||o.userData.roomProps||o.isInstancedMesh||attr.count>4096||
       rec?.count>=4||!rec&&panes.size>=16)return false
     const next=carveGeometry(o.geometry,o.matrixWorld,[{center:p,radius:.163,through:true}])
     if(!next)return false
     if(rec){rec.count++;rec.cut.dispose();rec.cut=next}
     else panes.set(o,{source:o.geometry,cut:next,count:1})
     o.geometry=next
   }else if(o.userData.signal&&!o.geometry.index){
     // Uploaded lamp colours may share one unindexed draw across a junction.
     for(let i=0;i<attr.count;i+=3){
       const q=scratch.position.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld)
       if(q.distanceToSquared(p)<.036)remove({attr,offset:i,src:attr.array.slice(3*i,3*i+9)})
     }
   }else return false
   shadow()
   sound.play('glass',p)
   if(pools.length>=3)pools.shift()
   pools.push({p:p.clone(),age:0})
   return 'glass'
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
 }
 function reset(){
   for(const part of changes){
     const {attr,offset,src}=part
     attr.array.set(src,offset*3);attr.addUpdateRange(offset*3,src.length)
     attr.needsUpdate=true;part.disabled=false
   }
   if(changes.length||cuts.size||panes.size)shadow()
   for(const [o,{source,cut}] of panes){
     if(o.geometry===cut)o.geometry=source
     cut.dispose()
   }
   panes.clear()
   for(const part of cuts.keys())restore(part)
   pools.length=changes.length=0;shards.visible=false
 }
 return {strike,update,reset}
}
