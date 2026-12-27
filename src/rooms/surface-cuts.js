// Subtract local volumes from the actual near shell, including its shadow
// and raycast geometry. Never clip a whole camera pass. Keep the existing
// mesh's materials, transforms and editable furniture index spans intact.
import * as T from 'three'
import {excise,carved,sections,aggregate} from './cut-volume.js'
import {architecture,canCut,skinRay,shape} from './strike-ray.js'

const {min,max,sin,cos}=Math
const box=new T.Box3(),probe=new T.Sphere()
function cutter(c,world,geometryBox){
  // Transform each tool into draw-local coordinates. This works
  // for both cities and uploaded districts with a scaled/rotated game frame.
  const a=cos(c.angle||0),b=sin(c.angle||0)
  const horizontal=c.volume?.deck
  const m=new T.Matrix4()
  if(horizontal)m.set(1,0,0,-c.x,0,0,1,-c.z,0,1,0,-c.y,0,0,0,1)
  else m.set(a,0,-b,-a*c.x+b*c.z, 0,1,0,-c.y, b,0,a,-b*c.x-a*c.z, 0,0,0,1)
  m.multiply(world)
  const extent=horizontal?new T.Vector3(c.w,c.d,c.h):new T.Vector3(c.w,c.h,c.d)
  const bounds=box.setFromCenterAndSize(new T.Vector3(),extent).clone().applyMatrix4(m.clone().invert())
  if(c.volume)return {...carved(c,m,geometryBox),foot:c.foot,bounds}
  const e=m.elements,planes=[]
  for(const [j,size] of [[1,c.h],[0,c.w],[2,c.d]])for(const sign of [-1,1])
    planes.push([e[j]*sign,e[j+4]*sign,e[j+8]*sign,e[j+12]*sign-size*.5])
  if(c.rim){
    // Outward half-planes of the same convex loop used to draw the cavity.
    for(const [i,[x,y]] of c.rim.entries()){
      const [u,v]=c.rim[(i+1)%c.rim.length],dx=v-y,dy=x-u
      planes.push([e[0]*dx+e[1]*dy,e[4]*dx+e[5]*dy,e[8]*dx+e[9]*dy,(e[12]-x)*dx+(e[13]-y)*dy])
    }
  }
  return {bounds,planes,foot:c.foot}
}

function changedIndex(attr,masked){
  if(!masked.length)return
  let start=masked[0],end=start+3
  for(let i=4;i<masked.length;i+=4){
    if(masked[i]>end+9){
      attr.addUpdateRange(start,end-start)
      start=masked[i]
    }
    end=masked[i]+3
  }
  attr.addUpdateRange(start,end-start)
  // Invisible LOD batches may be edited several times before being drawn.
  if(attr.updateRanges.length>256){
    attr.clearUpdateRanges()
    attr.addUpdateRange(0,attr.count)
  }
  attr.needsUpdate=true
}

function patchBuilder(source){
  const out=new T.BufferGeometry()
  const attributes=Object.entries(source.attributes).map(([name,a])=>({
    name,a,n:a.itemSize,bytes:a.array,integer:!(a.array instanceof Float32Array||a.array instanceof Float64Array),data:[]
  }))
  let count=0,last
  function append(offset,i,j,k,faces){
    if(source.groups.length){
      const id=source.groups.find(g=>g.start<=offset&&offset<g.start+g.count)?.materialIndex||0
      if(!last||last.materialIndex!==id){
        out.addGroup(count,0,id)
        last=out.groups.at(-1)
      }
    }
    function vertex({s,t}){
      for(const {bytes,n,data,integer} of attributes){
        for(let q=0;q<n;q++){
          const a=bytes[i*n+q],value=a+s*(bytes[j*n+q]-a)+t*(bytes[k*n+q]-a)
          data.push(integer?Math.round(value):value)
        }
      }
      count++
    }
    for(const face of faces)for(let f=2;f<face.length;f++){
      vertex(face[0]);vertex(face[f-1]);vertex(face[f])
      if(last)last.count+=3
    }
  }
  function finish(){
    if(!count)return null
    for(const {name,a,bytes,n,data} of attributes){
      const attr=new T.BufferAttribute(new bytes.constructor(data),n,a.normalized)
      attr.gpuType=a.gpuType
      out.setAttribute(name,attr)
    }
    return out
  }
  return {append,finish}
}

