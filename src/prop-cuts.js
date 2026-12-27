import {BufferGeometry,BufferAttribute} from 'three'

// Read-only views of one fixture's original vertices. The cutter writes
// fresh arrays, preserving integer material channels and UVs.
export function spanGeometry(g,offset,count,indices){
  if(count>8192||!indices?.length)return null
  const input=new BufferGeometry()
  for(const [name,a] of Object.entries(g.attributes)){
    const n=a.itemSize
    if(a.isInterleavedBufferAttribute||a.count!==g.attributes.position.count)return null
    const view=a.array.subarray(n*offset,n*(offset+count))
    const sub=new BufferAttribute(view,n,a.normalized)
    sub.gpuType=a.gpuType;input.setAttribute(name,sub)
  }
  input.setIndex(Array.from(indices))
  return input
}

export const propRadius=id=>id==='vista'||id==='shotgun'?.108:.058
