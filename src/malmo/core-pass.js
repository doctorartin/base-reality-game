import * as T from 'three'

// Before the neighbourhoods joined up the original block always sat
// behind a 130 m far plane. Keep its silhouette out to the district fog
// distance. Stop sending individual bike spokes, roof tiles, bollards,
// etc. from hundreds of metres away. All stations, parcels and broken
// windows keep their original buffers outside the render call.
function skyline(g){
  const pos=g.attributes.position
  if(!g.index||g.groups.length||g.index.count<270||pos.itemSize!==3||pos.isInterleavedBufferAttribute)return g
  const p=pos.array,indices=g.index.array,large=[]
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3
    const u=p[b]-p[a],v=p[b+1]-p[a+1],w=p[b+2]-p[a+2]
    const x=p[c]-p[a],y=p[c+1]-p[a+1],z=p[c+2]-p[a+2]
    const area4=(v*z-w*y)**2+(w*x-u*z)**2+(u*y-v*x)**2
    if(area4>.046)large.push(indices[i],indices[i+1],indices[i+2])
  }
  if(!large.length)return null
  if(large.length>.76*indices.length)return g
  const shell=new T.BufferGeometry()
  // These are static batches in a Kit. The only extra GPU allocation
  // is a short index. The geometry's position buffer stays live for
  // mutable details, including movable posts.
  for(const [name,v] of Object.entries(g.attributes))shell.setAttribute(name,v)
  shell.setIndex(large)
  shell.boundingBox=g.boundingBox
  shell.boundingSphere=g.boundingSphere
  shell.drawRange=g.drawRange
  return shell
}
function catalog(root){
  root.updateWorldMatrix(true,true)
  const records=[]
  function visit(o){
    if(o.userData.vehicle){records.push({o,moving:true});return}
    if(o.isSkinnedMesh||o.isInstancedMesh)return
    if(o.isMesh){
      const g=o.geometry
      if(!g.boundingBox)g.computeBoundingBox()
      const box=g.boundingBox.clone().applyMatrix4(o.matrixWorld)
      const {x:l,z:t}=box.min,{x:r,z:b,y:h}=box.max
      const upright=h>9,d= Math.max(r-l,b-t)
      const distance=upright?462+Math.max(0,h-23)*3:d>=15?315:154
      records.push({o,l,t,r,b,near2:146**2,far2:distance**2})
    }
    for(const c of o.children)visit(c)
  }
  visit(root)
  return records
}
export function legacyPass({scene,block,people}){
  const registry=new WeakMap(),hidden=[],swapped=[]
  function hide(o){if(o.visible){o.visible=false;hidden.push(o)}}
  const current=new T.Vector3()
  function filter(camera){
    const {x,z}=camera.position
    const magnification=Math.min(1.75,Math.max(1,54/camera.fov))**2
    for(const root of block.children){
      if(!root.visible)continue
      let entries=registry.get(root)
      if(!entries)registry.set(root,entries=catalog(root))
      for(const row of entries){
        const {o,l,t,r,b,near2,far2}=row
        if(!o.visible)continue
        if(row.moving){
          o.getWorldPosition(current)
          if((current.x-x)**2+(current.z-z)**2>161**2*magnification)hide(o)
          continue
        }
        const d=Math.max(0,l-x,x-r)**2+Math.max(0,t-z,z-b)**2
        if(d>far2*magnification){hide(o);continue}
        if(d<near2*magnification||Array.isArray(o.material))continue
        const g=o.geometry
        if(row.source!==g||row.index!==g.index||row.version!==g.index?.version){
          if(row.simplified&&row.simplified!==row.source)row.simplified.dispose()
          row.source=g;row.index=g.index;row.version=g.index?.version
          row.simplified=skyline(g)
        }
        if(!row.simplified)hide(o)
        else if(row.simplified!==g){swapped.push(row);o.geometry=row.simplified}
      }
    }
    // Mobile objects move independently of their original city block.
    // Test the live location. Do not pause sim or change targetability.
    for(const o of scene.children)if(o.visible&&(o.userData.vehicle||o.name==='Malmö · Papperskorg'||
      o.name==='Station dog'||o.name==='Skeppsbron · public charging')){
      const reach=o.userData.vehicle?161:123
      if((o.position.x-x)**2+(o.position.z-z)**2>reach*reach*magnification)hide(o)
    }
    for(const p of people)if((p.x-x)**2+(p.z-z)**2>149**2*magnification){
      // Filter before crowd batching so an off-limits proxy is not
      // submitted just because it falls inside the lens frustum.
      if(p.g)hide(p.g)
      if(p.distant)hide(p.distant)
    }
  }
  function restore(){
    for(const o of hidden)o.visible=true
    for(const row of swapped)row.o.geometry=row.source
    hidden.length=swapped.length=0
  }
  return {filter,restore}
}