// Spatially contiguous chunks of the existing draw keep a local change
// from retesting every triangle in a dense district on every interaction.
const span=96*3
function chunks(g){
  const p=g.attributes.position,idx=g.index?.array,limit=idx?.length||p.count
  const list=[],v=new T.Vector3(),end=min(limit,g.drawRange.start+g.drawRange.count)
  for(let start=g.drawRange.start;start<end;start+=span){
    const stop=min(end,start+span),bounds=new T.Box3()
    for(let i=start;i<stop;i++)bounds.expandByPoint(v.fromBufferAttribute(p,idx?idx[i]:i))
    list.push({start,stop,bounds})
  }
  return list
}
function restore(row){
  const {mesh,source,masked,extra}=row
  if(row.core){
    row.core.removeFromParent()
    row.core.geometry.dispose()
    row.core=null
  }
  if(extra){
    extra.removeFromParent()
    extra.geometry.dispose()
    row.extra=null
  }
  if(mesh.geometry!==source){
    // Non-indexed or shared source. Its private copy is ours to release.
    if(mesh.geometry===row.copy){
      mesh.geometry.dispose()
      mesh.geometry=source
    }
    row.copy=null
  }else if(masked.length&&row.index===source.index){
    const attr=row.index,a=attr.array
    for(let i=0;i<masked.length;i+=4){
      const n=masked[i]
      // Malmö furniture may have been collected in this same batch since
      // the cut. Only undo our own degenerate triangles.
      if(a[n]===masked[i+1]&&a[n+1]===a[n]&&a[n+2]===masked[i+3])a[n+1]=masked[i+2]
    }
    changedIndex(attr,masked)
  }
  masked.length=0
}
function apply(row,cuts){
  restore(row)
  row.cuts=cuts
  if(!cuts.length){row.chunks=null;row.tools=null;return}
  const {mesh,source:g,masked}=row
  const p=g.attributes.position.array,idx=g.index?.array,patch=patchBuilder(g),m=mesh.matrixWorld.elements
  const height=a=>p[a]*m[1]+p[a+1]*m[5]+p[a+2]*m[9]+m[13]
  // A new hit can affect an existing hollow only if their volumes meet.
  // Cache transformed tools per resident draw, never across streamed tiles.
  const tools=new Map(),boxes=[]
  for(const c of cuts){
    const tool=row.tools?.get(c)??cutter(c,mesh.matrixWorld,g.boundingBox)
    tools.set(c,tool);boxes.push(tool)
  }
  row.tools=tools
  const core=sections(boxes)
  const vertex=(i,s,t)=>({x:p[3*i],y:p[3*i+1],z:p[3*i+2],s,t})
  for(const {start,stop,bounds} of row.chunks??=chunks(g)){
    const nearby=boxes.filter(c=>c.bounds.intersectsBox(bounds))
    if(!nearby.length)continue
    for(let n=start;n+2<stop;n+=3){
      const i=idx?idx[n]:n,j=idx?idx[n+1]:n+1,k=idx?idx[n+2]:n+2
      if(i===j||i===k||j===k||!canCut(mesh,n,i))continue
      const a=i*3,b=j*3,c=k*3
      const l=min(p[a],p[b],p[c]),r=max(p[a],p[b],p[c])
      const lo=min(p[a+1],p[b+1],p[c+1]),hi=max(p[a+1],p[b+1],p[c+1])
      const t=min(p[a+2],p[b+2],p[c+2]),u=max(p[a+2],p[b+2],p[c+2])
      let parts,original,changed=false
      for(const tool of nearby){
        const {bounds:{min:A,max:B},foot}=tool
        if(l>B.x||r<A.x||lo>B.y||hi<A.y||t>B.z||u<A.z)continue
        // A street batch may share its draw with the sill. Keep paving
        // and kerb tops at the player's feet, including shallow gradients.
        if(foot!==undefined){
          const low=min(height(a),height(b),height(c)),high=max(height(a),height(b),height(c))
          if(high-low<.057&&high<max(foot+.183,.53))continue
        }
        // Keep floor and roof holes independent of trim at the same
        // height. The plate directly below a wall is cut in its own plane.
        if(tool.volume&&row.kind!=='slab'&&(tool.volume.deck||tool.volume.sections)){
          const normal=g.attributes.normal
          let ny
          if(normal)ny=Math.abs(normal.getX(i)*m[1]+normal.getY(i)*m[5]+normal.getZ(i)*m[9])/
            (Math.hypot(m[1],m[5],m[9])||1)
          else{
            const v=vertex(i),w=vertex(j),u=vertex(k)
            const a=new T.Vector3().subVectors(w,v).transformDirection(mesh.matrixWorld)
            const b=new T.Vector3().subVectors(u,v).transformDirection(mesh.matrixWorld)
            ny=Math.abs(a.cross(b).normalize().y)
          }
          if(tool.volume.deck?ny<.42:ny>.94)continue
        }
        original??=[vertex(i,0,0),vertex(j,1,0),vertex(k,0,1)]
        if(tool.pending&&parts&&excise(original,tool))core.inside(tool,original)
        const first=!parts
        parts??=[original]
        const next=[]
        for(const face of parts){
          // A single large façade triangle can accumulate many unrelated
          // pieces. Reject a distant piece before testing all facet planes.
          if(!first&&(face.every(v=>v.x<A.x)||face.every(v=>v.x>B.x)||
            face.every(v=>v.y<A.y)||face.every(v=>v.y>B.y)||
            face.every(v=>v.z<A.z)||face.every(v=>v.z>B.z))){
            next.push(face);continue
          }
          const out=excise(face,tool)
          if(!out)next.push(face)
          else{
            if(first&&tool.pending)core.inside(tool,original)
            changed=true;next.push(...out)
          }
        }
        parts=next
        // Later cutters may still reach the exposed material behind this face.
      }
      if(!changed)continue
      masked.push(n,i,j,k)
      if(parts.length)patch.append(n,i,j,k,parts)
    }
  }
  if(!masked.length)return
  // City batches own mutable spans. Everything else may be a shared
  // primitive, so use a private copy only for genuinely affected draws.
  if(!idx||!row.mutable){
    row.copy=mesh.geometry=g.clone()
    // Older unindexed package streets move their signs and lamp lenses
    // through the original position attribute, even while a cut is live.
    if(mesh.userData.roomProps)mesh.geometry.setAttribute('position',g.attributes.position)
    if(!idx){
      const positions=g.attributes.position.count,Index=positions<65535?Uint16Array:Uint32Array
      const index=new Index(positions)
      for(let i=0;i<positions;i++)index[i]=i
      mesh.geometry.setIndex(new T.BufferAttribute(index,1))
    }
  }
  const attr=row.index=mesh.geometry.index
  for(let i=0;i<masked.length;i+=4){
    const n=masked[i]
    attr.array[n+1]=masked[i+1]
  }
  if(!row.copy)changedIndex(attr,masked)
  const coreMesh=row.core=core.finish(row.material)
  if(coreMesh){
    coreMesh.castShadow=mesh.castShadow;coreMesh.receiveShadow=mesh.receiveShadow
    coreMesh.layers.mask=mesh.layers.mask
    mesh.add(coreMesh)
  }
  const geometry=patch.finish()
  if(!geometry)return
  const extra=row.extra=new T.Mesh(geometry,mesh.material)
  extra.name='Shell · trimmed edges'
  extra.castShadow=mesh.castShadow;extra.receiveShadow=mesh.receiveShadow
  extra.renderOrder=mesh.renderOrder;extra.layers.mask=mesh.layers.mask
  mesh.add(extra)
}

