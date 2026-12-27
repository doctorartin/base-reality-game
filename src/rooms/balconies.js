// A balcony exists only while its actual detail mesh is mounted. Record
// the finished slab in the same elevation frame that emits its triangles.
// A repeated upload can have several independent placements of one house.
import {xz} from '../malmo/places.js'
import {inside} from '../stockholm/streets.js'

const hosts=new WeakMap()
const empty=Object.freeze([])
const {abs,hypot}=Math

// Called once per house when building a detail batch. A distant façade
// never claims a landing on the strength of a painted rail or window.
export function captureBalconies(batch,source,host,mesh,world=xz){
  let entry
  batch.balcony=(face,u,level,width,front,railTop=level+.96,railFront=front,sideInset=0)=>{
    // Use the clear deck inside the side bars, sill and outer handrail.
    // These are usable dimensions, not the overhanging concrete fascia.
    width-=.09
    const back=.105,depth=front-.046-back
    if(width<.66||depth<.66||level<1.85)return
    if(!entry){
      let index=hosts.get(host)
      if(!index)hosts.set(host,index=new WeakMap())
      const retired=index.get(source)
      if(retired)retired.mesh=null
      index.set(source,entry={mesh,rows:[],cache:new WeakMap()})
      if(mesh!==host)mesh.addEventListener('removed',()=>{
        if(index.get(source)===entry)index.delete(source)
        entry.mesh=null
      })
    }
    const [x,z]=world(...face.pt(u,back+depth/2))
    const [a,c]=world(...face.pt(u,back+depth/2+1))
    const scale=hypot(a-x,c-z)
    entry.rows.push({x,z,level,nx:(a-x)/scale,nz:(c-z)/scale,width:width*scale,depth:depth*scale,
      railTop,frontOffset:(railFront-front+.046)*scale,sideOffset:(.045-sideInset)*scale})
  }
}

function resident(b,entry){
  const host=b?.shell,m=entry?.mesh
  return m&&m.visible&&host.visible&&host.parent&&(m===host||m.parent===host)&&b.active()
}

export function balconies(b){
  const source=b?.balconySource||b?.asset?.pkg?.street?.houses?.[b.houseIndex]
  const entry=source&&hosts.get(b.shell)?.get(source)
  if(!resident(b,entry))return empty
  const prior=entry.cache.get(b)
  if(prior)return prior
  const rows=[]
  for(const p of entry.rows){
    const {x,z,nx,nz,width,depth,level}=p
    // A single arcade parcel can own several separate, adjacent wings.
    const u=x-nx*(depth/2+.38),v=z-nz*(depth/2+.38)
    if(!inside(b.ring,u,v)||b.holes?.some(h=>inside(h,u,v))||inside(b.ring,x,z))continue
    if(!b.clear(x,z,level,.31))continue
    rows.push({...p,supports(a,c,r=.29){
      return !!resident(b,entry)&&abs((a-x)*nx+(c-z)*nz)+r<=depth/2&&
        abs((a-x)*nz-(c-z)*nx)+r<=width/2&&b.clear(a,c,level,r)
    }})
  }
  entry.cache.set(b,rows)
  return rows
}
