// Native street triangles are indexed by visibility cell. Preserve the
// immutable index, only rebuild cells intersecting a changed authored mask.
// No stencil texture, per-frame polygon work or change to travel geometry.
import {Group} from 'three'
import {quad,from,Batch,bounds} from '../stockholm/geometry.js'
import {apart,clipContours,signed} from '../creator/contours.js'

export const market=quad(...from(541.316,1907.844,-.33,36.08,.1),79.9,36.36,-.33)
const {min,max}=Math
// Most covered triangles have no cut edge nearby. Classify their boxes
// with a single pass, reserving polygon tracing for actual corners.
const outside=-1,inside=-2,corner=-3
function classify(ring,l,t,r,b){
  let edge=outside,hit=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[j],c=ring[i],x=a[0],z=a[1],u=c[0],v=c[1]
    if(max(z,v)<t||min(z,v)>b||max(x,u)<l)continue
    if(min(x,u)<=r){
      if(edge!==outside)return corner
      edge=i
    }
    if((z>t)!==(v>t)&&l<x+(t-z)*(u-x)/(v-z))hit=!hit
  }
  return edge!==outside?edge:hit?inside:outside
}
function half(ring,[x,z],[u,v],sign){
  const out=[],distance=([a,b])=>sign*((u-x)*(b-z)-(v-z)*(a-x))
  let p=ring.at(-1),s=distance(p)
  for(const q of ring){
    const h=distance(q)
    if(s*h<0){
      const k=s/(s-h)
      out.push([p[0]+(q[0]-p[0])*k,p[1]+(q[1]-p[1])*k])
    }
    if(h>=0)out.push(q)
    p=q;s=h
  }
  return out.length>=3?[[out]]:[]
}
export function groundCuts(slab,cells,mats,styles,refresh,cobbles){
  const active=new Set(),p=slab.geometry.attributes.position.array
  const point=i=>[p[i],p[i+2]]
  function* rebuild(cell,cuts){
    if(!cuts.length)return {}
    const ids=[],batch=new Batch(mats)
    const {ids:raw}=cell
    let layer=0
    for(let i=0;i<raw.length;i+=3){
      // During a drive, hand work back to the existing streaming budget
      // even inside an unusually dense cell. Nothing visible changes yet.
      if(i%144===0)yield
      const a=3*raw[i],b=3*raw[i+1],c=3*raw[i+2]
      const l=min(p[a],p[b],p[c]),r=max(p[a],p[b],p[c])
      const t=min(p[a+2],p[b+2],p[c+2]),d=max(p[a+2],p[b+2],p[c+2])
      while(layer+1<styles.length&&styles[layer+1].start<=raw[i])layer++
      const {name,style}=styles[layer]
      let faces
      for(const {box,ring,sign} of cuts){
        if(l>=box[2]||r<=box[0]||t>=box[3]||d<=box[1]||ring===market&&name!=='paving')continue
        const where=classify(ring,l,t,r,d)
        if(where===outside)continue
        if(where===inside&&ring!==market){faces=[];break}
        const triangle=!faces
        faces??=[[[point(a),point(b),point(c)]]]
        const split=keep=>where>=0&&triangle?
          half(faces[0][0],ring.at(where-1),ring[where],keep?sign:-sign):
          faces.flatMap(q=>clipContours(q,ring,!keep,true,1e-7))
        if(ring===market)for(const patch of where===inside?faces:split(true))batch.surface(patch,p[a+1],...cobbles)
        faces=where===inside?[]:split(false)
        if(!faces.length)break
      }
      if(!faces)ids.push(raw[i],raw[i+1],raw[i+2])
      else for(const face of faces)batch.surface(face,p[a+1],...style)
    }
    if(ids.length===raw.length)return {}
    const group=new Group()
    batch.finish(group,'Street surface edges',false,true)
    const mesh=group.children[0]
    if(mesh)mesh.renderOrder=slab.renderOrder
    return {trimmed:new raw.constructor(ids),mesh}
  }
  function finish(it){
    for(;;){
      const step=it.next()
      if(step.done)return step.value
    }
  }
  function relevant(box,mask,add){
    const cuts=[]
    for(const c of active)if(c!==mask&&!apart(box,c.box))cuts.push(c)
    if(add)cuts.push(mask)
    return cuts.sort((a,b)=>Number(a.ring===market)-Number(b.ring===market))
  }
  function* stage(mask,add){
    const pending=[]
    for(const cell of cells.values()){
      const box=[cell.l,cell.t,cell.r,cell.b]
      if(apart(box,mask.box))continue
      const version=cell.version
      const next=yield* rebuild(cell,relevant(box,mask,add))
      pending.push({cell,box,version,next})
    }
    return ()=>{
      if(active.has(mask)===add)return
      // Another arrival or eviction may have landed between slices.
      // Rebase affected cells before changing the live index. Unused
      // staging geometry was never attached or uploaded to the GPU.
      for(const p of pending)if(p.cell.version!==p.version)
        p.next=finish(rebuild(p.cell,relevant(p.box,mask,add)))
      if(add)active.add(mask)
      else active.delete(mask)
      for(const {cell,next:{trimmed,mesh}} of pending){
        if(cell.edge){slab.remove(cell.edge);cell.edge.geometry.dispose()}
        cell.version=(cell.version||0)+1
        cell.trimmed=trimmed;cell.edge=mesh
        if(mesh)slab.add(mesh)
      }
      if(pending.length)refresh()
      pending.length=0
    }
  }
  function* prepare(ring){
    const mask={ring,box:bounds(ring),sign:signed(ring)>0?1:-1}
    const commit=yield* stage(mask,true)
    let used=false
    return ()=>{
      if(used)throw Error('Street finish already mounted')
      used=true
      commit()
      return ()=>{if(active.has(mask))finish(stage(mask,false))()}
    }
  }
  const replace=ring=>finish(prepare(ring))()
  replace.prepare=prepare
  return replace
}
