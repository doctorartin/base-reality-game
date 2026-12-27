// The ceiling below, finished floor above and any native roof over it
// share one aperture. Keep each footprint in world space, independently
// of the renderer's choice of floor origin and of the streaming window.
import {breakRing} from './break-ring.js'
import {containsPoint} from './fracture.js'
import {contains,edges,distance2} from './facade.js'

const {abs,min,max,sqrt}=Math
export const blastRadius=1.86
export const plate=(b,k)=>b.base+(b.top-b.base)*k/b.floors
export const roofHeight=(b,x,z)=>b.roofY?.(x,z)??b.top

// Distance to a slab, including a courtyard or an outside hit just
// beyond the eave. Never cut the street even if the radius extends below.
function reaches(s,x,z,r){
  return contains(s,x,z)||edges(s).some(e=>distance2(e,x,z)<r*r)
}
export function slabBreak(b,k,point,r,source){
  if(k<1||k>b.floors||!Number.isInteger(k))return
  const roof=k===b.floors
  const y=plate(b,k),{x,z}=point
  const height=roof?roofHeight(b,x,z):y
  const dy=max(0,y-.14-point.y,point.y-height-.014)
  const radius=sqrt(max(0,r*r-dy*dy))
  if(radius<.058||!reaches(b.section?.(k-1)||b,x,z,radius))return
  const extent=radius*1.17
  const {rim,pieces}=breakRing(0,0,radius,radius,x*41+z*13.19+k*7,{rough:.97})
  const depth=roof?max(.29,(b.rise||0)+.33,height-y+.25):.24
  const volume={outline:rim,sections:pieces,inner:depth,depth,deck:k,building:b.id,
    limits:{l:-extent,r:extent,b:-extent,t:extent},owner:'slab.'+k,roof}
  return {x,z,y:y+.011,w:extent*2,h:depth*2,d:extent*2,foot:b.base,
    volume,source,level:k,radius,top:height}
}
export function throughSlab(holes,k,x,z,r=0){
  if(!k||!holes?.length)return false
  function inside(u,v){
    for(const c of holes){
      if(c.level!==k||abs(u-c.x)>.5*c.w||abs(v-c.z)>.5*c.d)continue
      if(c.volume.sections.some(p=>containsPoint(p,u-c.x,v-c.z)))return true
    }
    return false
  }
  return inside(x,z)&&(!r||inside(x-r,z)&&inside(x+r,z)&&inside(x,z-r)&&inside(x,z+r))
}

// If a wall loses material on the next storey, expose the room there
// without spawning another explosion or creating a chain of more impacts.
export function struckStoreys(b,point,radius){
  const dy=(b.top-b.base)/b.floors
  const start=max(0,Math.floor((point.y-radius-b.base)/dy))
  const stop=min(b.floors-1,Math.floor((point.y+radius-b.base)/dy))
  const result=[]
  for(let k=start;k<=stop;k++)result.push(k)
  return result
}