// Explicit inclusion only. Actors, cars, effects and generated rooms are
// siblings of the city roots and must never be subtracted from the scene.
function category(o){
  if(o.name==='Malmö · sammanhängande stad')return 'malmo'
  if(o.name==='Stockholm · Norrmalm')return 'stockholm'
  if(o.name.startsWith('Shared · '))return 'creator'
  if(o.userData.bankScenery&&'connected' in o.userData)return 'block'
  if(o.name.startsWith('Entrance · '))return 'entrance'
}
function eligible(o){
  if(!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh||o.userData.rule||o.userData.vehicle)return false
  const g=o.geometry
  return g?.attributes.position?.itemSize===3&&!Object.keys(g.morphAttributes).length&&
    Object.values(g.attributes).every(a=>!a.isInterleavedBufferAttribute&&!a.isFloat16BufferAttribute)
}
function watch(root,added,removed){
  root.addEventListener('childadded',added)
  root.addEventListener('childremoved',removed)
  return ()=>{
    root.removeEventListener('childadded',added)
    root.removeEventListener('childremoved',removed)
  }
}
export function openings(scene){
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:aggregate()})
  const roots=new Map(),draws=new Map(),changed=new Set(),owners=new Map()
  let dirty=false
  function detach(mesh){
    const row=draws.get(mesh)
    if(!row)return
    restore(row)
    draws.delete(mesh)
    changed.delete(row)
  }
  function include(root,kind=category(root)||'static'){
    const old=roots.get(root)
    if(old){old.n++;return old.release}
    function visit(o,drop=false){
      if(o.userData.vehicle||o.userData.rule||o.isSkinnedMesh||o.isInstancedMesh)return
      if(o.isMesh){
        const found=draws.get(o)
        if(drop){
          if(found&&!--found.n)detach(o)
          return
        }
        if(found){found.n++;return}
        if(!eligible(o))return
        const row={mesh:o,material,source:o.geometry,masked:[],cuts:[],n:1,kind,building:architecture(o,kind),mutable:kind!=='static'&&kind!=='entrance'}
        draws.set(o,row);changed.add(row)
        return
      }
      if(o!==root){
        if(kind==='creator'||kind==='stockholm')return
        if(kind==='malmo'&&!o.children.some(m=>/ · (Street detail|Roofscape|detail|profile)$/.test(m.name)))return
      }
      for(const child of o.children)visit(child,drop)
    }
    visit(root)
    const off=root.isMesh?null:watch(root,e=>{
      visit(e.child)
      // Malmö pages the replacement tile after gameplay, immediately before
      // drawing. Apply resident cuts now, avoiding a frame of solid façade.
      if(kind==='malmo'&&owners.size&&!dirty)flush()
    },e=>visit(e.child,true))
    const entry={n:1,release(){
      if(--entry.n)return
      off?.();visit(root,true)
      roots.delete(root)
    }}
    roots.set(root,entry)
    return entry.release
  }
  function auto(child){
    if(category(child))include(child)
  }
  for(const child of scene.children)auto(child)
  const off=watch(scene,e=>auto(e.child),e=>{if(category(e.child))roots.get(e.child)?.release()})
  function update(owner,cuts){
    const prev=owners.get(owner)||[]
    if(prev.length===cuts.length&&prev.every((c,i)=>c===cuts[i]))return
    if(cuts.length)owners.set(owner,cuts)
    else owners.delete(owner)
    dirty=true
  }
  function flush(){
    if(!dirty&&!changed.size)return
    const cuts=Array.from(owners.values()).flat(),radii=cuts.map(c=>.5*Math.sqrt(c.w*c.w+c.h*c.h+c.d*c.d))
    for(const row of dirty?draws.values():changed){
      const {mesh,source:g}=row
      if(!row.building&&row.kind!=='entrance')continue
      if(!cuts.length){
        if(row.cuts.length)apply(row,[])
        continue
      }
      if(!row.bounds){
        mesh.updateWorldMatrix(true,false)
        if(!g.boundingSphere)g.computeBoundingSphere()
        row.bounds=g.boundingSphere.clone().applyMatrix4(mesh.matrixWorld)
      }
      const nearby=cuts.filter((c,i)=>{
        if(row.kind==='slab'){
          const {roomSlab:q}=mesh.userData
          if(!q||c.volume?.deck!==q.k||q.id!==c.volume.building)return false
        }else if(c.volume?.deck&&!c.volume.roof&&!c.volume.native)return false
        probe.center.set(c.x,c.y,c.z)
        probe.radius=radii[i]
        if(!row.bounds.intersectsSphere(probe))return false
        shape(row)
        return row.box.intersectsSphere(probe)
      })
      if(nearby.length!==row.cuts.length||nearby.some((c,i)=>row.cuts[i]!==c))apply(row,nearby)
    }
    changed.clear();dirty=false
  }
  function dispose(){
    off()
    for(const entry of roots.values()){entry.n=1;entry.release()}
    for(const mesh of draws.keys())detach(mesh)
    owners.clear();material.map.dispose();material.dispose()
  }
  return {include,update,flush,dispose,cast:skinRay(draws,chunks)}
}
