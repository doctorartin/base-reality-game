import {quayWinterGardens} from './exchange-quay.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { BufferGeometry, BufferAttribute, LoadingManager } from 'three'
import { sha, studioProfile } from './static-profile.js'

// The reviewed Quay A package dresses an earlier flat west wall. The exchange
// now owns that face. Strip only that run of trim indices on this exact GLB,
// leaving the annex, bank and movable prop vertex ranges in their original slots.
export function reconcileExchange(hash,trim,barriers) {
  if(hash!=='c7ce8236570fe4ff567c7e5aeea8d1030b2f89eb705a3143282defb4caba0294')return
  const indices=trim.index.array
  const start=7992,end=start+153*36
  const kept=new Uint16Array(indices.length-(end-start))
  kept.set(indices.subarray(0,start))
  kept.set(indices.subarray(end),start)
  trim.setIndex(new BufferAttribute(kept,1))
  // studioProfile appends west wall, west doorway, then annex after the props.
  barriers.splice(barriers.length-3,2)
  return true
}

// Only the model bytes vetted by the local Worker are decoded. PNGs are
// embedded buffer views. No file path, external resource or codec loader.
export async function loadStudio(artifact) {
  const result=studioProfile(artifact.design)
  artifact.design.fixtures.forEach(([kind,,,angle],index)=>{
    if(kind==='bench')result.barriers[index].seat=angle*Math.PI/180
  })
  if(typeof artifact.model!=='string'||artifact.model.length>1866668)throw Error('size')
  const bytes=Uint8Array.from(atob(artifact.model),c=>c.charCodeAt(0))
  if(await sha(bytes)!==artifact.hash)throw Error('digest')
  const manager=new LoadingManager()
  manager.setURLModifier(url=>{
    if(!url.startsWith('blob:'+location.origin+'/'))throw Error('external')
    return url
  })
  const {scene:model}=await new GLTFLoader(manager).parseAsync(bytes.buffer,'')
  const meshes=[]
  model.traverse(o=>{
    if(!o.isMesh)return
    o.castShadow=o.receiveShadow=true
    if(o.material.map)o.material.map.anisotropy=4
    meshes.push(o)
  })
  const dispose=()=>{
    for(const o of meshes){
      o.geometry.dispose()
      o.material.map?.image?.close?.()
      o.material.map?.dispose()
      o.material.dispose()
    }
  }
  if(meshes.length!==(artifact.design.plaque?4:3)||
    meshes.some(o=>o.material.name!=='trim'&&!o.material.map?.image?.width)){
    dispose()
    throw Error('texture')
  }
  // The validated exporter writes each prop as contiguous trim quads last.
  // Verify every range in its own slot before allowing any vertex movement.
  const trim=meshes.find(m=>m.material.name==='trim').geometry
  if(reconcileExchange(artifact.hash,trim,result.barriers)){
    // The pinned annex trim starts after 30 bank faces and five seat
    // boxes, and ends where the removed west-wall trim started. Leave
    // the actual vertex buffers and prop offsets untouched.
    const indices=trim.index.array
    const cap=30*6+5*36
    const rest=indices.slice(7992)
    const retained=new Uint16Array(cap+rest.length)
    retained.set(indices.subarray(0,cap));retained.set(rest,cap)
    trim.setIndex(new BufferAttribute(retained,1))
    const old=meshes.find(m=>m.material.name==='wall')
    old.visible=false
    const gardens=quayWinterGardens()
    model.add(gardens)
    meshes.push(gardens)
  }
  const attr=trim.attributes.position
  const counts={lamp:10*24,bench:14*24,bin:3*24,rack:12*24,planter:11*24+9*7*8}
  let end=attr?.count||0
  for(let i=artifact.design.fixtures.length-1;i>=0;i--){
    const kind=artifact.design.fixtures[i][0],b=result.barriers[i]
    const offset=end-counts[kind]
    if(offset<0)break
    let fits=true
    for(let j=offset;j<end;j++){
      if(Math.abs(attr.getX(j)-b.x)>b.w/2+.06||Math.abs(attr.getZ(j)-b.z)>b.d/2+.06||
        attr.getY(j)>b.h+.06){fits=false;break}
    }
    if(fits){
      b.kind=kind
      if(kind==='planter'){
        // Draw only the certified trim triangles of this plant, never
        // the adjacent GLB furniture that shares the material batch.
        const index=trim.index.array.filter(n=>n>=offset&&n<end)
        if(index.length&&index.length%3===0){
          const geometry=new BufferGeometry()
          geometry.setAttribute('position',attr)
          geometry.setIndex(new BufferAttribute(index,1))
          b.searchMask={geometry}
          trim.addEventListener('dispose',()=>geometry.dispose())
        }
      }
      b.parts=[{offset,attr,src:attr.array.slice(offset*3,end*3),indices:trim.index.array.filter(n=>n>=offset&&n<end).map(n=>n-offset)}]
    }
    end=offset
  }
  return {...result,dispose,attach(block){
    const aprons=block.children.filter(o=>o.userData.swapApron)
    for(const o of aprons)o.userData.swapApron(true)
    block.add(model)
    return ()=>{
      block.remove(model)
      for(const o of aprons)o.userData.swapApron(false)
      dispose()
    }
  }}
}
